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

/** "Hero Splendor" - the bike a service belongs to. */
export const bikeLabel = (service) => [service?.brandName, service?.modelName].filter(Boolean).join(' ');

const norm = (v) => String(v ?? '').trim().toLowerCase();

/**
 * Services saved for a bike, matched by brand / model NAME (an invoice stores the vehicle
 * as free text). `vehicle` = { brand, model, modelName }. Brand is matched first; the
 * model too when the vehicle has one.
 */
export const servicesForVehicle = (services, vehicle = {}) => {
    const brand = norm(vehicle.brand);
    if (!brand) return [];
    const models = [vehicle.model, vehicle.modelName].map(norm).filter(Boolean);
    return services.filter((s) => norm(s.brandName) === brand && (!models.length || models.includes(norm(s.modelName))));
};

/** Number of brand/model combinations ticked in a { [brandId]: [modelId] } map. */
export const countTargets = (targets = {}) =>
    Object.values(targets).reduce((n, ids) => n + ids.length, 0);

/**
 * Brand / model part of the form. Creating needs at least one brand with at least one
 * model ticked; editing needs exactly one brand and model. Returns an error message or null.
 */
export const validateBikeSelection = ({ editing, brand, model, targets }, brands = []) => {
    if (editing) {
        if (!brand) return 'Select a brand.';
        if (!model) return 'Select a model.';
        return null;
    }
    const picked = Object.entries(targets || {});
    if (picked.length === 0) return 'Select at least one brand and model.';
    const empty = picked.find(([, ids]) => ids.length === 0);
    if (empty) {
        const name = brands.find((b) => b._id === empty[0])?.brandName || 'the brand';
        return `Select at least one model for ${name} (or untick the brand).`;
    }
    return null;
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

// ── list sorting / filtering (Services screen) ─────────────────────────────────
export const PAGE_SIZE = 20;

/** `value` is sent to the server as ?sortBy= */
export const SORT_OPTIONS = [
    { value: 'priority', label: 'Priority' },
    { value: 'name_asc', label: 'Name A–Z' },
    { value: 'name_desc', label: 'Name Z–A' },
    { value: 'price_asc', label: 'Price: low to high' },
    { value: 'price_desc', label: 'Price: high to low' },
    { value: 'time_asc', label: 'Time: shortest' },
    { value: 'time_desc', label: 'Time: longest' },
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
];

export const DEFAULT_FILTERS = { brandId: '', modelId: '', minPrice: '', maxPrice: '', sortBy: 'priority' };

/** How many filters differ from the defaults (sort counts too). */
export const countActiveFilters = (f = DEFAULT_FILTERS) =>
    [f.brandId, f.minPrice !== '', f.maxPrice !== '', f.sortBy && f.sortBy !== 'priority'].filter(Boolean).length;
