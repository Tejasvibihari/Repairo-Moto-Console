// src/components/admin/invoice/VehiclePickerField.js
//
// A form field that looks like the other invoice inputs but opens a searchable list
// (used for the vehicle Brand and Model, whose options come from the database).

import React, { useMemo, useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, Modal, FlatList,
    StyleSheet, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function VehiclePickerField({
    label, value, placeholder, options, onSelect, disabled = false, loading = false, theme, half = false,
}) {
    const C = theme.colors;
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
    }, [options, query]);

    const close = () => { setOpen(false); setQuery(''); };
    const pick = (opt) => { onSelect(opt); close(); };

    return (
        <View style={[s.wrap, half && s.half]}>
            <Text style={[s.label, { color: C.textMuted }]}>{label}</Text>
            <TouchableOpacity
                onPress={() => setOpen(true)}
                disabled={disabled}
                activeOpacity={0.8}
                style={[s.input, { backgroundColor: C.surfaceLow, borderColor: C.border, opacity: disabled ? 0.5 : 1 }]}
            >
                <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: value ? C.textPrimary : C.textMuted + '80' }} numberOfLines={1}>
                    {value || placeholder || label}
                </Text>
                <Ionicons name="chevron-down" size={16} color={C.textMuted} />
            </TouchableOpacity>

            <Modal transparent visible={open} animationType="slide" onRequestClose={close} statusBarTranslucent>
                <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={close} />
                    <View style={[s.sheet, { backgroundColor: C.background }]}>
                        <View style={s.header}>
                            <Text style={{ fontSize: 17, fontWeight: '900', color: C.textPrimary }}>Select {label.toLowerCase()}</Text>
                            <TouchableOpacity onPress={close} hitSlop={10}>
                                <Ionicons name="close" size={22} color={C.textMuted} />
                            </TouchableOpacity>
                        </View>
                        <View style={[s.searchWrap, { backgroundColor: C.surface, borderColor: C.border }]}>
                            <Ionicons name="search-outline" size={16} color={C.textMuted} />
                            <TextInput
                                value={query}
                                onChangeText={setQuery}
                                placeholder={`Search ${label.toLowerCase()}…`}
                                placeholderTextColor={C.textMuted}
                                style={{ flex: 1, fontSize: 14, padding: 0, color: C.textPrimary }}
                                autoCorrect={false}
                            />
                            {query.length > 0 && (
                                <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
                                    <Ionicons name="close-circle" size={17} color={C.textMuted} />
                                </TouchableOpacity>
                            )}
                        </View>
                        <FlatList
                            data={shown}
                            keyExtractor={(o) => o.id}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                            ListHeaderComponent={value ? (
                                <TouchableOpacity onPress={() => pick(null)} style={[s.row, { borderBottomColor: C.border }]}>
                                    <Ionicons name="close-circle-outline" size={18} color="#EF4444" />
                                    <Text style={{ color: '#EF4444', fontWeight: '700', fontSize: 14 }}>Clear {label.toLowerCase()}</Text>
                                </TouchableOpacity>
                            ) : null}
                            ListEmptyComponent={
                                <Text style={{ color: C.textMuted, textAlign: 'center', paddingVertical: 28 }}>
                                    {loading ? 'Loading…' : options.length ? 'No match.' : `No ${label.toLowerCase()} available.`}
                                </Text>
                            }
                            renderItem={({ item }) => {
                                const on = item.label === value;
                                return (
                                    <TouchableOpacity
                                        onPress={() => pick(item)}
                                        activeOpacity={0.8}
                                        style={[s.row, { borderBottomColor: C.border, backgroundColor: on ? C.primary + '22' : 'transparent' }]}
                                    >
                                        <Text style={{ flex: 1, color: C.textPrimary, fontSize: 14, fontWeight: on ? '800' : '600' }}>{item.label}</Text>
                                        {on && <Ionicons name="checkmark" size={18} color={C.primary} />}
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    wrap: { flex: 1, marginBottom: 10 },
    half: { flex: 0.48 },
    label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 },
    input: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12 },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
    sheet: { height: '70%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingBottom: 16 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16 },
    searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth },
});
