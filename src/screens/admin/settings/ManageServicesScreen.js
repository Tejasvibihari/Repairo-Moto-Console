// src/screens/admin/settings/ManageServicesScreen.js
//
// Admin / Manager / Operational Manager control for the services the shop offers:
//   • services are defined per bike brand + model (name, description, price, priority, approx. time)
//   • create one service for many brands and models at once; edit / delete one entry at a time
//   • the saved services can be picked when creating an invoice
//
// Server: /api/admin/services (guarded by authAdmin + requireAdminOrManager).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    FlatList,
    TextInput,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LightTheme, DarkTheme } from '../../../styles/Theme';
import TabScreenWrapper from '../../../components/common/TabScreenWrapper';
import ServiceFormModal from '../../../components/admin/services/ServiceFormModal';
import RichText from '../../../components/common/RichText';
import ServiceFilterSheet from '../../../components/admin/services/ServiceFilterSheet';
import { showPopUp } from '../../../utils/popupService';
import { selectUserRole } from '../../../store/slices/authSlice';
import { serviceCatalogService, getServiceApiError } from '../../../services/serviceCatalogService';
import {
    bikeLabel, canManageServices, formatDuration, formatPrice,
    PAGE_SIZE, SORT_OPTIONS, DEFAULT_FILTERS, countActiveFilters,
} from '../../../utils/serviceUtils';

const TITLE = 'Services';

function ServiceCard({ service, theme, busy, onEdit, onDelete }) {
    const C = theme.colors;
    return (
        <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border, opacity: busy ? 0.6 : 1 }]}>
            <View style={styles.cardTop}>
                <View style={[styles.iconBox, { backgroundColor: `${C.primary}22` }]}>
                    <Ionicons name="hammer-outline" size={22} color={C.primary} />
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: C.textPrimary }]} numberOfLines={2}>{service.name}</Text>
                    {service.brand ? (
                        <View style={styles.bikeRow}>
                            <Ionicons name="bicycle-outline" size={14} color={C.primary} />
                            <Text style={{ color: C.textPrimary, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>{bikeLabel(service)}</Text>
                        </View>
                    ) : (
                        <View style={[styles.tag, { alignSelf: 'flex-start', marginTop: 4, backgroundColor: '#F59E0B1F', borderColor: '#F59E0B66' }]}>
                            <Text style={{ fontSize: 11.5, fontWeight: '800', color: C.textPrimary }}>Brand/model not set - edit to assign</Text>
                        </View>
                    )}
                    {!!service.description && (
                        <RichText html={service.description} style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={3} />
                    )}
                    <View style={styles.metaRow}>
                        <View style={[styles.tag, { backgroundColor: `${C.primary}1F`, borderColor: `${C.primary}55` }]}>
                            <Text style={{ fontSize: 12, fontWeight: '800', color: C.textPrimary }}>{formatPrice(service.price)}</Text>
                        </View>
                        <View style={styles.metaItem}>
                            <Ionicons name="time-outline" size={13} color={C.textMuted} />
                            <Text style={{ color: C.textMuted, fontSize: 12 }}>{formatDuration(service.estimatedMinutes)}</Text>
                        </View>
                        <View style={styles.metaItem}>
                            <Ionicons name="reorder-three-outline" size={14} color={C.textMuted} />
                            <Text style={{ color: C.textMuted, fontSize: 12 }}>Priority {service.priority}</Text>
                        </View>
                    </View>
                </View>
            </View>

            <View style={[styles.cardActions, { borderTopColor: C.border }]}>
                <TouchableOpacity onPress={onEdit} disabled={busy} style={styles.actionBtn} activeOpacity={0.7}>
                    <Ionicons name="create-outline" size={17} color={C.textPrimary} />
                    <Text style={{ color: C.textPrimary, fontWeight: '700', fontSize: 13 }}>Edit</Text>
                </TouchableOpacity>
                <View style={[styles.divider, { backgroundColor: C.border }]} />
                <TouchableOpacity onPress={onDelete} disabled={busy} style={styles.actionBtn} activeOpacity={0.7}>
                    <Ionicons name="trash-outline" size={17} color="#EF4444" />
                    <Text style={{ color: '#EF4444', fontWeight: '700', fontSize: 13 }}>Delete</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

export default function ManageServicesScreen() {
    const mode = useSelector((s) => s.theme?.mode || 'light');
    const theme = mode === 'dark' ? DarkTheme : LightTheme;
    const isDark = mode === 'dark';
    const C = theme.colors;
    const insets = useSafeAreaInsets();

    const role = useSelector(selectUserRole);
    const user = useSelector((s) => s.auth.user);
    const allowed = canManageServices(role, user);

    const [services, setServices] = useState([]);
    const [total, setTotal] = useState(0);
    const [brands, setBrands] = useState([]);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [filters, setFilters] = useState({ ...DEFAULT_FILTERS });
    const [filterOpen, setFilterOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);          // { type: 'success' | 'error', text }
    const [busyId, setBusyId] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);        // service being edited (null = creating)
    const noticeTimer = useRef(null);
    const searchTimer = useRef(null);

    // Refs keep infinite scroll race-free: onEndReached can fire several times before
    // React re-renders, so state alone cannot guard against duplicate page requests.
    const servicesRef = useRef([]);
    const pageRef = useRef(0);               // last page loaded
    const hasMoreRef = useRef(true);
    const loadingMoreRef = useRef(false);
    const requestSeq = useRef(0);            // bumped on every reset -> stale responses are ignored

    const flash = useCallback((type, text) => {
        setNotice({ type, text });
        if (noticeTimer.current) clearTimeout(noticeTimer.current);
        noticeTimer.current = setTimeout(() => setNotice(null), 4000);
    }, []);
    useEffect(() => () => {
        if (noticeTimer.current) clearTimeout(noticeTimer.current);
        if (searchTimer.current) clearTimeout(searchTimer.current);
    }, []);

    const handleSearchChange = (v) => {
        setSearch(v);
        clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => setDebouncedSearch(v.trim()), 400);
    };
    const clearSearch = () => {
        clearTimeout(searchTimer.current);
        setSearch('');
        setDebouncedSearch('');
    };

    const queryParams = useCallback(() => ({
        search: debouncedSearch,
        brandId: filters.brandId,
        modelId: filters.modelId,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        sortBy: filters.sortBy,
    }), [debouncedSearch, filters]);

    // mode: 'initial' (full-screen spinner) | 'refresh' (pull-to-refresh) |
    //       'silent' (after add / edit - re-reads what is already on screen, no spinner) |
    //       'more' (next page, triggered by scrolling)
    const load = useCallback(async (mode = 'initial') => {
        if (mode === 'more') {
            if (loadingMoreRef.current || !hasMoreRef.current) return;
            loadingMoreRef.current = true;
            setLoadingMore(true);
        } else {
            requestSeq.current += 1;
            if (mode === 'initial') setLoading(true);
        }
        const seq = requestSeq.current;

        try {
            const loaded = servicesRef.current.length;
            const page = mode === 'more' ? pageRef.current + 1 : 1;
            // 'silent' re-fetches everything already scrolled through in one request
            const limit = mode === 'silent' ? Math.min(100, Math.max(PAGE_SIZE, loaded)) : PAGE_SIZE;
            const res = await serviceCatalogService.listPaged({ ...queryParams(), page, limit });
            if (seq !== requestSeq.current) return; // a newer reset superseded this request

            let next = res.services;
            if (mode === 'more') {
                const seen = new Set(servicesRef.current.map((x) => x._id));
                next = [...servicesRef.current, ...res.services.filter((x) => !seen.has(x._id))];
            }
            servicesRef.current = next;
            pageRef.current = mode === 'silent' ? Math.max(1, Math.ceil(next.length / PAGE_SIZE)) : page;
            hasMoreRef.current = res.pagination.hasMore && res.services.length > 0;
            setServices(next);
            setTotal(res.pagination.total);
            setError(null);
        } catch (e) {
            if (seq === requestSeq.current) setError(getServiceApiError(e, 'Failed to load services'));
        } finally {
            if (mode === 'more') {
                loadingMoreRef.current = false;
                setLoadingMore(false);
            } else if (seq === requestSeq.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [queryParams]);

    const loadRef = useRef(load);
    loadRef.current = load;

    // First load, and again whenever the search text / filters / sort change.
    useEffect(() => {
        if (!allowed) { setLoading(false); return; }
        servicesRef.current = [];
        pageRef.current = 0;
        hasMoreRef.current = true;
        load('initial');
    }, [allowed, load]);

    useEffect(() => {
        if (!allowed) return;
        serviceCatalogService.brands().then(setBrands).catch(() => setBrands([]));
    }, [allowed]);

    const handleRefresh = () => { setRefreshing(true); load('refresh'); };
    const handleLoadMore = () => { if (!error && !loading) load('more'); };

    const filterCount = countActiveFilters(filters);
    const hasActiveFilters = filterCount > 0 || debouncedSearch.length > 0;
    const resetAll = () => { clearSearch(); setFilters({ ...DEFAULT_FILTERS }); };
    const sortLabel = SORT_OPTIONS.find((o) => o.value === filters.sortBy)?.label;
    const brandLabel = brands.find((b) => b._id === filters.brandId)?.brandName;
    const modelLabel = brands.find((b) => b._id === filters.brandId)?.models?.find((m) => m._id === filters.modelId)?.name;

    // Adding while a brand is filtered pre-ticks that brand with all its models.
    const initialTargets = filters.brandId
        ? { [filters.brandId]: filters.modelId
            ? [filters.modelId]
            : (brands.find((b) => b._id === filters.brandId)?.models || []).map((m) => m._id) }
        : {};

    const openCreate = () => { setEditing(null); setFormOpen(true); };
    const openEdit = (service) => { setEditing(service); setFormOpen(true); };

    // Throws on failure so the sheet can show the server's message (e.g. duplicate name).
    const saveService = async (payload) => {
        if (editing) {
            await serviceCatalogService.update(editing._id, payload);
            flash('success', 'Service updated.');
        } else {
            const result = await serviceCatalogService.create(payload);
            flash('success', result.message || 'Service added.');
        }
        setFormOpen(false);
        // The change can alter what matches the search / filter and where it sorts, so
        // re-read the list from the server instead of patching it locally.
        loadRef.current('silent');
    };

    const confirmDelete = (service) => {
        showPopUp(
            'Delete this service?',
            `"${service.name}"${service.brand ? ` for ${bikeLabel(service)}` : ''} will be permanently removed. Invoices that already used it are not affected.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete', style: 'destructive',
                    onPress: async () => {
                        setBusyId(service._id);
                        try {
                            await serviceCatalogService.remove(service._id);
                            servicesRef.current = servicesRef.current.filter((x) => x._id !== service._id);
                            setServices(servicesRef.current);
                            setTotal((t) => Math.max(0, t - 1));
                            flash('success', 'Service deleted.');
                        } catch (e) {
                            flash('error', getServiceApiError(e, 'Could not delete the service.'));
                        } finally {
                            setBusyId(null);
                        }
                    },
                },
            ]
        );
    };

    // ── states ──
    if (!allowed) {
        return (
            <TabScreenWrapper greeting={TITLE} showMenuIcon>
                <View style={[styles.center, { backgroundColor: C.background }]}>
                    <Ionicons name="lock-closed-outline" size={44} color={C.textMuted} />
                    <Text style={[styles.errTitle, { color: C.textPrimary }]}>Not allowed</Text>
                    <Text style={{ color: C.textMuted, textAlign: 'center' }}>
                        Only admins and managers can manage services.
                    </Text>
                </View>
            </TabScreenWrapper>
        );
    }

    const header = (
        <View style={{ gap: 12, paddingBottom: 4 }}>
            <View style={styles.searchRow}>
                <View style={[styles.searchWrap, { backgroundColor: C.surface, borderColor: C.border }]}>
                    <Ionicons name="search-outline" size={17} color={C.textMuted} />
                    <TextInput
                        value={search}
                        onChangeText={handleSearchChange}
                        placeholder="Search service, brand or model..."
                        placeholderTextColor={C.textMuted}
                        style={[styles.searchInput, { color: C.textPrimary }]}
                        returnKeyType="search"
                        autoCorrect={false}
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={clearSearch} hitSlop={10}>
                            <Ionicons name="close-circle" size={18} color={C.textMuted} />
                        </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity
                    onPress={() => setFilterOpen(true)}
                    activeOpacity={0.8}
                    style={[styles.filterBtn, { backgroundColor: filterCount ? C.primary : C.surface, borderColor: filterCount ? C.primary : C.border }]}
                >
                    <Ionicons name="options-outline" size={20} color={filterCount ? '#1a1a1a' : C.textPrimary} />
                    {filterCount > 0 && (
                        <View style={styles.badge}><Text style={styles.badgeText}>{filterCount}</Text></View>
                    )}
                </TouchableOpacity>
            </View>

            {hasActiveFilters && (
                <View style={styles.activeRow}>
                    {filters.sortBy !== 'priority' && <Text style={[styles.activeChip, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surface }]}>Sort: {sortLabel}</Text>}
                    {!!brandLabel && <Text style={[styles.activeChip, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surface }]}>{brandLabel}{modelLabel ? ` · ${modelLabel}` : ''}</Text>}
                    {(filters.minPrice !== '' || filters.maxPrice !== '') && (
                        <Text style={[styles.activeChip, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surface }]}>
                            ₹{filters.minPrice || '0'} – {filters.maxPrice ? `₹${filters.maxPrice}` : 'any'}
                        </Text>
                    )}
                    <TouchableOpacity onPress={resetAll} hitSlop={8}>
                        <Text style={{ color: C.primary, fontWeight: '800', fontSize: 12.5 }}>Clear all</Text>
                    </TouchableOpacity>
                </View>
            )}

            <Text style={{ color: C.textMuted, fontSize: 12.5, lineHeight: 18 }}>
                {total} service{total === 1 ? '' : 's'}{hasActiveFilters ? ' found' : ''}
                {filters.sortBy === 'priority' ? ' · shown in priority order (lowest number first).' : '.'}
            </Text>

            {!!notice && (
                <View style={[styles.notice, {
                    backgroundColor: notice.type === 'error' ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                    borderColor: notice.type === 'error' ? '#EF4444' : '#10B981',
                }]}>
                    <Ionicons
                        name={notice.type === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                        size={17}
                        color={notice.type === 'error' ? '#EF4444' : '#10B981'}
                    />
                    <Text style={{ flex: 1, color: C.textPrimary, fontSize: 13 }}>{notice.text}</Text>
                </View>
            )}
        </View>
    );

    const emptyState = loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={C.primary} /></View>
    ) : error ? (
        <View style={styles.center}>
            <Ionicons name="cloud-offline-outline" size={44} color={C.textMuted} />
            <Text style={[styles.errTitle, { color: C.textPrimary }]}>Couldn't load services</Text>
            <Text style={{ color: C.textMuted, textAlign: 'center' }}>{error}</Text>
            <TouchableOpacity onPress={() => load()} style={[styles.retry, { backgroundColor: C.primary }]}>
                <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Retry</Text>
            </TouchableOpacity>
        </View>
    ) : hasActiveFilters ? (
        <View style={[styles.empty, { borderColor: C.border, backgroundColor: C.surface }]}>
            <Ionicons name="search-outline" size={40} color={C.textMuted} />
            <Text style={[styles.errTitle, { color: C.textPrimary, marginTop: 0 }]}>No matching services</Text>
            <Text style={{ color: C.textMuted, textAlign: 'center' }}>Try a different search or adjust the filters.</Text>
            <TouchableOpacity onPress={resetAll} style={[styles.retry, { backgroundColor: C.primary }]} activeOpacity={0.85}>
                <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Clear search & filters</Text>
            </TouchableOpacity>
        </View>
    ) : (
        <View style={[styles.empty, { borderColor: C.border, backgroundColor: C.surface }]}>
            <Ionicons name="hammer-outline" size={40} color={C.textMuted} />
            <Text style={[styles.errTitle, { color: C.textPrimary, marginTop: 0 }]}>No services yet</Text>
            <Text style={{ color: C.textMuted, textAlign: 'center', lineHeight: 19 }}>
                Pick the brands and models, then add the services you offer for them with a price and approx. time, so they can be picked quickly on invoices.
            </Text>
            <TouchableOpacity onPress={openCreate} style={[styles.retry, { backgroundColor: C.primary }]} activeOpacity={0.85}>
                <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Add the first service</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <TabScreenWrapper greeting={TITLE} showMenuIcon>
            <View style={{ flex: 1, backgroundColor: C.background }}>
                <FlatList
                    data={services}
                    keyExtractor={(item) => item._id}
                    renderItem={({ item }) => (
                        <ServiceCard
                            service={item}
                            theme={theme}
                            busy={busyId === item._id}
                            onEdit={() => openEdit(item)}
                            onDelete={() => confirmDelete(item)}
                        />
                    )}
                    ListHeaderComponent={header}
                    ListEmptyComponent={emptyState}
                    ListFooterComponent={
                        loadingMore ? <ActivityIndicator size="small" color={C.primary} style={{ marginVertical: 16 }} />
                        : (!!error && services.length > 0) ? (
                            <TouchableOpacity onPress={() => { setError(null); load('more'); }} style={{ alignItems: 'center', paddingVertical: 14 }}>
                                <Text style={{ color: '#EF4444', fontSize: 12.5 }}>Couldn't load more: {error} — tap to retry</Text>
                            </TouchableOpacity>
                        ) : null
                    }
                    ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={{ padding: 16, gap: 0, paddingBottom: insets.bottom + 120, flexGrow: 1 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.primary} colors={[C.primary]} />
                    }
                />

                {/* ── Sticky action bar ── */}
                <View style={[styles.bar, { backgroundColor: C.background, borderTopColor: C.border, paddingBottom: insets.bottom + 12 }]}>
                    <TouchableOpacity onPress={openCreate} activeOpacity={0.85} style={[styles.barBtn, { backgroundColor: C.primary }]}>
                        <Ionicons name="add" size={20} color="#1a1a1a" />
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#1a1a1a' }}>Add service</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ServiceFilterSheet
                visible={filterOpen}
                filters={filters}
                brands={brands}
                theme={theme}
                onClose={() => setFilterOpen(false)}
                onApply={(f) => { setFilters(f); setFilterOpen(false); }}
            />

            <ServiceFormModal
                visible={formOpen}
                service={editing}
                brands={brands}
                initialTargets={initialTargets}
                theme={theme}
                isDark={isDark}
                onClose={() => setFormOpen(false)}
                onSave={saveService}
            />
        </TabScreenWrapper>
    );
}

const styles = StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
    errTitle: { fontSize: 17, fontWeight: '800', marginTop: 6 },
    retry: { marginTop: 8, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 14 },
    notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 12 },
    empty: { alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 20, padding: 28, borderStyle: 'dashed' },
    searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    searchWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 11 },
    searchInput: { flex: 1, fontSize: 14, padding: 0 },
    filterBtn: { width: 46, height: 46, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    badge: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    badgeText: { color: '#fff', fontSize: 10.5, fontWeight: '800' },
    activeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    activeChip: { fontSize: 11.5, fontWeight: '600', borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden' },
    bikeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
    card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
    cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },
    iconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    name: { fontSize: 16, fontWeight: '900', letterSpacing: -0.2 },
    metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 8 },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    tag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, borderWidth: 1 },
    cardActions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
    actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12 },
    divider: { width: StyleSheet.hairlineWidth },
    bar: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
    barBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16, paddingVertical: 15 },
});
