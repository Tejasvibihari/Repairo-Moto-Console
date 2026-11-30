import axiosClient from './axiosClient';

// Services the shop offers. Each service belongs to ONE bike brand + model
// (name, price, description, priority, approx. time).
// Server routes: /api/admin/services  (Admin + Manager / Operational Manager only).
const BASE = '/api/admin/services';

export const serviceCatalogService = {
    /** All services, ordered by priority (lowest first), then name. */
    list: async () => {
        const response = await axiosClient.get(BASE);
        return response.data.services || [];
    },

    /**
     * One page of services, for the Services screen's infinite scroll.
     * params: { page, limit, search, brandId, modelId, minPrice, maxPrice, sortBy }
     * Resolves to { services, pagination: { page, limit, total, pages, hasMore } }.
     */
    listPaged: async (params = {}) => {
        const clean = Object.fromEntries(
            Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
        );
        const response = await axiosClient.get(BASE, { params: clean });
        const { services = [], pagination } = response.data;
        return {
            services,
            pagination: pagination || { page: 1, limit: services.length, total: services.length, pages: 1, hasMore: false },
        };
    },

    /** Brands with their models: [{ _id, brandName, models: [{ _id, name }] }] */
    brands: async () => {
        const response = await axiosClient.get('/api/admin/brands/getbrands');
        const data = response.data;
        return Array.isArray(data) ? data : data?.brands ?? [];
    },

    /**
     * payload: { targets: [{ brand, models: [modelId, ...] }], name, description?, price, priority?, estimatedMinutes }
     * Creates the service once for every selected brand + model.
     * Resolves to { services, message, skipped } (skipped = combinations that already had it).
     */
    create: async (payload) => {
        const response = await axiosClient.post(BASE, payload);
        const { services, service, message, skipped } = response.data;
        return { services: services || (service ? [service] : []), message, skipped: skipped || [] };
    },

    /** Any subset of the fields; to move a service send both `brand` and `model` (one entry only). */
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
