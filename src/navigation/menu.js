// src/navigation/menu.js
// The drawer for admins and staff, in one place. `need` = permission required (none = every staff member),
// `tab` = the item is a bottom tab of the home navigator. Also used for the shortcuts on the staff home.
import { can, isAdminUser } from '../utils/access';

const ITEMS = [
    { section: 'Workspace', name: 'Dashboard', label: 'Dashboard', icon: 'home', tab: true },
    { section: 'Workspace', name: 'Jobs', label: 'My Jobs', icon: 'briefcase', tab: true, need: 'jobs.work', staffOnly: true },
    { section: 'Workspace', name: 'Orders', label: 'Orders', icon: 'receipt', tab: true, need: ['orders.view', 'orders.assigned'] },
    { section: 'Workspace', name: 'Attendance', label: 'My Attendance', icon: 'finger-print', staffOnly: true },
    { section: 'Billing', name: 'CreateInvoice', label: 'Create Invoice', icon: 'add-circle', need: 'invoices.manage' },
    { section: 'Billing', name: 'Invoices', label: 'Invoices', icon: 'document-text', need: 'invoices.manage' },
    { section: 'Communication & Growth', name: 'Leads', label: 'Leads', icon: 'people', tab: true, need: 'leads.own', unless: 'leads.all' },
    { section: 'Communication & Growth', name: 'AdminLeads', label: 'Leads', icon: 'people', need: 'leads.all' },
    { section: 'Communication & Growth', name: 'Coupons', label: 'Coupons', icon: 'pricetag', need: 'coupons.manage' },
    { section: 'Communication & Growth', name: 'Banners', label: 'Banners', icon: 'images', need: 'banners.manage' },
    { section: 'Communication & Growth', name: 'AdminNotifications', label: 'Send Notifications', icon: 'megaphone', need: 'notifications.send' },
    { section: 'Communication & Growth', name: 'AdminSupport', label: 'Chat Support', icon: 'chatbubbles', need: 'chat.reply' },
    { section: 'Operations', name: 'LiveMechanics', label: 'Live Tracking', icon: 'locate', need: 'tracking.view' },
    { section: 'Operations', name: 'AttendanceReport', label: 'Employee Attendance', icon: 'calendar', need: 'attendance.manage' },
    { section: 'Operations', name: 'StaffOverview', label: 'Staff Overview', icon: 'stats-chart', need: 'staff.overview' },
    { section: 'Operations', name: 'ShopStatus', label: 'Shop Status', icon: 'storefront', need: 'shop.manage' },
    { section: 'Operations', name: 'BookingSlots', label: 'Booking Slots', icon: 'time', need: 'slots.manage' },
    { section: 'Operations', name: 'ManageServices', label: 'Services', icon: 'hammer', need: 'services.manage' },
    { section: 'Operations', name: 'Brands', label: 'Bike Brands', icon: 'bicycle', tab: true, need: 'brands.manage' },
    { section: 'Settings', name: 'AttendanceSettings', label: 'Attendance Alerts', icon: 'alarm', need: 'attendance.manage' },
    { section: 'Settings', name: 'WhatsAppAlerts', label: 'WhatsApp Alerts', icon: 'logo-whatsapp', need: 'whatsapp.manage' },
    { section: 'Settings', name: 'AdminReferrals', label: 'Referral Wallets', icon: 'gift', need: 'referrals.manage' },
    { section: 'Settings', name: 'AdminSettings', label: 'Settings', icon: 'settings', need: 'settings.manage' },
];

export const menuFor = (user) => {
    const admin = isAdminUser(user);
    const items = ITEMS.filter((i) => {
        if (admin) return !i.staffOnly && !i.unless;
        if (i.unless && can(user, i.unless)) return false;
        return !i.need || [].concat(i.need).some((p) => can(user, p));
    });
    // the section title is shown on the first item of each section
    return items.map((i, index) => ({
        ...i,
        section: items[index - 1]?.section === i.section ? undefined : i.section,
        icon: i.icon.startsWith('logo-') ? i.icon : `${i.icon}-outline`,
        iconActive: i.icon,
        lib: 'ion',
    }));
};

/** Open a menu item. Tabs live inside AdminHome, everything else is a drawer screen. */
export const openMenuItem = (navigation, item, user) => {
    if (!item.tab) return navigation.navigate(item.name);
    return navigation.navigate('AdminHome', {
        screen: isAdminUser(user) ? 'AdminTabs' : 'StaffTabs',
        pop: true,   // back to the existing tabs instead of a second copy on top of an open detail screen
        params: { screen: item.name },
    });
};
