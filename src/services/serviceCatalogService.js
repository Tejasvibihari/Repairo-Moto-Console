import axiosClient from './axiosClient';

// Services the shop offers (name, price, description, priority, approx. time).
// Server routes: /api/admin/services  (Admin + Manager / Operational Manager only).
const BASE = '/api/admin/services';

export const serviceCatalogService = {
    /** All services, ordered by priority (lowest first), then name. */
    list: async () => {
        const response = await axiosClient.get(BASE);
        return response.data.services || [];
    },

    /** payload: { name, description?, price, priority?, estimatedMinutes } */
    create: async (payload) => {
        const response = await axiosClient.post(BASE, payload);
        return response.data.service;
    },

    /** Any subset of the create fields. */
    update: async (id, payload) => {
        const response = await axiosClient.put(`${BASE}/${id}`, payload);
        return response.data.service;
    },

    remove: async (id) => {
        const response = await axiosClient.delete(`${BASE}/${id}`);
        return response.data;
    },
};

export const getServiceApiError = (error, fallback = 'Something went wrong. Please try again.') =>
    error?.response?.data?.message || error?.message || fallback;
