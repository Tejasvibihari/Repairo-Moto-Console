// Pure helpers: turn the HTML a service description may contain (e.g. "<p>this service include</p>",
// bold / italic / lists) into styled text runs. No React imports.

const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
const decode = (t) =>
    t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
        const k = e.toLowerCase();
        if (k in ENTITIES) return ENTITIES[k];
        if (k[0] === '#') {
            const code = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
            return Number.isFinite(code) ? String.fromCodePoint(code) : m;
        }
        return m;
    });

export const hasHtml = (s) => /<\/?[a-z][^>]*>/i.test(String(s ?? ''));

const BLOCK = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'blockquote', 'section', 'article', 'tr']);
const STYLE = { strong: 'bold', b: 'bold', em: 'italic', i: 'italic', u: 'underline', ins: 'underline', s: 'strike', strike: 'strike', del: 'strike', h1: 'bold', h2: 'bold', h3: 'bold', h4: 'bold', h5: 'bold', h6: 'bold' };

/**
 * -> [{ text, bold?, italic?, underline?, strike? }]  (newlines are inside `text`)
 * Plain text (no tags) is returned untouched as a single run.
 */
export const htmlToRuns = (html) => {
    const src = String(html ?? '');
    if (!hasHtml(src)) return src.trim() ? [{ text: src.trim() }] : [];

    const runs = [];
    const styles = { bold: 0, italic: 0, underline: 0, strike: 0 };
    const lists = []; // { ordered, n }
    let atLineStart = true;

    const push = (text) => {
        if (!text) return;
        const last = runs[runs.length - 1];
        const style = Object.fromEntries(Object.entries(styles).filter(([, v]) => v > 0).map(([k]) => [k, true]));
        if (last && ['bold', 'italic', 'underline', 'strike'].every((k) => !!last[k] === !!style[k])) last.text += text;
        else runs.push({ text, ...style });
        atLineStart = text.endsWith('\n');
    };
    const newline = () => { if (!atLineStart) push('\n'); };

    for (const tok of src.match(/<\/?[a-zA-Z][^>]*>|<!--[\s\S]*?-->|[^<]+|</g) || []) {
        if (tok.startsWith('<!--')) continue;
        const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(tok);
        if (!m) { // text
            const text = decode(tok.replace(/\s+/g, ' '));
            push(atLineStart ? text.replace(/^ /, '') : text);
            continue;
        }
        const closing = m[1] === '/';
        const tag = m[2].toLowerCase();

        if (tag === 'br') { push('\n'); continue; }
        if (tag === 'script' || tag === 'style') continue;
        if (STYLE[tag]) { styles[STYLE[tag]] = Math.max(0, styles[STYLE[tag]] + (closing ? -1 : 1)); }
        if (tag === 'ul' || tag === 'ol') {
            if (closing) lists.pop(); else lists.push({ ordered: tag === 'ol', n: 0 });
        }
        if (tag === 'li') {
            if (!closing) {
                newline();
                const l = lists[lists.length - 1];
                const indent = '   '.repeat(Math.max(0, lists.length - 1));
                if (l?.ordered) { l.n += 1; push(`${indent}${l.n}. `); } else push(`${indent}• `);
            } else newline();
            continue;
        }
        if (BLOCK.has(tag)) newline();
    }
    const out = runs.map((r) => ({ ...r }));
    if (out.length) { // trim trailing blank space / newlines
        const last = out[out.length - 1];
        last.text = last.text.replace(/\s+$/, '');
        if (!last.text) out.pop();
    }
    return out;
};

/** Description as plain text (tags removed, lists as "• item"). */
export const htmlToPlainText = (html) => htmlToRuns(html).map((r) => r.text).join('');
