// src/components/common/EstimatedCostCard.js
// Estimate the customer saw while booking (order.estimatedCost, saved by the server from the
// admin-managed brand + model service prices). It is NOT the bill — the final amount is
// generated after the repair and may be higher or lower. Renders nothing when the order has none
// (older orders, or only a custom "Other" service was requested).
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const money = (val) => {
    const n = Number(val ?? 0);
    return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

const duration = (minutes) => {
    const m = Math.round(Number(minutes) || 0);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    return m % 60 ? `${h} hr ${m % 60} min` : `${h} hr`;
};

export default function EstimatedCostCard({ order, theme }) {
    const est = order?.estimatedCost;
    if (!est || !(est.total > 0)) return null;
    const items = est.items || [];
    const c = theme.colors;

    return (
        <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border, shadowColor: c.primary }]}>
            <Text style={[s.label, { color: c.textMuted }]}>Estimated Cost</Text>

            {items.map((item, i) => (
                <View key={`${item.name}-${i}`} style={s.row}>
                    <View style={{ flex: 1 }}>
                        <Text style={[s.name, { color: c.textPrimary }]} numberOfLines={2}>{item.name}</Text>
                        {item.estimatedMinutes > 0 && (
                            <Text style={[s.sub, { color: c.textMuted }]}>≈ {duration(item.estimatedMinutes)}</Text>
                        )}
                    </View>
                    <Text style={[s.price, { color: c.textSecondary }]}>{money(item.price)}</Text>
                </View>
            ))}

            <View style={[s.divider, { backgroundColor: c.border }]} />

            <View style={s.row}>
                <View style={{ flex: 1 }}>
                    <Text style={[s.totalLabel, { color: c.textPrimary }]}>ESTIMATED TOTAL</Text>
                    {est.estimatedMinutes > 0 && (
                        <Text style={[s.sub, { color: c.textMuted }]}>Approx. {duration(est.estimatedMinutes)}</Text>
                    )}
                </View>
                <Text style={[s.totalValue, { color: c.primary }]}>{money(est.total)}</Text>
            </View>

            <View style={[s.note, { backgroundColor: c.surfaceLow, borderColor: c.border }]}>
                <Ionicons name="information-circle-outline" size={14} color={c.textMuted} />
                <Text style={[s.noteText, { color: c.textMuted }]}>
                    Shown to the customer at booking. Not the final bill — the actual cost can go up or down with the repair and parts used.
                </Text>
            </View>
        </View>
    );
}

const s = StyleSheet.create({
    card: {
        borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 12,
        shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 14, elevation: 3,
    },
    label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    name: { fontSize: 13, fontWeight: '600' },
    sub: { fontSize: 11, marginTop: 1 },
    price: { fontSize: 13, fontWeight: '600' },
    divider: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
    totalLabel: { fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
    totalValue: { fontSize: 20, fontWeight: '900', letterSpacing: 0.3 },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, borderWidth: 1, padding: 10, marginTop: 8 },
    noteText: { fontSize: 11, lineHeight: 16, flex: 1 },
});
