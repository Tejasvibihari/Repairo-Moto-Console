// Pure helpers for the Services screens (no React / React Native imports).

export const MAX_NAME = 120;
export const MAX_DESCRIPTION = 2000;

/** 90 -> "1 hr 30 min", 45 -> "45 min", 120 -> "2 hr" */
export const formatDuration = (minutes) => {
    const total = Number(minutes);
    if (!Number.isFinite(total) || total <= 0) return '—';
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h && m) return `${h} hr ${m} min`;
    if (h) return `${h} hr`;
    return `${m} min`;
};

export const formatPrice = (price) => {
    const n = Number(price);
    if (!Number.isFinite(n)) return '—';
    return `₹${n.toLocaleString('en-IN')}`;
};

export const sortServices = (services) =>
    [...services].sort((a, b) => (a.priority - b.priority) || String(a.name).localeCompare(String(b.name)));

/** Same rules as the server. Returns an error message or null. */
export const validateServiceForm = ({ name, price, estimatedMinutes, priority }) => {
    if (!String(name || '').trim()) return 'Service name is required.';
    if (String(name).trim().length > MAX_NAME) return `Service name can be at most ${MAX_NAME} characters.`;
    if (String(price ?? '').trim() === '' || !Number.isFinite(Number(price)) || Number(price) < 0) {
        return 'Enter a valid price (0 or more).';
    }
    if (String(estimatedMinutes ?? '').trim() === '' || !Number.isFinite(Number(estimatedMinutes)) || Number(estimatedMinutes) < 1) {
        return 'Approx. time must be at least 1 minute.';
    }
    if (String(priority ?? '').trim() !== '' && (!Number.isInteger(Number(priority)) || Number(priority) < 0)) {
        return 'Priority must be a whole number (0 or more).';
    }
    return null;
};

// ── who may manage services (mirrors server `requireAdminOrManager`) ───────────
const normalizeRole = (v) => String(v || '').trim().toLowerCase().replace(/_/g, ' ');
const MANAGER_ROLES = ['manager', 'operational manager', 'ops manager'];

export const canManageServices = (role, user) => {
    if (normalizeRole(role) === 'admin') return true;
    return [role, user?.position].map(normalizeRole).some((v) => MANAGER_ROLES.includes(v));
};
