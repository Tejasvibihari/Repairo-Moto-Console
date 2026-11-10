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
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LightTheme, DarkTheme } from '../../../styles/Theme';
import TabScreenWrapper from '../../../components/common/TabScreenWrapper';
import ServiceFormModal from '../../../components/admin/services/ServiceFormModal';
import { showPopUp } from '../../../utils/popupService';
import { selectUserRole } from '../../../store/slices/authSlice';
import { serviceCatalogService, getServiceApiError } from '../../../services/serviceCatalogService';
import { bikeLabel, canManageServices, formatDuration, formatPrice, sortServices } from '../../../utils/serviceUtils';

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
                        <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }} numberOfLines={2}>{service.description}</Text>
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
    const [brands, setBrands] = useState([]);
    const [filterBrand, setFilterBrand] = useState('');   // '' = all brands
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);          // { type: 'success' | 'error', text }
    const [busyId, setBusyId] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);        // service being edited (null = creating)
    const noticeTimer = useRef(null);

    const flash = useCallback((type, text) => {
        setNotice({ type, text });
        if (noticeTimer.current) clearTimeout(noticeTimer.current);
        noticeTimer.current = setTimeout(() => setNotice(null), 4000);
    }, []);
    useEffect(() => () => noticeTimer.current && clearTimeout(noticeTimer.current), []);

    const load = useCallback(async (isRefresh = false) => {
        try {
            if (!isRefresh) setLoading(true);
            setError(null);
            setServices(sortServices(await serviceCatalogService.list()));
        } catch (e) {
            setError(getServiceApiError(e, 'Failed to load services'));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => { if (allowed) load(); else setLoading(false); }, [allowed, load]);
    useEffect(() => {
        if (!allowed) return;
        serviceCatalogService.brands().then(setBrands).catch(() => setBrands([]));
    }, [allowed]);

    const visibleServices = filterBrand ? services.filter((sv) => String(sv.brand) === filterBrand) : services;
    // Adding while a brand is filtered pre-ticks that brand with all its models.
    const initialTargets = filterBrand
        ? { [filterBrand]: (brands.find((b) => b._id === filterBrand)?.models || []).map((m) => m._id) }
        : {};

    const openCreate = () => { setEditing(null); setFormOpen(true); };
    const openEdit = (service) => { setEditing(service); setFormOpen(true); };

    // Throws on failure so the sheet can show the server's message (e.g. duplicate name).
    const saveService = async (payload) => {
        if (editing) {
            const updated = await serviceCatalogService.update(editing._id, payload);
            setServices((prev) => sortServices(prev.map((s) => (s._id === updated._id ? updated : s))));
            flash('success', 'Service updated.');
        } else {
            const result = await serviceCatalogService.create(payload);
            setServices((prev) => sortServices([...prev, ...result.services]));
            flash('success', result.message || 'Service added.');
        }
        setFormOpen(false);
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
                            setServices((prev) => prev.filter((s) => s._id !== service._id));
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

    if (loading && services.length === 0 && !error) {
        return (
            <TabScreenWrapper greeting={TITLE} showMenuIcon>
                <View style={[styles.center, { backgroundColor: C.background }]}>
                    <ActivityIndicator size="large" color={C.primary} />
                </View>
            </TabScreenWrapper>
        );
    }

    if (error && services.length === 0) {
        return (
            <TabScreenWrapper greeting={TITLE} showMenuIcon>
                <View style={[styles.center, { backgroundColor: C.background }]}>
                    <Ionicons name="cloud-offline-outline" size={44} color={C.textMuted} />
                    <Text style={[styles.errTitle, { color: C.textPrimary }]}>Couldn't load services</Text>
                    <Text style={{ color: C.textMuted, textAlign: 'center' }}>{error}</Text>
                    <TouchableOpacity onPress={() => load()} style={[styles.retry, { backgroundColor: C.primary }]}>
                        <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Retry</Text>
                    </TouchableOpacity>
                </View>
            </TabScreenWrapper>
        );
    }

    return (
        <TabScreenWrapper greeting={TITLE} showMenuIcon>
            <View style={{ flex: 1, backgroundColor: C.background }}>
                <ScrollView
                    contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 120 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => { setRefreshing(true); load(true); }}
                            tintColor={C.primary}
                            colors={[C.primary]}
                        />
                    }
                >
                    <Text style={{ color: C.textMuted, fontSize: 12.5, lineHeight: 18 }}>
                        {visibleServices.length} service{visibleServices.length === 1 ? '' : 's'} · shown in priority order (lowest number first).
                        Each belongs to one brand and model and can be picked while creating an invoice for that bike.
                    </Text>

                    {brands.length > 0 && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
                            {[{ _id: '', brandName: 'All brands' }, ...brands].map((b) => {
                                const on = filterBrand === b._id;
                                return (
                                    <TouchableOpacity key={b._id || 'all'} onPress={() => setFilterBrand(b._id)} activeOpacity={0.8}
                                        style={[styles.filterChip, { borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface }]}>
                                        <Text style={{ fontSize: 12.5, fontWeight: on ? '800' : '600', color: on ? '#1a1a1a' : C.textPrimary }}>{b.brandName}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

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

                    {!!error && services.length > 0 && (
                        <Text style={{ color: '#EF4444', fontSize: 12 }}>Couldn't refresh: {error}</Text>
                    )}

                    {services.length === 0 ? (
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
                    ) : visibleServices.length === 0 ? (
                        <Text style={{ color: C.textMuted, textAlign: 'center', paddingVertical: 24 }}>No services for this brand yet.</Text>
                    ) : (
                        visibleServices.map((service) => (
                            <ServiceCard
                                key={service._id}
                                service={service}
                                theme={theme}
                                busy={busyId === service._id}
                                onEdit={() => openEdit(service)}
                                onDelete={() => confirmDelete(service)}
                            />
                        ))
                    )}
                </ScrollView>

                {/* ── Sticky action bar ── */}
                <View style={[styles.bar, { backgroundColor: C.background, borderTopColor: C.border, paddingBottom: insets.bottom + 12 }]}>
                    <TouchableOpacity onPress={openCreate} activeOpacity={0.85} style={[styles.barBtn, { backgroundColor: C.primary }]}>
                        <Ionicons name="add" size={20} color="#1a1a1a" />
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#1a1a1a' }}>Add service</Text>
                    </TouchableOpacity>
                </View>
            </View>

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
    filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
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
