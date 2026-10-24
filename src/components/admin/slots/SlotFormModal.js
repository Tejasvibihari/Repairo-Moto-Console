// Add / edit one booking slot.
//   <SlotFormModal visible slot={null | slotToEdit} onClose onSave={async (payload) => {...}} />
// `onSave` should throw on failure; the message is shown inside the sheet.
import React, { useEffect, useState } from 'react';
import {
    View, Text, TextInput, Switch, Modal, TouchableOpacity, TouchableWithoutFeedback,
    ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TimePickerPanel from './TimePickerPanel';
import { getSlotApiError } from '../../../services/bookingSlotService';
import { fmt12, parseMaxBookings, validateSlotForm, MAX_BOOKINGS_LIMIT } from '../../../utils/bookingSlotUtils';

const LABEL_PRESETS = ['Morning', 'Afternoon', 'Evening', 'Lunch break'];

export default function SlotFormModal({ visible, slot, onClose, onSave, theme, isDark }) {
    const C = theme.colors;
    const editing = !!slot;

    const [startTime, setStartTime] = useState('');
    const [endTime, setEndTime] = useState('');
    const [label, setLabel] = useState('');
    const [maxBookings, setMaxBookings] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [picker, setPicker] = useState(null);       // 'start' | 'end' | null
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    // Reset the form every time the sheet opens
    useEffect(() => {
        if (!visible) return;
        setStartTime(slot?.startTime || '');
        setEndTime(slot?.endTime || '');
        setLabel(slot?.label || '');
        setMaxBookings(slot?.maxBookings == null ? '' : String(slot.maxBookings));
        setIsActive(slot ? slot.isActive !== false : true);
        setPicker(null);
        setSaving(false);
        setError(null);
    }, [visible, slot]);

    const submit = async () => {
        const problem = validateSlotForm({ startTime, endTime, maxBookings });
        if (problem) { setError(problem); return; }
        setSaving(true);
        setError(null);
        try {
            await onSave({
                startTime,
                endTime: endTime || '',
                label: label.trim(),
                maxBookings: parseMaxBookings(maxBookings),   // null = unlimited
                isActive,
            });
        } catch (e) {
            setError(getSlotApiError(e, 'Could not save the time slot.'));
            setSaving(false);
        }
    };

    const onPick = (value) => {
        if (picker === 'start') setStartTime(value);
        else if (picker === 'end') setEndTime(value);
        setPicker(null);
        setError(null);
    };

    const timeBtn = (kind, value, placeholder) => (
        <TouchableOpacity
            onPress={() => setPicker(kind)}
            activeOpacity={0.8}
            style={[s.timeBtn, { borderColor: C.border, backgroundColor: C.surfaceLow }]}
        >
            <Ionicons name="time-outline" size={16} color={C.primary} />
            <Text style={{ fontSize: 17, fontWeight: '800', color: value ? C.textPrimary : C.textMuted }}>
                {value ? fmt12(value) : placeholder}
            </Text>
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
                                <Text style={[s.title, { color: C.textPrimary }]}>{editing ? 'Edit time slot' : 'Add time slot'}</Text>
                                <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                                    Customers pick from these when booking a service.
                                </Text>
                            </View>
                            <TouchableOpacity onPress={onClose} disabled={saving} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Ionicons name="close" size={22} color={C.textMuted} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={{ maxHeight: 440 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                            <Text style={[s.label, { color: C.textMuted }]}>START TIME *</Text>
                            {timeBtn('start', startTime, 'Select time')}

                            <View style={s.rowBetween}>
                                <Text style={[s.label, { color: C.textMuted }]}>END TIME (OPTIONAL)</Text>
                                {!!endTime && (
                                    <TouchableOpacity onPress={() => setEndTime('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                        <Text style={{ color: C.primary, fontSize: 12, fontWeight: '700' }}>Clear</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                            {timeBtn('end', endTime, 'No end time')}
                            <Text style={[s.help, { color: C.textMuted }]}>
                                {endTime && startTime
                                    ? `Customers see ${fmt12(startTime)} – ${fmt12(endTime)}.`
                                    : 'Without an end time customers see only the start time.'}
                            </Text>

                            <Text style={[s.label, { color: C.textMuted }]}>LABEL (OPTIONAL)</Text>
                            <TextInput
                                value={label}
                                onChangeText={setLabel}
                                maxLength={40}
                                placeholder="e.g. Morning"
                                placeholderTextColor={C.textMuted}
                                style={[s.input, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surfaceLow }]}
                            />
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }} keyboardShouldPersistTaps="handled">
                                {LABEL_PRESETS.map((p) => (
                                    <TouchableOpacity
                                        key={p}
                                        onPress={() => setLabel(p)}
                                        activeOpacity={0.8}
                                        style={[s.chip, {
                                            borderColor: label === p ? C.primary : C.border,
                                            backgroundColor: label === p ? C.primary : C.surfaceLow,
                                        }]}
                                    >
                                        <Text style={{ fontSize: 12, fontWeight: label === p ? '800' : '600', color: label === p ? '#1a1a1a' : C.textPrimary }}>{p}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <Text style={[s.label, { color: C.textMuted }]}>MAX BOOKINGS PER DAY (OPTIONAL)</Text>
                            <TextInput
                                value={maxBookings}
                                onChangeText={(v) => setMaxBookings(v.replace(/[^0-9]/g, ''))}
                                keyboardType="number-pad"
                                maxLength={4}
                                placeholder="Unlimited"
                                placeholderTextColor={C.textMuted}
                                style={[s.input, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surfaceLow }]}
                            />
                            <Text style={[s.help, { color: C.textMuted }]}>
                                When this many customers have booked the slot on a date it shows "Fully booked". Leave empty for no limit (max {MAX_BOOKINGS_LIMIT}).
                            </Text>

                            <View style={[s.switchRow, { borderColor: C.border, backgroundColor: C.surfaceLow }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: C.textPrimary, fontWeight: '800', fontSize: 14 }}>Active</Text>
                                    <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                                        Turn off to hide the slot from customers without deleting it.
                                    </Text>
                                </View>
                                <Switch value={isActive} onValueChange={setIsActive} trackColor={{ false: C.border, true: C.primary }} thumbColor="#fff" />
                            </View>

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
                                style={[s.saveBtn, { backgroundColor: C.primary, opacity: saving ? 0.6 : 1 }]}
                                onPress={submit}
                                disabled={saving}
                                activeOpacity={0.85}
                            >
                                {saving
                                    ? <ActivityIndicator size="small" color="#1a1a1a" />
                                    : <Text style={{ fontSize: 14, fontWeight: '900', color: '#1a1a1a' }}>{editing ? 'Save changes' : 'Add slot'}</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>

                {!!picker && (
                    <TimePickerPanel
                        theme={theme}
                        title={picker === 'start' ? 'Start time' : 'End time'}
                        value={picker === 'start' ? startTime : endTime}
                        fallback={picker === 'end' && startTime ? startTime : '09:00'}
                        onConfirm={onPick}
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
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
    title: { fontSize: 18, fontWeight: '800' },
    rowBetween: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
    label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 16, marginBottom: 6 },
    help: { fontSize: 11.5, lineHeight: 16, marginTop: 6 },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14 },
    timeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13 },
    chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12, marginTop: 18 },
    error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 14 },
    actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    cancelBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
    saveBtn: { flex: 1.6, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14 },
});
