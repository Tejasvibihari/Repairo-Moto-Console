// src/services/jobService.js — tasks on an order for staff such as washers (server: Controllers/jobController.js)
import axiosClient from './axiosClient';

export const jobService = {
    mine: async (view) => (await axiosClient.get('/api/employee/jobs', { params: { view } })).data.jobs || [],
    update: async (jobId, action, note) => (await axiosClient.patch(`/api/employee/jobs/${jobId}`, { action, note })).data,
    staff: async () => (await axiosClient.get('/api/admin/order/job-staff')).data.staff || [],
    assign: async (orderId, employeeId, task) => (await axiosClient.post(`/api/admin/order/${orderId}/jobs`, { employeeId, task })).data.jobs,
    remove: async (orderId, jobId) => (await axiosClient.delete(`/api/admin/order/${orderId}/jobs/${jobId}`)).data.jobs,
};

export const jobError = (e, fallback) => e?.response?.data?.message || fallback;
