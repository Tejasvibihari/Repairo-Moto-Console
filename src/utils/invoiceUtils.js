import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import * as Asset from 'expo-asset';
import { Platform } from 'react-native';
import qrcodegen from 'qrcode-generator';
import { buildInvoiceHTML, buildUpiString, getAmountDue } from './invoiceHtml';

// ─────────────────────────────────────────────────────────────────────────────
// Invoice PDF (share / download) for the Console app.
//
// The layout itself lives in ./invoiceHtml.js — the SAME file the customer app
// and the web dashboard use, so every invoice looks identical. This file only
// adds the React Native bits: QR + logo loading, PDF render, share, save.
// ─────────────────────────────────────────────────────────────────────────────

// expo-print lays HTML out at 72 PPI, so these are CSS pixels — 794 x 1123 is
// A4 at 96 dpi, the page size the invoice layout is designed for.
const PAGE_WIDTH = 794;
const PAGE_HEIGHT = 1123;

// If a step hangs instead of failing, don't block the UI forever.
const PDF_TIMEOUT_MS = 20000;

function withTimeout(promise, ms, label) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms)),
    ]);
}

/** UPI QR as an inline <svg> string — no canvas / Buffer / network needed. */
function generateQrSvg(text) {
    try {
        const qr = qrcodegen(0, 'M');
        qr.addData(text);
        qr.make();
        return qr.createSvgTag({ cellSize: 4, margin: 4 });
    } catch (e) {
        console.warn('QR generation failed:', e?.message);
        return '';
    }
}

/** App logo as a base64 data URI (expo-print can't resolve bundler asset paths). */
let _cachedLogoDataUri = null;
async function getLogoDataUri() {
    if (_cachedLogoDataUri) return _cachedLogoDataUri;
    try {
        const asset = Asset.Asset.fromModule(require('../../assets/logo72.png'));
        await asset.downloadAsync();
        const base64 = await FileSystem.readAsStringAsync(asset.localUri, {
            encoding: FileSystem.EncodingType.Base64,
        });
        _cachedLogoDataUri = `data:image/png;base64,${base64}`;
        return _cachedLogoDataUri;
    } catch (e) {
        console.warn('Logo load failed:', e?.message);
        return '';
    }
}

/** Strips characters that break Android SAF / filesystem names (e.g. "/" in RT/2026/08/01). */
const sanitizeFileName = (name) => String(name ?? '').replace(/[\\/:*?"<>|]/g, '-');
export const invoiceFileName = (invoiceNumber) =>
    `Invoice-${sanitizeFileName(invoiceNumber || Date.now()).replace(/\s+/g, '-')}.pdf`;

/**
 * Generates the invoice PDF and returns its local file uri.
 * @param invoice invoice (order-invoice or manual invoice)
 * @param order   the order (for orderId + mechanics); pass the invoice itself
 *                when it already carries those fields, or {} for none.
 */
export async function generateInvoicePdf(invoice, order = {}) {
    const qrSvg = generateQrSvg(buildUpiString(getAmountDue(invoice, order)));
    const logoDataUri = await getLogoDataUri();
    const html = buildInvoiceHTML(invoice, order, { qrSvg, logoDataUri });
    const { uri } = await withTimeout(
        Print.printToFileAsync({ html, base64: false, width: PAGE_WIDTH, height: PAGE_HEIGHT }),
        PDF_TIMEOUT_MS,
        'PDF generation'
    );
    return uri;
}

/** Opens the native share sheet with the invoice PDF. Throws on failure. */
export async function shareInvoicePdf(invoice, order = {}) {
    const uri = await generateInvoicePdf(invoice, order);
    const fileName = invoiceFileName(invoice?.invoiceNumber);
    const namedUri = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.copyAsync({ from: uri, to: namedUri });

    if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Sharing isn\u2019t supported on this device.');
    }
    await Sharing.shareAsync(namedUri, {
        mimeType: 'application/pdf',
        dialogTitle: `Invoice #${invoice?.invoiceNumber ?? ''}`,
        UTI: 'com.adobe.pdf',
    });
}

/**
 * "Downloads" the invoice.
 *  - Android: user picks a folder (Storage Access Framework) and the PDF is saved there.
 *  - iOS: no direct filesystem download, so the share sheet opens ("Save to Files").
 * Resolves { saved: true, fileName } only when a file was actually written.
 */
export async function downloadInvoicePdf(invoice, order = {}) {
    const uri = await generateInvoicePdf(invoice, order);
    const fileName = invoiceFileName(invoice?.invoiceNumber);

    if (Platform.OS === 'android') {
        const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permission.granted) return { saved: false, fileName };

        const destinationUri = await FileSystem.StorageAccessFramework.createFileAsync(
            permission.directoryUri,
            fileName,
            'application/pdf'
        );
        const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
        await FileSystem.writeAsStringAsync(destinationUri, base64, { encoding: FileSystem.EncodingType.Base64 });
        return { saved: true, fileName };
    }

    await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Save ${fileName}`,
        UTI: 'com.adobe.pdf',
    });
    return { saved: false, fileName };
}
