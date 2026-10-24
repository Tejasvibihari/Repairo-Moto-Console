// Pure helpers for the Booking Slots screens (no React / React Native imports → easy to test).

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MAX_GENERATED = 48;          // server limit per "generate" call
export const MAX_BOOKINGS_LIMIT = 1000;   // server limit for a slot's per-day capacity

export const toMinutes = (t) => {
    const [h, m] = String(t).split(':').map(Number);
    return h * 60 + m;
};

export const fromMinutes = (mins) =>
    `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

/** "14:30" -> "2:30 PM"  ("--:--" when the value is empty / invalid) */
export const fmt12 = (t) => {
    if (!TIME_RE.test(t || '')) return '--:--';
    const [h, m] = t.split(':').map(Number);
    return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/** "8:00 AM – 9:00 AM"  or just "8:00 AM" when the slot has no end time */
export const formatSlotRange = (slot) =>
    slot?.endTime ? `${fmt12(slot.startTime)} – ${fmt12(slot.endTime)}` : fmt12(slot?.startTime);

export const sortSlots = (slots) =>
    [...slots].sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));

/** Capacity as shown to admins */
export const capacityText = (slot) =>
    slot?.maxBookings == null ? 'Unlimited bookings' : `Max ${slot.maxBookings} / day`;

/** "" / "  " -> null (unlimited); "5" -> 5; anything invalid -> NaN */
export const parseMaxBookings = (raw) => {
    const s = String(raw ?? '').trim();
    if (s === '') return null;
    if (!/^\d+$/.test(s)) return NaN;
    const n = Number(s);
    return n >= 1 && n <= MAX_BOOKINGS_LIMIT ? n : NaN;
};

/** Same rules as the server. Returns an error message or null. */
export const validateSlotForm = ({ startTime, endTime, maxBookings }) => {
    if (!TIME_RE.test(startTime || '')) return 'Please choose a start time.';
    if (endTime && !TIME_RE.test(endTime)) return 'End time is not valid.';
    if (endTime && toMinutes(endTime) <= toMinutes(startTime)) return 'End time must be after the start time.';
    if (Number.isNaN(parseMaxBookings(maxBookings))) {
        return `Max bookings must be a whole number from 1 to ${MAX_BOOKINGS_LIMIT}, or empty for unlimited.`;
    }
    return null;
};

/** Live preview for the "Generate slots" sheet — mirrors the server's loop exactly. */
export const previewGenerated = ({ startTime, endTime, interval }) => {
    if (!TIME_RE.test(startTime || '') || !TIME_RE.test(endTime || '')) {
        return { valid: false, count: 0, error: 'Choose both start and end time.' };
    }
    const from = toMinutes(startTime);
    const to = toMinutes(endTime);
    if (to <= from) return { valid: false, count: 0, error: 'End time must be after the start time.' };
    const step = Number(interval);
    if (!Number.isInteger(step) || step < 15 || step > 480) {
        return { valid: false, count: 0, error: 'Interval must be between 15 and 480 minutes.' };
    }
    const slots = [];
    for (let t = from; t < to; t += step) slots.push({ startTime: fromMinutes(t), endTime: fromMinutes(Math.min(t + step, to)) });
    if (slots.length > MAX_GENERATED) {
        return { valid: false, count: slots.length, error: `That would create ${slots.length} slots. The limit is ${MAX_GENERATED} — use a longer interval.` };
    }
    return { valid: true, count: slots.length, first: slots[0], last: slots[slots.length - 1], slots };
};

// ── who may manage slots (mirrors server `requireAdminOrManager`) ───────────────
const normalizeRole = (v) => String(v || '').trim().toLowerCase().replace(/_/g, ' ');
const MANAGER_ROLES = ['manager', 'operational manager', 'ops manager'];

export const canManageBookingSlots = (role, user) => {
    if (normalizeRole(role) === 'admin') return true;
    return [role, user?.position].map(normalizeRole).some((v) => MANAGER_ROLES.includes(v));
};
