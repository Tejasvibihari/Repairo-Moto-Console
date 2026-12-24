// hooks/useOrder.js (updated with generate invoice mutation)
import { useState, useEffect, useCallback, useRef } from 'react';
import axiosClient from '../services/axiosClient';

// options.infinite = true → pages are APPENDED (infinite scroll) instead of replaced.
// Existing callers that don't pass options keep the old page-by-page behaviour.
const useOrder = (initialFilters = {}, initialPage = 1, initialLimit = 10, options = {}) => {
    const infinite = !!options.infinite;
    // --- Existing state ---
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [pagination, setPagination] = useState({
        currentPage: initialPage,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: initialLimit,
    });
    const [statusCounts, setStatusCounts] = useState(null);   // every order, not only the loaded pages
    const [filters, setFiltersState] = useState(initialFilters);
    const [page, setPage] = useState(initialPage);
    const [limit, setLimit] = useState(initialLimit);

    // --- Existing mutation states (for updates) ---
    const [mutationLoading, setMutationLoading] = useState(false);
    const [mutationError, setMutationError] = useState(null);

    // --- Dedicated create manual order states ---
    const [createLoading, setCreateLoading] = useState(false);
    const [createError, setCreateError] = useState(null);

    const abortControllerRef = useRef(null);
    const lastLoadedPageRef = useRef(0);      // last page successfully loaded
    const skipNextEffectRef = useRef(false);  // avoid double fetch when refetch() resets page

    // --- Existing helper: setFilters (resets page) ---
    const setFilters = useCallback((updater) => {
        setFiltersState(prev => {
            const newFilters = typeof updater === 'function' ? updater(prev) : updater;
            return newFilters;
        });
        lastLoadedPageRef.current = 0;
        setPage(1);
    }, []);

    // --- fetchOrders (targetPage defaults to current page) ---
    const fetchOrders = useCallback(async (targetPage = page) => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const abortController = new AbortController();
        abortControllerRef.current = abortController;

        setLoading(true);
        setError(null);

        try {
            const params = new URLSearchParams();
            params.append('page', targetPage);
            params.append('limit', limit);

            const STATUS_DB_MAP = {
                'pending': 'Pending',
                'in_progress': 'In Progress',
                'mechanic_assigned': 'Mechanic Assigned',
                'completed': 'Completed',
                'invoice_generated': 'Invoice Generated',
                'cancelled': 'Cancelled',
            };
            const SERVICE_DB_MAP = {
                'scheduled': 'Schedule Repair',
                'emergency': 'Emergency Repair',
            };
            const SORT_DB_MAP = {
                'date_desc': 'createdAt:desc',
                'date_asc': 'createdAt:asc',
                'status': 'status:asc',
                'amount_desc': 'total.total:desc',
            };

            const backendFilters = { ...filters };
            if (backendFilters.search) {
                backendFilters.q = backendFilters.search;
                delete backendFilters.search;
            }
            if (backendFilters.status) {
                backendFilters.status = STATUS_DB_MAP[backendFilters.status] || backendFilters.status;
            }
            if (backendFilters.serviceType) {
                backendFilters.serviceType = SERVICE_DB_MAP[backendFilters.serviceType] || backendFilters.serviceType;
            }
            if (backendFilters.sortBy) {
                backendFilters.sort = SORT_DB_MAP[backendFilters.sortBy] || 'createdAt:desc';
                delete backendFilters.sortBy;
            } else {
                backendFilters.sort = 'createdAt:desc';
            }
            if (backendFilters.mechanic) {
                backendFilters.assignedMechanic = backendFilters.mechanic;
                delete backendFilters.mechanic;
            }
            if (backendFilters.dateRange) {
                const todayDate = new Date();
                todayDate.setHours(0, 0, 0, 0);
                if (backendFilters.dateRange === 'today') {
                    backendFilters.fromDate = todayDate.toISOString();
                    const endToday = new Date(todayDate);
                    endToday.setHours(23, 59, 59, 999);
                    backendFilters.toDate = endToday.toISOString();
                } else if (backendFilters.dateRange === 'week') {
                    const startOfWeek = new Date(todayDate);
                    startOfWeek.setDate(todayDate.getDate() - todayDate.getDay());
                    backendFilters.fromDate = startOfWeek.toISOString();
                } else if (backendFilters.dateRange === 'month') {
                    const startOfMonth = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
                    backendFilters.fromDate = startOfMonth.toISOString();
                } else if (backendFilters.dateRange === 'custom') {
                    if (backendFilters.dateFrom) backendFilters.fromDate = new Date(backendFilters.dateFrom).toISOString();
                    if (backendFilters.dateTo) {
                        const endCustom = new Date(backendFilters.dateTo);
                        endCustom.setHours(23, 59, 59, 999);
                        backendFilters.toDate = endCustom.toISOString();
                    }
                }
                delete backendFilters.dateRange;
                delete backendFilters.dateFrom;
                delete backendFilters.dateTo;
            }

            Object.entries(backendFilters).forEach(([key, value]) => {
                if (value !== undefined && value !== null && value !== '') {
                    params.append(key, value);
                }
            });

            const response = await axiosClient.get(`/api/admin/order/getallorder?${params.toString()}`, {
                signal: abortController.signal,
            });

            let orders = [];
            let paginationData = {};
            if (response.data.success) {
                orders = response.data.data || [];
                paginationData = response.data.pagination || {};
            } else if (Array.isArray(response.data)) {
                orders = response.data;
                paginationData = {
                    currentPage: targetPage,
                    totalPages: 1,
                    totalItems: orders.length,
                    itemsPerPage: limit,
                };
            }

            if (infinite && targetPage > 1) {
                // append next page, skipping anything we already have
                setData((prev) => {
                    const seen = new Set(prev.map((o) => String(o._id ?? o.id ?? o.orderId)));
                    const fresh = orders.filter((o) => !seen.has(String(o._id ?? o.id ?? o.orderId)));
                    return [...prev, ...fresh];
                });
            } else {
                setData(orders);
            }
            lastLoadedPageRef.current = targetPage;
            setPagination({
                currentPage: paginationData.currentPage || targetPage,
                totalPages: paginationData.totalPages || 1,
                totalItems: paginationData.totalItems || orders.length,
                itemsPerPage: paginationData.itemsPerPage || limit,
            });
            setStatusCounts(response.data.statusCounts || null);
        } catch (err) {
            if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') return;
            setError(err.response?.data?.message || err.message || 'Failed to fetch orders');
            console.error('useOrder error:', err);
        } finally {
            if (!abortController.signal.aborted) setLoading(false);
        }
    }, [page, limit, filters, infinite]);

    // Refetch from the top. (Ignores any arguments so it is safe as an onPress handler.)
    const refetch = useCallback(async () => {
        if (infinite && page !== 1) {
            skipNextEffectRef.current = true;
            setPage(1);
            return fetchOrders(1);
        }
        return fetchOrders(page);
    }, [fetchOrders, infinite, page]);

    // Infinite scroll: load the next page (or retry the one that failed)
    const loadMore = useCallback(() => {
        if (!infinite || loading) return;
        const next = lastLoadedPageRef.current + 1;
        if (next > pagination.totalPages) return;
        if (next === page) fetchOrders(next);   // retry after a failure
        else setPage(next);
    }, [infinite, loading, pagination.totalPages, page, fetchOrders]);

    const hasMore = infinite && lastLoadedPageRef.current < pagination.totalPages;

    const changePage = useCallback((newPage) => {
        if (newPage >= 1 && newPage <= pagination.totalPages) {
            setPage(newPage);
        }
    }, [pagination.totalPages]);

    const changeLimit = useCallback((newLimit) => {
        setLimit(newLimit);
        setPage(1);
    }, []);

    // --- Existing update mutations ---
    // hooks/useOrder.js (inside the hook)
    const updateMechanic = useCallback(async (orderId, mechanicIds) => {
        setMutationLoading(true);
        setMutationError(null);
        try {
            const response = await axiosClient.put(
                `/api/admin/order/update/updateMechanic/${orderId}`,
                { mechanicIds }  // <-- important: send array
            );
            await refetch();
            return response.data;
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to update mechanics';
            setMutationError(errorMsg);
            throw new Error(errorMsg);
        } finally {
            setMutationLoading(false);
        }
    }, [refetch]);
    const updateDelivery = useCallback(async (orderId, deliveryId) => {
        setMutationLoading(true);
        setMutationError(null);
        try {
            const response = await axiosClient.put(`/api/admin/order/updateDelivery/${orderId}`, { deliveryId });
            await refetch();
            return response.data;
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to update delivery person';
            setMutationError(errorMsg);
            throw new Error(errorMsg);
        } finally {
            setMutationLoading(false);
        }
    }, [refetch]);

    const updateVendor = useCallback(async (orderId, vendorId) => {
        setMutationLoading(true);
        setMutationError(null);
        try {
            const response = await axiosClient.put(`/api/admin/order/updateVendor/${orderId}`, { vendorId });
            await refetch();
            return response.data;
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to update vendor';
            setMutationError(errorMsg);
            throw new Error(errorMsg);
        } finally {
            setMutationLoading(false);
        }
    }, [refetch]);

    const updateOrderStatus = useCallback(async (orderId, status) => {
        setMutationLoading(true);
        setMutationError(null);
        try {
            const response = await axiosClient.put(`/api/admin/order/updateStatus/${orderId}`, { status });
            await refetch();
            return response.data;
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to update order status';
            setMutationError(errorMsg);
            throw new Error(errorMsg);
        } finally {
            setMutationLoading(false);
        }
    }, [refetch]);

    // --- NEW: Update Order and Generate Invoice ---
    const updateOrderAndGenerateInvoice = useCallback(async (orderId, invoiceData) => {
        setMutationLoading(true);
        setMutationError(null);
        try {
            const response = await axiosClient.put(
                `/api/admin/order/${orderId}/update-order/generate-invoice`,
                invoiceData
            );
            await refetch();
            return response.data;
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to generate invoice';
            setMutationError(errorMsg);
            throw new Error(errorMsg);
        } finally {
            setMutationLoading(false);
        }
    }, [refetch]);

    // --- NEW: Create Manual Order ---
    const createManualOrder = useCallback(async (orderData) => {
        setCreateLoading(true);
        setCreateError(null);

        try {
            const response = await axiosClient.post('/api/admin/order/manualorder', orderData);
            // Optionally refetch the order list so the new order appears
            await refetch();
            return response.data;
        } catch (err) {
            const errorMsg = err.response?.data?.message || 'Failed to create manual order';
            setCreateError(errorMsg);
            throw new Error(errorMsg);
        } finally {
            setCreateLoading(false);
        }
    }, [refetch]);

    // Helper to clear create error
    const clearCreateError = useCallback(() => setCreateError(null), []);

    const clearMutationError = useCallback(() => setMutationError(null), []);

    useEffect(() => {
        if (skipNextEffectRef.current) {
            skipNextEffectRef.current = false;
            return;
        }
        fetchOrders(page);
        return () => {
            if (abortControllerRef.current) abortControllerRef.current.abort();
        };
    }, [fetchOrders, page]);

    // --- Return extended object ---
    return {
        // Existing
        data,
        loading,
        error,
        pagination,
        statusCounts,
        refetch,
        setPage: changePage,
        setLimit: changeLimit,
        loadMore,
        hasMore,
        setFilters,
        filters,
        page,
        limit,
        // Existing mutation methods & states
        updateMechanic,
        updateDelivery,
        updateVendor,
        updateOrderStatus,
        mutationLoading,
        mutationError,
        clearMutationError,
        // NEW: manual order creation
        createManualOrder,
        createLoading,
        createError,
        clearCreateError,
        // NEW: generate invoice mutation
        updateOrderAndGenerateInvoice,
    };
};

export default useOrder;