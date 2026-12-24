// Order detail → "Other jobs": give a task on this order to a washer, detailer or any staff member whose role has My Jobs.
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { jobService, jobError } from '../../../services/jobService';

const STATUS = { assigned: 'Assigned', in_progress: 'Started', done: 'Done' };

export default function OrderJobsCard({ order, theme, canManage, showAlert }) {
    const c = theme.colors;
    const open = canManage && !['Completed', 'Cancelled'].includes(order.status);
    const [jobs, setJobs] = useState(order.jobs || []);
    const [adding, setAdding] = useState(false);
    const [staff, setStaff] = useState(null);
    const [employeeId, setEmployeeId] = useState(null);
    const [task, setTask] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => { setJobs(order.jobs || []); }, [order.jobs]);

    const run = async (action) => {
        setBusy(true);
        try { setJobs(await action()); return true; }
        catch (e) { showAlert('Error', jobError(e, 'Could not save the job.')); return false; }
        finally { setBusy(false); }
    };
    const start = async () => {
        setAdding(true);
        try { setStaff(await jobService.staff()); }
        catch (e) { setAdding(false); showAlert('Error', jobError(e, 'Could not load staff.')); }
    };
    const assign = async () => {
        if (await run(() => jobService.assign(order._id, employeeId, task.trim()))) { setAdding(false); setTask(''); setEmployeeId(null); }
    };
    const ready = employeeId && task.trim().length >= 2 && !busy;

    if (!open && !jobs.length) return null;
    return (
        <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[s.title, { color: c.textPrimary }]}>Other jobs</Text>
            {!jobs.length && !adding && <Text style={{ color: c.textMuted, fontSize: 13 }}>Washing, polishing or any other work on this bike.</Text>}
            {jobs.map((j) => (
                <View key={j._id} style={[s.job, { borderColor: c.border }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[s.task, { color: c.textPrimary }]}>{j.task}</Text>
                        <Text style={{ color: c.textMuted, fontSize: 12.5 }}>{j.name} ({j.role}), {STATUS[j.status]}{j.note ? `: ${j.note}` : ''}</Text>
                    </View>
                    {open && j.status !== 'done' && (
                        <TouchableOpacity disabled={busy} hitSlop={10} accessibilityLabel={`Remove ${j.task}`} onPress={() => run(() => jobService.remove(order._id, j._id))}>
                            <Ionicons name="trash-outline" size={18} color={c.error} />
                        </TouchableOpacity>
                    )}
                </View>
            ))}
            {open && !adding && (
                <TouchableOpacity onPress={start} style={[s.add, { borderColor: `${c.primary}66`, backgroundColor: `${c.primary}14` }]}>
                    <Ionicons name="add" size={18} color={c.primary} /><Text style={[s.addText, { color: c.primary }]}>Assign a job</Text>
                </TouchableOpacity>
            )}
            {open && adding && (
                <View style={{ gap: 10 }}>
                    <TextInput value={task} onChangeText={setTask} maxLength={200} placeholder="Job, for example full wash" placeholderTextColor={c.textMuted}
                        style={[s.input, { color: c.textPrimary, borderColor: c.border, backgroundColor: c.surfaceLow }]} />
                    <Text style={{ color: c.textMuted, fontSize: 13 }}>
                        {!staff ? 'Loading staff…' : staff.length ? 'Choose who does it:' : 'No staff can be given jobs yet. On the website, give someone a role with “My Jobs”.'}
                    </Text>
                    <View style={s.people}>
                        {(staff || []).map((p) => {
                            const on = employeeId === p._id;
                            return (
                                <TouchableOpacity key={p._id} onPress={() => setEmployeeId(p._id)} accessibilityState={{ selected: on }}
                                    style={[s.person, { borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primary : c.surfaceLow }]}>
                                    <Text style={{ color: on ? '#1a1a1a' : c.textPrimary, fontSize: 13, fontWeight: '700' }}>{p.name}</Text>
                                    <Text style={{ color: on ? '#1a1a1a' : c.textMuted, fontSize: 11.5 }}>{p.role}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity onPress={() => setAdding(false)} style={[s.btn, { borderWidth: 1, borderColor: c.border }]}><Text style={{ color: c.textPrimary, fontWeight: '700' }}>Cancel</Text></TouchableOpacity>
                        <TouchableOpacity disabled={!ready} onPress={assign} style={[s.btn, { backgroundColor: c.primary, opacity: ready ? 1 : 0.5 }]}><Text style={{ color: '#1a1a1a', fontWeight: '800' }}>Assign job</Text></TouchableOpacity>
                    </View>
                </View>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    card: { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 12, gap: 10 },
    title: { fontSize: 15, fontWeight: '800' },
    job: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 10 },
    task: { fontSize: 14, fontWeight: '700' },
    add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingVertical: 11 },
    addText: { fontSize: 13.5, fontWeight: '700' },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
    people: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    person: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
    btn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12 },
});
