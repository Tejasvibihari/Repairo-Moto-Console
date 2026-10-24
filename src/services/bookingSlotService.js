import axiosClient from './axiosClient';

// Admin-managed booking time slots (the "When to come?" step of the customer app).
// Server routes: /api/admin/booking-slots  (Admin + Manager / Operational Manager only).
const BASE = '/api/admin/booking-slots';

export const bookingSlotService = {
    /** All slots, including disabled ones, ordered by start time. */
    list: async () => {
        const response = await axiosClient.get(BASE);
        return response.data.slots || [];
    },

    /** payload: { startTime:'08:00', endTime?:'09:00', label?:string, maxBookings?:number|null, isActive?:boolean } */
    create: async (payload) => {
        const response = await axiosClient.post(BASE, payload);
        return response.data.slot;
    },

    /** Any subset of the create fields. */
    update: async (id, payload) => {
        const response = await axiosClient.put(`${BASE}/${id}`, payload);
        return response.data.slot;
    },

    /** Enable / disable without deleting. */
    toggle: async (id, isActive) => {
        const response = await axiosClient.patch(`${BASE}/${id}/toggle`, { isActive });
        return response.data.slot;
    },

    /** Existing bookings keep their stored time; only future choices change. */
    remove: async (id) => {
        const response = await axiosClient.delete(`${BASE}/${id}`);
        return response.data;
    },

    /**
     * Builds back-to-back slots covering [startTime, endTime).
     * payload: { startTime, endTime, intervalMinutes, maxBookings?:number|null, replaceExisting?:boolean }
     * returns: { created, skipped, removed, slots }
     */
    generate: async (payload) => {
        const response = await axiosClient.post(`${BASE}/generate`, payload);
        return response.data;
    },
};

export const getSlotApiError = (error, fallback = 'Something went wrong. Please try again.') =>
    error?.response?.data?.message || error?.message || fallback;
