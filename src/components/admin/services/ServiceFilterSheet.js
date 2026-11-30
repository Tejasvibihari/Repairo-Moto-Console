// src/components/admin/services/ServiceFilterSheet.js
//
// Bottom sheet for the Services list: sort order, brand, model and price range.
// Nothing is applied until "Apply" is pressed.

import React, { useEffect, useState } from 'react';
import {
    View, Text, Modal, TouchableOpacity, TouchableWithoutFeedback, TextInput,
    ScrollView, StyleSheet, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_FILTERS, SORT_OPTIONS } from '../../../utils/serviceUtils';

function Chip({ label, on, onPress, C }) {
    return (
        <TouchableOpacity
            onPress={onPress}
            activeOpacity={0.8}
            style={[s.chip, { borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surface }]}
        >
            <Text style={{ fontSize: 12.5, fontWeight: on ? '800' : '600', color: on ? '#1a1a1a' : C.textPrimary }}>{label}</Text>
        </TouchableOpacity>
    );
}

export default function ServiceFilterSheet({ visible, filters, brands, theme, onApply, onClose }) {
    const C = theme.colors;
    const [draft, setDraft] = useState(filters);

    // Start from the applied filters every time the sheet opens.
    useEffect(() => { if (visible) setDraft(filters); }, [visible, filters]);

    const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
    const digits = (v) => v.replace(/[^0-9]/g, '');
    const models = brands.find((b) => b._id === draft.brandId)?.models || [];

    const priceError =
        draft.minPrice !== '' && draft.maxPrice !== '' && Number(draft.minPrice) > Number(draft.maxPrice)
            ? 'Minimum price is higher than maximum price.' : null;

    return (
        <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <TouchableWithoutFeedback onPress={onClose}>
                    <View style={s.overlay} />
                </TouchableWithoutFeedback>

                <View style={[s.sheet, { backgroundColor: C.background }]}>
                    <View style={[s.handle, { backgroundColor: C.border }]} />
                    <View style={s.header}>
                        <Text style={{ fontSize: 18, fontWeight: '900', color: C.textPrimary }}>Sort & filter</Text>
                        <TouchableOpacity onPress={onClose} hitSlop={10}>
                            <Ionicons name="close" size={22} color={C.textMuted} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingBottom: 12, gap: 6 }}>
                        <Text style={[s.label, { color: C.textMuted }]}>SORT BY</Text>
                        <View style={s.wrap}>
                            {SORT_OPTIONS.map((o) => (
                                <Chip key={o.value} label={o.label} C={C} on={draft.sortBy === o.value} onPress={() => set({ sortBy: o.value })} />
                            ))}
                        </View>

                        <Text style={[s.label, { color: C.textMuted }]}>BRAND</Text>
                        <View style={s.wrap}>
                            <Chip label="All brands" C={C} on={!draft.brandId} onPress={() => set({ brandId: '', modelId: '' })} />
                            {brands.map((b) => (
                                <Chip key={b._id} label={b.brandName} C={C} on={draft.brandId === b._id}
                                    onPress={() => set({ brandId: b._id, modelId: '' })} />
                            ))}
                        </View>

                        {!!draft.brandId && models.length > 0 && (
                            <>
                                <Text style={[s.label, { color: C.textMuted }]}>MODEL</Text>
                                <View style={s.wrap}>
                                    <Chip label="All models" C={C} on={!draft.modelId} onPress={() => set({ modelId: '' })} />
                                    {models.map((m) => (
                                        <Chip key={m._id} label={m.name} C={C} on={draft.modelId === m._id} onPress={() => set({ modelId: m._id })} />
                                    ))}
                                </View>
                            </>
                        )}

                        <Text style={[s.label, { color: C.textMuted }]}>PRICE RANGE (₹)</Text>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            {[['minPrice', 'Min'], ['maxPrice', 'Max']].map(([key, ph]) => (
                                <TextInput
                                    key={key}
                                    value={draft[key]}
                                    onChangeText={(v) => set({ [key]: digits(v) })}
                                    placeholder={ph}
                                    placeholderTextColor={C.textMuted}
                                    keyboardType="number-pad"
                                    style={[s.input, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surface }]}
                                />
                            ))}
                        </View>
                        {!!priceError && <Text style={{ color: '#EF4444', fontSize: 12 }}>{priceError}</Text>}
                    </ScrollView>

                    <View style={s.footer}>
                        <TouchableOpacity onPress={() => setDraft({ ...DEFAULT_FILTERS })} activeOpacity={0.8}
                            style={[s.btn, { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface }]}>
                            <Text style={{ fontWeight: '800', color: C.textPrimary }}>Reset</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => { if (!priceError) onApply(draft); }}
                            disabled={!!priceError}
                            activeOpacity={0.85}
                            style={[s.btn, { flex: 2, backgroundColor: C.primary, opacity: priceError ? 0.5 : 1 }]}>
                            <Text style={{ fontWeight: '800', color: '#1a1a1a' }}>Apply</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingBottom: 20, maxHeight: '85%' },
    handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: 8 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
    label: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginTop: 10, marginBottom: 2 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
    input: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
    footer: { flexDirection: 'row', gap: 10, paddingTop: 12 },
    btn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingVertical: 14 },
});
