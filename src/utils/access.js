// src/utils/access.js
// What the signed-in person may do. Permission keys come from the server (Utils/permissions.js); the admin
// decides per role which ones a staff member has. The server checks every request too: this only decides
// what the app shows.
const lower = (v) => String(v || '').trim().toLowerCase().replace(/_/g, ' ');

const MANAGER = [
    'dashboard.view', 'orders.view', 'orders.manage', 'orders.reschedule', 'invoices.manage', 'tracking.view',
    'leads.own', 'leads.all', 'chat.reply', 'referrals.manage', 'coupons.manage', 'banners.manage',
    'notifications.send', 'whatsapp.manage', 'shop.manage', 'slots.manage', 'services.manage', 'brands.manage',
    'staff.overview', 'settings.manage',
];
// Used only until the server sends `access` (someone who was already logged in when the app updated).
const BEFORE_ROLES = {
    mechanic: ['orders.assigned'],
    delivery: ['orders.assigned'],
    telecaller: ['leads.own', 'invoices.manage', 'chat.reply', 'orders.reschedule'],
    manager: MANAGER,
    'operational manager': MANAGER,
};

export const isAdminUser = (user) => lower(user?.role) === 'admin';
export const isVendorUser = (user) => lower(user?.role) === 'vendor';
export const isStaffUser = (user) => !!user && !isAdminUser(user) && !isVendorUser(user);

export const can = (user, permission) => {
    if (isAdminUser(user)) return true;
    if (!isStaffUser(user)) return false;
    return (user.access?.permissions || BEFORE_ROLES[lower(user.position)] || []).includes(permission);
};

export const roleNameOf = (user) => {
    if (isAdminUser(user)) return 'Admin';
    if (isVendorUser(user)) return 'Vendor';
    return user?.access?.role?.name || user?.position || 'Staff';
};
