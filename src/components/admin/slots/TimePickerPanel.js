// Hour / minute / AM-PM picker rendered as an overlay *inside* the sheet that opened it.
// (A second <Modal> opened from inside a <Modal> is unreliable on iOS, so this is a plain View.)
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { TIME_RE } from '../../../utils/bookingSlotUtils';

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export default function TimePickerPanel({ value, fallback = '09:00', title, onConfirm, onClose, theme }) {
    const [h12, setH12] = useState(9);
    const [min, setMin] = useState(0);
    const [pm, setPm] = useState(false);

    useEffect(() => {
        const base = TIME_RE.test(value || '') ? value : fallback;
        const [h, m] = base.split(':').map(Number);
        setH12(h % 12 === 0 ? 12 : h % 12);
        setMin(m - (m % 5));
        setPm(h >= 12);
    }, [value, fallback]);

    const confirm = () => {
        const h24 = (h12 % 12) + (pm ? 12 : 0);
        onConfirm(`${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
    };

    const Pill = ({ label, active, onPress, wide }) => (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.8}
            style={[
                s.pill,
                wide && { flex: 1 },
                {
                    backgroundColor: active ? theme.colors.primary : theme.colors.surfaceLow,
                    borderColor: active ? theme.colors.primary : theme.colors.border,
                },
            ]}
        >
            <Text style={{ fontWeight: active ? '800' : '600', color: active ? '#1a1a1a' : theme.colors.textPrimary }}>{label}</Text>
        </TouchableOpacity>
    );

    return (
        <View style={s.overlay}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
            <View style={[s.box, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text style={[s.title, { color: theme.colors.textPrimary }]}>{title}</Text>
                <Text style={[s.big, { color: theme.colors.primary }]}>
                    {h12}:{String(min).padStart(2, '0')} {pm ? 'PM' : 'AM'}
                </Text>

                <Text style={[s.label, { color: theme.colors.textMuted }]}>HOUR</Text>
                <View style={s.grid}>
                    {HOURS.map((h) => <Pill key={h} label={String(h)} active={h12 === h} onPress={() => setH12(h)} />)}
                </View>

                <Text style={[s.label, { color: theme.colors.textMuted }]}>MINUTE</Text>
                <View style={s.grid}>
                    {MINUTES.map((m) => <Pill key={m} label={String(m).padStart(2, '0')} active={min === m} onPress={() => setMin(m)} />)}
                </View>

                <View style={[s.grid, { marginTop: 12 }]}>
                    <Pill wide label="AM" active={!pm} onPress={() => setPm(false)} />
                    <Pill wide label="PM" active={pm} onPress={() => setPm(true)} />
                </View>

                <View style={s.actions}>
                    <TouchableOpacity onPress={onClose} style={s.cancel}>
                        <Text style={{ color: theme.colors.textPrimary, fontWeight: '600' }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={confirm} style={[s.ok, { backgroundColor: theme.colors.primary }]}>
                        <Text style={{ color: '#1a1a1a', fontWeight: '800' }}>Set time</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 20 },
    box: { width: '100%', maxWidth: 380, borderRadius: 22, borderWidth: 1, padding: 20 },
    title: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
    big: { fontSize: 34, fontWeight: '900', textAlign: 'center', marginVertical: 8, letterSpacing: -0.5 },
    label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 8, marginBottom: 6 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pill: { minWidth: 48, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
    actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
    cancel: { flex: 1, paddingVertical: 13, alignItems: 'center' },
    ok: { flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 14 },
});
