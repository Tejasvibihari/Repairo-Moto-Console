// src/utils/dateLabel.js
// WhatsApp-style day labels: Today / Yesterday / Monday … / 12 Oct 2026

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const toDate = (value) => {
    if (!value) return null;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
};

// Stable key per calendar day in the device's local timezone.
export const getDayKey = (value) => {
    const d = toDate(value);
    if (!d) return 'unknown';
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export const getDateLabel = (value) => {
    const d = toDate(value);
    if (!d) return 'Unknown date';

    const today = startOfDay(new Date());
    const day = startOfDay(d);
    const diffDays = Math.round((today - day) / 86400000);

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays > 1 && diffDays < 7) return WEEKDAYS[d.getDay()];

    const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    return d.getFullYear() === today.getFullYear() ? base : `${base} ${d.getFullYear()}`;
};
