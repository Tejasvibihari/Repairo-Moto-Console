// "Quick setup": builds back-to-back slots for a whole working day in one go,
// e.g. 9:00 AM – 6:00 PM every 60 min  →  9 slots.  Handy for switching "8 to 3" to "9 to 6".
//   onGenerate({ startTime, endTime, intervalMinutes, maxBookings, replaceExisting }) → throws on failure
import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, TextInput, Switch, Modal, TouchableOpacity, TouchableWithoutFeedback,
    ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TimePickerPanel from './TimePickerPanel';
import { getSlotApiError } from '../../../services/bookingSlotService';
import { fmt12, parseMaxBookings, previewGenerated, MAX_BOOKINGS_LIMIT } from '../../../utils/bookingSlotUtils';

const INTERVALS = [30, 45, 60, 90, 120];

export default function GenerateSlotsModal({ visible, existingCount = 0, onClose, onGenerate, theme, isDark }) {
    const C = theme.colors;

    const [startTime, setStartTime] = useState('09:00');
    const [endTime, setEndTime] = useState('18:00');
    const [interval, setIntervalMin] = useState(60);
    const [maxBookings, setMaxBookings] = useState('');
    const [replace, setReplace] = useState(false);
    const [confirmReplace, setConfirmReplace] = useState(false);
    const [picker, setPicker] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!visible) return;
        setStartTime('09:00'); setEndTime('18:00'); setIntervalMin(60);
        setMaxBookings(''); setReplace(false); setConfirmReplace(false);
        setPicker(null); setSaving(false); setError(null);
    }, [visible]);

    const preview = useMemo(() => previewGenerated({ startTime, endTime, interval }), [startTime, endTime, interval]);
    const maxParsed = parseMaxBookings(maxBookings);
    const maxInvalid = Number.isNaN(maxParsed);
    const canSubmit = preview.valid && !maxInvalid && !saving;

    const change = (fn) => (...a) => { fn(...a); setError(null); setConfirmReplace(false); };

    const submit = async () => {
        if (!canSubmit) return;
        // Replacing deletes every current slot — ask once more, inline (a popup can't sit above a Modal).
        if (replace && existingCount > 0 && !confirmReplace) { setConfirmReplace(true); return; }
        setSaving(true);
        setError(null);
        try {
            await onGenerate({
                startTime, endTime, intervalMinutes: interval,
                maxBookings: maxParsed, replaceExisting: replace,
            });
        } catch (e) {
            setError(getSlotApiError(e, 'Could not generate time slots.'));
            setSaving(false);
        }
    };

    const timeBtn = (kind, value, label) => (
        <TouchableOpacity
            onPress={() => setPicker(kind)}
            activeOpacity={0.8}
            style={[s.timeBtn, { borderColor: C.border, backgroundColor: C.surfaceLow }]}
        >
            <Text style={[s.label, { color: C.textMuted, marginTop: 0, marginBottom: 2 }]}>{label}</Text>
            <Text style={{ fontSize: 19, fontWeight: '800', color: C.textPrimary }}>{fmt12(value)}</Text>
        </TouchableOpacity>
    );

    return (
        <Modal transparent visible={visible} animationType="slide" statusBarTranslucent onRequestClose={saving ? undefined : onClose}>
            <View style={{ flex: 1 }}>
                <TouchableWithoutFeedback onPress={saving ? undefined : onClose}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0.45)' }]} />
                </TouchableWithoutFeedback>

                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetWrap} pointerEvents="box-none">
                    <View style={[s.sheet, { backgroundColor: C.surface, borderColor: C.border }]}>
                        <View style={[s.handle, { backgroundColor: C.border }]} />

                        <View style={s.headerRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={[s.title, { color: C.textPrimary }]}>Generate slots</Text>
                                <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                                    Create a whole day of back-to-back slots at once.
                                </Text>
                            </View>
                            <TouchableOpacity onPress={onClose} disabled={saving} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Ionicons name="close" size={22} color={C.textMuted} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={{ maxHeight: 460 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                                {timeBtn('start', startTime, 'FIRST SLOT STARTS')}
                                {timeBtn('end', endTime, 'LAST SLOT ENDS')}
                            </View>

                            <Text style={[s.label, { color: C.textMuted }]}>EACH SLOT LASTS</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
                                {INTERVALS.map((m) => {
                                    const active = interval === m;
                                    return (
                                        <TouchableOpacity
                                            key={m}
                                            onPress={change(() => setIntervalMin(m))}
                                            activeOpacity={0.8}
                                            style={[s.chip, { borderColor: active ? C.primary : C.border, backgroundColor: active ? C.primary : C.surfaceLow }]}
                                        >
                                            <Text style={{ fontSize: 12.5, fontWeight: active ? '800' : '600', color: active ? '#1a1a1a' : C.textPrimary }}>
                                                {m % 60 === 0 ? `${m / 60} hr` : `${m} min`}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>

                            <Text style={[s.label, { color: C.textMuted }]}>MAX BOOKINGS PER SLOT / DAY (OPTIONAL)</Text>
                            <TextInput
                                value={maxBookings}
                                onChangeText={change((v) => setMaxBookings(v.replace(/[^0-9]/g, '')))}
                                keyboardType="number-pad"
                                maxLength={4}
                                placeholder="Unlimited"
                                placeholderTextColor={C.textMuted}
                                style={[s.input, { color: C.textPrimary, borderColor: maxInvalid ? '#EF4444' : C.border, backgroundColor: C.surfaceLow }]}
                            />
                            {maxInvalid && (
                                <Text style={{ color: '#EF4444', fontSize: 12, marginTop: 6 }}>Enter a whole number from 1 to {MAX_BOOKINGS_LIMIT}.</Text>
                            )}

                            {/* Live preview */}
                            <View style={[s.preview, {
                                borderColor: preview.valid ? C.primary : '#EF4444',
                                backgroundColor: preview.valid ? `${C.primary}14` : 'rgba(239,68,68,0.08)',
                            }]}>
                                <Ionicons name={preview.valid ? 'sparkles-outline' : 'alert-circle-outline'} size={18} color={preview.valid ? C.primary : '#EF4444'} />
                                <View style={{ flex: 1 }}>
                                    {preview.valid ? (
                                        <>
                                            <Text style={{ color: C.textPrimary, fontWeight: '800', fontSize: 14 }}>
                                                {preview.count} slot{preview.count === 1 ? '' : 's'} will be created
                                            </Text>
                                            <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                                                {fmt12(preview.first.startTime)} – {fmt12(preview.first.endTime)}
                                                {preview.count > 1 ? `  …  ${fmt12(preview.last.startTime)} – ${fmt12(preview.last.endTime)}` : ''}
                                            </Text>
                                        </>
                                    ) : (
                                        <Text style={{ color: C.textPrimary, fontSize: 13 }}>{preview.error}</Text>
                                    )}
                                </View>
                            </View>

                            <View style={[s.switchRow, { borderColor: replace ? '#EF4444' : C.border, backgroundColor: C.surfaceLow }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: C.textPrimary, fontWeight: '800', fontSize: 14 }}>Replace existing slots</Text>
                                    <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                                        {existingCount > 0
                                            ? `Deletes your ${existingCount} current slot${existingCount === 1 ? '' : 's'} first. Off = keep them and only add missing start times.`
                                            : 'You have no slots yet, so nothing will be replaced.'}
                                    </Text>
                                </View>
                                <Switch
                                    value={replace}
                                    onValueChange={change(setReplace)}
                                    disabled={existingCount === 0}
                                    trackColor={{ false: C.border, true: '#EF4444' }}
                                    thumbColor="#fff"
                                />
                            </View>

                            {confirmReplace && (
                                <View style={[s.error, { borderColor: '#EF4444', backgroundColor: 'rgba(239,68,68,0.1)' }]}>
                                    <Ionicons name="warning-outline" size={17} color="#EF4444" />
                                    <Text style={{ flex: 1, color: C.textPrimary, fontSize: 13 }}>
                                        This permanently deletes your {existingCount} current slot{existingCount === 1 ? '' : 's'} and creates the new ones.
                                        Existing bookings are not affected. Tap "Yes, replace" to continue.
                                    </Text>
                                </View>
                            )}

                            {!!error && (
                                <View style={[s.error, { borderColor: '#EF4444', backgroundColor: 'rgba(239,68,68,0.1)' }]}>
                                    <Ionicons name="alert-circle-outline" size={17} color="#EF4444" />
                                    <Text style={{ flex: 1, color: C.textPrimary, fontSize: 13 }}>{error}</Text>
                                </View>
                            )}
                        </ScrollView>

                        <View style={s.actions}>
                            <TouchableOpacity style={[s.cancelBtn, { borderColor: C.border }]} onPress={onClose} disabled={saving} activeOpacity={0.8}>
                                <Text style={{ color: C.textPrimary, fontWeight: '700' }}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[s.saveBtn, { backgroundColor: confirmReplace ? '#EF4444' : C.primary, opacity: canSubmit ? 1 : 0.45 }]}
                                onPress={submit}
                                disabled={!canSubmit}
                                activeOpacity={0.85}
                            >
                                {saving
                                    ? <ActivityIndicator size="small" color={confirmReplace ? '#fff' : '#1a1a1a'} />
                                    : <Text style={{ fontSize: 14, fontWeight: '900', color: confirmReplace ? '#fff' : '#1a1a1a' }}>
                                        {confirmReplace ? 'Yes, replace' : `Generate${preview.valid ? ` ${preview.count}` : ''}`}
                                    </Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>

                {!!picker && (
                    <TimePickerPanel
                        theme={theme}
                        title={picker === 'start' ? 'First slot starts' : 'Last slot ends'}
                        value={picker === 'start' ? startTime : endTime}
                        fallback={picker === 'start' ? '09:00' : '18:00'}
                        onConfirm={(v) => { picker === 'start' ? setStartTime(v) : setEndTime(v); setPicker(null); setError(null); setConfirmReplace(false); }}
                        onClose={() => setPicker(null)}
                    />
                )}
            </View>
        </Modal>
    );
}

const s = StyleSheet.create({
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    sheet: {
        borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0,
        paddingHorizontal: 18, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 18,
    },
    handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    title: { fontSize: 18, fontWeight: '800' },
    label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 16, marginBottom: 6 },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14 },
    timeBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
    chip: { paddingHorizontal: 15, paddingVertical: 9, borderRadius: 20, borderWidth: 1 },
    preview: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 16 },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 14 },
    error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 14 },
    actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    cancelBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
    saveBtn: { flex: 1.6, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14 },
});
