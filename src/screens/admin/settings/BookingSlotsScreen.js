// src/screens/admin/settings/BookingSlotsScreen.js
//
// Admin / Operational Manager control for the customer app's "When to come?" step:
//   • create, edit, enable/disable and delete bookable time slots
//   • optional per-day capacity ("Fully booked" once reached)
//   • "Generate slots" to build a whole working day in one go
//
// Server: /api/admin/booking-slots (guarded by authAdmin + requireAdminOrManager).
// With NO slots configured customers can still pick any time (legacy behaviour) — the
// banner at the top says which mode is live.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Switch,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LightTheme, DarkTheme } from '../../../styles/Theme';
import TabScreenWrapper from '../../../components/common/TabScreenWrapper';
import SlotFormModal from '../../../components/admin/slots/SlotFormModal';
import GenerateSlotsModal from '../../../components/admin/slots/GenerateSlotsModal';
import { showPopUp } from '../../../utils/popupService';
import { selectUserRole } from '../../../store/slices/authSlice';
import { bookingSlotService, getSlotApiError } from '../../../services/bookingSlotService';
import { canManageBookingSlots, capacityText, formatSlotRange, sortSlots } from '../../../utils/bookingSlotUtils';

const TITLE = 'Booking Slots';

// ── Small building blocks ────────────────────────────────────────────────────
function SlotCard({ slot, theme, busy, onToggle, onEdit, onDelete }) {
    const C = theme.colors;
    const active = slot.isActive !== false;
    return (
        <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border, opacity: active ? 1 : 0.75 }]}>
            <View style={styles.cardTop}>
                <View style={[styles.iconBox, { backgroundColor: active ? `${C.primary}22` : C.surfaceLow }]}>
                    <Ionicons name="time-outline" size={22} color={active ? C.primary : C.textMuted} />
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={[styles.range, { color: C.textPrimary }]} numberOfLines={1}>{formatSlotRange(slot)}</Text>
                    <View style={styles.metaRow}>
                        {!!slot.label && (
                            <View style={[styles.tag, { backgroundColor: `${C.primary}1F`, borderColor: `${C.primary}55` }]}>
                                <Text style={{ fontSize: 11, fontWeight: '800', color: C.textPrimary }}>{slot.label}</Text>
                            </View>
                        )}
                        <Text style={{ color: C.textMuted, fontSize: 12 }}>{capacityText(slot)}</Text>
                    </View>
                </View>

                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Switch
                        value={active}
                        onValueChange={onToggle}
                        disabled={busy}
                        trackColor={{ false: C.border, true: C.primary }}
                        thumbColor="#fff"
                    />
                    <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5, color: active ? '#10B981' : C.textMuted }}>
                        {active ? 'ACTIVE' : 'HIDDEN'}
                    </Text>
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

// ─── Screen ──────────────────────────────────────────────────────────────────
export default function BookingSlotsScreen() {
    const mode = useSelector((s) => s.theme?.mode || 'light');
    const theme = mode === 'dark' ? DarkTheme : LightTheme;
    const isDark = mode === 'dark';
    const C = theme.colors;
    const insets = useSafeAreaInsets();

    const role = useSelector(selectUserRole);
    const user = useSelector((s) => s.auth.user);
    const allowed = canManageBookingSlots(role, user);

    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);          // { type: 'success' | 'error', text }
    const [busyId, setBusyId] = useState(null);          // slot being toggled / deleted
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState(null);        // slot being edited (null = creating)
    const [generateOpen, setGenerateOpen] = useState(false);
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
            setSlots(sortSlots(await bookingSlotService.list()));
        } catch (e) {
            setError(getSlotApiError(e, 'Failed to load time slots'));
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => { if (allowed) load(); else setLoading(false); }, [allowed, load]);

    const activeCount = useMemo(() => slots.filter((s) => s.isActive !== false).length, [slots]);

    // ── actions ──
    const openCreate = () => { setEditing(null); setFormOpen(true); };
    const openEdit = (slot) => { setEditing(slot); setFormOpen(true); };

    // Throws on failure so the sheet can show the server's message (e.g. duplicate start time).
    const saveSlot = async (payload) => {
        if (editing) {
            const updated = await bookingSlotService.update(editing._id, payload);
            setSlots((prev) => sortSlots(prev.map((s) => (s._id === updated._id ? updated : s))));
            flash('success', 'Time slot updated.');
        } else {
            const created = await bookingSlotService.create(payload);
            setSlots((prev) => sortSlots([...prev, created]));
            flash('success', 'Time slot added.');
        }
        setFormOpen(false);
    };

    const toggleSlot = async (slot) => {
        const next = slot.isActive === false;            // currently hidden → activate
        setBusyId(slot._id);
        setSlots((prev) => prev.map((s) => (s._id === slot._id ? { ...s, isActive: next } : s)));   // optimistic
        try {
            const updated = await bookingSlotService.toggle(slot._id, next);
            setSlots((prev) => prev.map((s) => (s._id === updated._id ? updated : s)));
        } catch (e) {
            setSlots((prev) => prev.map((s) => (s._id === slot._id ? { ...s, isActive: !next } : s))); // roll back
            flash('error', getSlotApiError(e, 'Could not update the slot.'));
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = (slot) => {
        const isLast = slots.length === 1;
        showPopUp(
            'Delete this time slot?',
            `${formatSlotRange(slot)}${slot.label ? ` (${slot.label})` : ''} will no longer be offered to customers. ` +
            'Bookings already made for it keep their time.' +
            (isLast ? ' This is your last slot — with none left, customers can pick any time again.' : ''),
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete', style: 'destructive',
                    onPress: async () => {
                        setBusyId(slot._id);
                        try {
                            await bookingSlotService.remove(slot._id);
                            setSlots((prev) => prev.filter((s) => s._id !== slot._id));
                            flash('success', 'Time slot deleted.');
                        } catch (e) {
                            flash('error', getSlotApiError(e, 'Could not delete the slot.'));
                        } finally {
                            setBusyId(null);
                        }
                    },
                },
            ]
        );
    };

    const generate = async (payload) => {
        const result = await bookingSlotService.generate(payload);
        setSlots(sortSlots(result.slots || []));
        setGenerateOpen(false);
        const parts = [`${result.created} slot${result.created === 1 ? '' : 's'} created`];
        if (result.skipped) parts.push(`${result.skipped} already existed`);
        if (result.removed) parts.push(`${result.removed} old slot${result.removed === 1 ? '' : 's'} removed`);
        flash('success', `${parts.join(' · ')}.`);
    };

    // ── states ──
    if (!allowed) {
        return (
            <TabScreenWrapper greeting={TITLE} showMenuIcon>
                <View style={[styles.center, { backgroundColor: C.background }]}>
                    <Ionicons name="lock-closed-outline" size={44} color={C.textMuted} />
                    <Text style={[styles.errTitle, { color: C.textPrimary }]}>Not allowed</Text>
                    <Text style={{ color: C.textMuted, textAlign: 'center' }}>
                        Only admins and managers can manage booking time slots.
                    </Text>
                </View>
            </TabScreenWrapper>
        );
    }

    if (loading && slots.length === 0 && !error) {
        return (
            <TabScreenWrapper greeting={TITLE} showMenuIcon>
                <View style={[styles.center, { backgroundColor: C.background }]}>
                    <ActivityIndicator size="large" color={C.primary} />
                </View>
            </TabScreenWrapper>
        );
    }

    if (error && slots.length === 0) {
        return (
            <TabScreenWrapper greeting={TITLE} showMenuIcon>
                <View style={[styles.center, { backgroundColor: C.background }]}>
                    <Ionicons name="cloud-offline-outline" size={44} color={C.textMuted} />
                    <Text style={[styles.errTitle, { color: C.textPrimary }]}>Couldn't load time slots</Text>
                    <Text style={{ color: C.textMuted, textAlign: 'center' }}>{error}</Text>
                    <TouchableOpacity onPress={() => load()} style={[styles.retry, { backgroundColor: C.primary }]}>
                        <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Retry</Text>
                    </TouchableOpacity>
                </View>
            </TabScreenWrapper>
        );
    }

    // What customers currently experience
    const liveMode = slots.length === 0 ? 'free' : activeCount === 0 ? 'none' : 'slots';
    const banner = {
        free: {
            color: '#F59E0B', icon: 'information-circle-outline', title: 'No slots set up yet',
            text: 'Customers can pick any default time (8:00 AM – 7:30 PM, every 30 min). Add slots to control exactly when they can book.',
        },
        none: {
            color: '#EF4444', icon: 'alert-circle-outline', title: 'All slots are hidden',
            text: 'Customers cannot book a Schedule Repair right now. Activate at least one slot.',
        },
        slots: {
            color: '#10B981', icon: 'checkmark-circle-outline', title: `${activeCount} of ${slots.length} slot${slots.length === 1 ? '' : 's'} live`,
            text: 'Customers choose from the active slots below. Changes apply immediately.',
        },
    }[liveMode];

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
                    <View style={[styles.banner, { borderColor: banner.color, backgroundColor: `${banner.color}1F` }]}>
                        <Ionicons name={banner.icon} size={22} color={banner.color} />
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.bannerTitle, { color: C.textPrimary }]}>{banner.title}</Text>
                            <Text style={{ color: C.textMuted, fontSize: 12, lineHeight: 17, marginTop: 2 }}>{banner.text}</Text>
                        </View>
                    </View>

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

                    {!!error && slots.length > 0 && (
                        <Text style={{ color: '#EF4444', fontSize: 12 }}>Couldn't refresh: {error}</Text>
                    )}

                    {slots.length === 0 ? (
                        <View style={[styles.empty, { borderColor: C.border, backgroundColor: C.surface }]}>
                            <Ionicons name="calendar-outline" size={40} color={C.textMuted} />
                            <Text style={[styles.errTitle, { color: C.textPrimary, marginTop: 0 }]}>No time slots yet</Text>
                            <Text style={{ color: C.textMuted, textAlign: 'center', lineHeight: 19 }}>
                                Generate a full day in one tap (for example 9 AM – 6 PM, hourly), or add slots one by one.
                            </Text>
                            <TouchableOpacity onPress={() => setGenerateOpen(true)} style={[styles.retry, { backgroundColor: C.primary }]} activeOpacity={0.85}>
                                <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Generate a day of slots</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        slots.map((slot) => (
                            <SlotCard
                                key={slot._id}
                                slot={slot}
                                theme={theme}
                                busy={busyId === slot._id}
                                onToggle={() => toggleSlot(slot)}
                                onEdit={() => openEdit(slot)}
                                onDelete={() => confirmDelete(slot)}
                            />
                        ))
                    )}
                </ScrollView>

                {/* ── Sticky action bar ── */}
                <View style={[styles.bar, { backgroundColor: C.background, borderTopColor: C.border, paddingBottom: insets.bottom + 12 }]}>
                    <TouchableOpacity
                        onPress={() => setGenerateOpen(true)}
                        activeOpacity={0.85}
                        style={[styles.barBtnOutline, { borderColor: C.border, backgroundColor: C.surface }]}
                    >
                        <Ionicons name="flash-outline" size={18} color={C.textPrimary} />
                        <Text style={{ color: C.textPrimary, fontWeight: '800', fontSize: 14 }}>Generate</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={openCreate} activeOpacity={0.85} style={[styles.barBtn, { backgroundColor: C.primary }]}>
                        <Ionicons name="add" size={20} color="#1a1a1a" />
                        <Text style={{ fontSize: 15, fontWeight: '800', color: '#1a1a1a' }}>Add slot</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <SlotFormModal
                visible={formOpen}
                slot={editing}
                theme={theme}
                isDark={isDark}
                onClose={() => setFormOpen(false)}
                onSave={saveSlot}
            />
            <GenerateSlotsModal
                visible={generateOpen}
                existingCount={slots.length}
                theme={theme}
                isDark={isDark}
                onClose={() => setGenerateOpen(false)}
                onGenerate={generate}
            />
        </TabScreenWrapper>
    );
}

const styles = StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
    errTitle: { fontSize: 17, fontWeight: '800', marginTop: 6 },
    retry: { marginTop: 8, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 14 },
    banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
    bannerTitle: { fontSize: 14.5, fontWeight: '800' },
    notice: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 12 },
    empty: { alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 20, padding: 28, borderStyle: 'dashed' },
    card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
    iconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    range: { fontSize: 16.5, fontWeight: '900', letterSpacing: -0.2 },
    metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    tag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, borderWidth: 1 },
    cardActions: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
    actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12 },
    divider: { width: StyleSheet.hairlineWidth },
    bar: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
    barBtnOutline: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, borderRadius: 16, borderWidth: 1 },
    barBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16, paddingVertical: 15 },
});
