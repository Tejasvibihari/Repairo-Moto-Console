// Revenue blocks of the admin dashboard. The numbers come from /api/admin/dashboard, where
// bookings and manual invoices are added up in one place (server: services/revenueService.js).
import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';

export const BOOKS = [
    { id: 'orders', label: 'Bookings', color: '#d1951c' },
    { id: 'manual', label: 'Manual invoices', color: '#4a8fd6' },
];
const rupees = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`;

const SplitBar = ({ row, width = '100%', height = 8, empty }) => (
    <View style={{ flexDirection: 'row', gap: 2, height, width }}>
        {BOOKS.some((b) => row[b.id] > 0)
            ? BOOKS.filter((b) => row[b.id] > 0).map((b) => <View key={b.id} style={{ flexGrow: row[b.id], flexBasis: 0, borderRadius: 3, backgroundColor: b.color }} />)
            : <View style={{ flex: 1, borderRadius: 3, backgroundColor: empty }} />}
    </View>
);

export const BooksLegend = ({ theme }) => (
    <View style={styles.legend}>
        {BOOKS.map((b) => (
            <View key={b.id} style={styles.legendItem}>
                <View style={[styles.key, { backgroundColor: b.color }]} />
                <Text style={{ color: theme.colors.textMuted, fontSize: 12 }}>{b.label}</Text>
            </View>
        ))}
    </View>
);

/** Total money received, and how much of it came from bookings and from manual invoices. */
export const MoneyCard = ({ revenue, theme, footer }) => {
    const C = theme.colors;
    const bills = revenue.bills || {};
    const due = (bills.orders?.due || 0) + (bills.manual?.due || 0);
    return (
        <View style={[styles.card, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Text style={{ color: C.textMuted, fontSize: 13 }}>Money received</Text>
            <Text style={[styles.total, { color: C.textPrimary }]}>{rupees(revenue.total)}</Text>
            {footer}
            <View style={{ marginTop: 12 }}><SplitBar row={revenue} height={10} empty={C.surfaceHigh} /></View>
            <View style={styles.split}>
                {BOOKS.map((b) => (
                    <View key={b.id} style={{ flex: 1 }}>
                        <View style={styles.legendItem}>
                            <View style={[styles.key, { backgroundColor: b.color }]} />
                            <Text style={{ color: C.textMuted, fontSize: 12 }}>{b.label}</Text>
                        </View>
                        <Text style={[styles.part, { color: C.textPrimary }]}>{rupees(revenue[b.id])}</Text>
                        <Text style={{ color: C.textMuted, fontSize: 11 }}>{revenue[`${b.id}Count`] || 0} paid</Text>
                    </View>
                ))}
            </View>
            <Text style={[styles.due, { color: C.textMuted, borderTopColor: C.border }]}>
                Still to collect <Text style={{ color: C.textPrimary, fontWeight: '700' }}>{rupees(due)}</Text>
            </Text>
        </View>
    );
};

const SPLITS = [['service', 'Service'], ['mechanic', 'Mechanic'], ['city', 'City'], ['method', 'Payment'], ['place', 'Made in']];

/** The same money split by service, mechanic, city, payment method or where it was made. */
export const MoneySplit = ({ breakdown, theme }) => {
    const C = theme.colors;
    const [by, setBy] = useState('service');
    const rows = (breakdown[by] || []).map((r) => ({ ...r, sum: r.orders + r.manual })).filter((r) => r.sum > 0).slice(0, 8);
    const top = Math.max(...rows.map((r) => r.sum), 1);
    return (
        <View style={{ gap: 14 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {SPLITS.map(([id, label]) => (
                    <TouchableOpacity
                        key={id} onPress={() => setBy(id)} activeOpacity={0.8}
                        accessibilityRole="button" accessibilityState={{ selected: by === id }}
                        style={[styles.chip, { backgroundColor: by === id ? C.primary : C.surfaceLow }]}
                    >
                        <Text style={{ color: by === id ? '#1a1a1a' : C.textPrimary, fontSize: 13, fontWeight: '600' }}>{label}</Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>
            <BooksLegend theme={theme} />
            {rows.length === 0 && <Text style={{ color: C.textMuted, fontSize: 13 }}>Nothing in this period</Text>}
            {rows.map((r) => (
                <View key={r.name} style={{ gap: 6 }}>
                    <View style={styles.rowTop}>
                        <Text style={{ color: C.textPrimary, fontSize: 13, flex: 1 }} numberOfLines={1}>{r.name}</Text>
                        <Text style={{ color: C.textPrimary, fontSize: 13, fontWeight: '700' }}>{rupees(r.sum)}</Text>
                    </View>
                    <SplitBar row={r} width={`${Math.max(2, (r.sum / top) * 100)}%`} empty={C.surfaceHigh} />
                </View>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    card: { borderRadius: 20, borderWidth: 1, padding: 16 },
    total: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5, marginTop: 4 },
    split: { flexDirection: 'row', gap: 12, marginTop: 12 },
    part: { fontSize: 17, fontWeight: '700', marginTop: 4 },
    due: { fontSize: 13, marginTop: 12, paddingTop: 12, borderTopWidth: 1 },
    legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    key: { width: 10, height: 10, borderRadius: 3 },
    chip: { paddingHorizontal: 14, height: 36, borderRadius: 10, justifyContent: 'center' },
    rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
});
