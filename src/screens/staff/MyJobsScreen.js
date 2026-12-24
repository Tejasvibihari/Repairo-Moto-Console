// Jobs given to this staff member on customer orders (washing, polishing, detailing…).
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LightTheme, DarkTheme } from '../../styles/Theme';
import TabScreenWrapper from '../../components/common/TabScreenWrapper';
import { jobService, jobError } from '../../services/jobService';
import { callNumber } from '../../utils/phoneUtils';
import { openMap } from '../../utils/leadUtils';
import { fmtDateKey } from '../../utils/adminAttendanceUtils';
import { showPopUp } from '../../utils/popupService';

const TABS = [{ key: 'open', label: 'To do' }, { key: 'done', label: 'Done' }];
const STATUS = {
    assigned: { label: 'New', color: '#E2A731' },
    in_progress: { label: 'Started', color: '#3498DB' },
    done: { label: 'Done', color: '#2ECC9A' },
};
// booking days are stored as UTC midnight, finish times are real instants (shown in Indian time)
const bookingDay = (iso) => (iso ? fmtDateKey(String(iso).slice(0, 10), false) : '');
const doneDay = (iso) => (iso ? fmtDateKey(new Date(new Date(iso).getTime() + 330 * 60000).toISOString().slice(0, 10), false) : '');

const Row = ({ icon, text, c, onPress }) => (
    <TouchableOpacity disabled={!onPress} onPress={onPress} style={s.row} accessibilityRole={onPress ? 'button' : 'text'}>
        <Ionicons name={icon} size={16} color={c.primary} />
        <Text style={[s.rowText, { color: c.textSecondary }, onPress && { textDecorationLine: 'underline' }]}>{text}</Text>
    </TouchableOpacity>
);

function JobCard({ job, c, busy, onUpdate }) {
    const [note, setNote] = useState('');
    const { order } = job;
    const done = job.status === 'done';
    const st = STATUS[job.status] || STATUS.assigned;
    const [lng, lat] = order.userLocation?.coordinates || [];
    return (
        <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={s.head}>
                <View style={{ flex: 1 }}>
                    <Text style={[s.task, { color: c.textPrimary }]}>{job.task}</Text>
                    <Text style={[s.sub, { color: c.textMuted }]}>Order #{order.orderId}</Text>
                </View>
                <View style={[s.pill, { backgroundColor: `${st.color}22` }]}><Text style={[s.pillText, { color: st.color }]}>{st.label}</Text></View>
            </View>
            <Row icon="bicycle-outline" c={c} text={`${order.selectedBrand || ''} ${order.modelName || order.selectedModel || ''}`.trim()} />
            <Row icon="calendar-outline" c={c} text={done ? `Finished ${doneDay(job.doneAt)}` : `${bookingDay(order.preferredDate)}, ${order.preferredTime || ''}`} />
            {!done && <Row icon="location-outline" c={c} text={[order.address, order.city].filter(Boolean).join(', ')} onPress={() => openMap({ latitude: lat, longitude: lng, address: order.address, city: order.city })} />}
            {!done && <Row icon="call-outline" c={c} text={`${order.name}, ${order.contactNo}`} onPress={() => callNumber(order.contactNo)} />}
            {!!job.note && <Text style={[s.note, { color: c.textSecondary, backgroundColor: c.surfaceLow }]}>{job.note}</Text>}
            {job.status === 'in_progress' && (
                <TextInput value={note} onChangeText={setNote} maxLength={300} placeholder="Note for the office (optional)" placeholderTextColor={c.textMuted}
                    style={[s.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceLow }]} />
            )}
            {!done && (
                <TouchableOpacity disabled={busy} activeOpacity={0.85} accessibilityRole="button"
                    onPress={() => onUpdate(job, job.status === 'assigned' ? 'start' : 'done', note)}
                    style={[s.btn, { backgroundColor: c.primary, opacity: busy ? 0.6 : 1 }]}>
                    <Ionicons name={job.status === 'assigned' ? 'play' : 'checkmark-circle'} size={18} color="#1a1a1a" />
                    <Text style={s.btnText}>{job.status === 'assigned' ? 'Start job' : 'Mark as done'}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

export default function MyJobsScreen() {
    const mode = useSelector((st) => st.theme?.mode || 'light');
    const c = (mode === 'dark' ? DarkTheme : LightTheme).colors;
    const [view, setView] = useState('open');
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        try { setJobs(await jobService.mine(view)); setError(''); }
        catch (e) { setError(jobError(e, 'Could not load your jobs. Pull down to try again.')); }
        finally { setLoading(false); setRefreshing(false); }
    }, [view]);
    useFocusEffect(useCallback(() => { load(); }, [load]));

    const update = async (job, action, note) => {
        setBusy(true);
        try { await jobService.update(job._id, action, note); }
        catch (e) { showPopUp('My Jobs', jobError(e, 'Could not update the job. Check your internet and try again.')); }
        await load();
        setBusy(false);
    };
    const changeView = (key) => { if (key !== view) { setJobs([]); setLoading(true); setView(key); } };

    return (
        <TabScreenWrapper greeting="My Jobs" showMenuIcon>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={[s.seg, { backgroundColor: c.surface, borderColor: c.border }]}>
                    {TABS.map((t) => (
                        <TouchableOpacity key={t.key} onPress={() => changeView(t.key)} accessibilityRole="tab" accessibilityState={{ selected: view === t.key }}
                            style={[s.segBtn, view === t.key && { backgroundColor: c.primary }]}>
                            <Text style={[s.segText, { color: view === t.key ? '#1a1a1a' : c.textSecondary }]}>{t.label}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
                {loading ? <ActivityIndicator style={{ marginTop: 48 }} color={c.primary} /> : (
                    <FlatList
                        data={error ? [] : jobs}
                        keyExtractor={(j) => j._id}
                        renderItem={({ item }) => <JobCard job={item} c={c} busy={busy} onUpdate={update} />}
                        contentContainerStyle={s.list}
                        keyboardShouldPersistTaps="handled"
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} colors={[c.primary]} />}
                        ListEmptyComponent={<Text style={[s.empty, { color: error ? c.error : c.textMuted }]}>{error || (view === 'open' ? 'No jobs right now. New ones appear here when the office assigns them.' : 'Finished jobs will appear here.')}</Text>}
                    />
                )}
            </KeyboardAvoidingView>
        </TabScreenWrapper>
    );
}

const s = StyleSheet.create({
    seg: { flexDirection: 'row', marginHorizontal: 16, marginTop: 14, padding: 4, borderRadius: 14, borderWidth: 1 },
    segBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
    segText: { fontSize: 14, fontWeight: '700' },
    list: { padding: 16, paddingBottom: 120, gap: 12 },
    card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
    head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    task: { fontSize: 17, fontWeight: '800' },
    sub: { fontSize: 13, marginTop: 2 },
    pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
    pillText: { fontSize: 12, fontWeight: '800' },
    row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 2 },
    rowText: { flex: 1, fontSize: 14, lineHeight: 19 },
    note: { fontSize: 13, padding: 10, borderRadius: 10 },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
    btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 14, marginTop: 4 },
    btnText: { fontSize: 15, fontWeight: '800', color: '#1a1a1a' },
    empty: { textAlign: 'center', marginTop: 60, fontSize: 14, lineHeight: 20, paddingHorizontal: 24 },
});
