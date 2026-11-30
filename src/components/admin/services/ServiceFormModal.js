// Add / edit a service.
//   <ServiceFormModal visible service={null | serviceToEdit} brands initialTargets onClose onSave={async (payload) => {...}} />
//
// Services belong to a bike brand + model.
//   • Adding:  tick any number of brands and, under each, any number of models. The service
//              (same name, price, description, time, priority) is created once for each model.
//              payload.targets = [{ brand, models: [modelId, ...] }]
//   • Editing: one entry only, so a single brand and model are chosen.
//              payload.brand / payload.model
// `brands` = [{ _id, brandName, models: [{ _id, name }] }]. `initialTargets` = { [brandId]: [modelId] } to pre-tick.
// `onSave` should throw on failure; the message is shown inside the sheet.
import React, { useEffect, useState } from 'react';
import {
    View, Text, TextInput, Modal, TouchableOpacity, TouchableWithoutFeedback,
    ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import RichText from '../../common/RichText';
import { hasHtml } from '../../../utils/richText';
import { getServiceApiError } from '../../../services/serviceCatalogService';
import { formatDuration, validateServiceForm, validateBikeSelection, countTargets, MAX_NAME, MAX_DESCRIPTION } from '../../../utils/serviceUtils';

const TIME_PRESETS = [30, 60, 90, 120, 180];

export default function ServiceFormModal({ visible, service, brands = [], initialTargets, onClose, onSave, theme, isDark }) {
    const C = theme.colors;
    const editing = !!service;

    const [targets, setTargets] = useState({});   // create: { [brandId]: [modelId, ...] }
    const [brand, setBrand] = useState('');        // edit: single brand / model
    const [model, setModel] = useState('');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [price, setPrice] = useState('');
    const [minutes, setMinutes] = useState('');
    const [priority, setPriority] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    // Reset the form every time the sheet opens
    useEffect(() => {
        if (!visible) return;
        setTargets(service ? {} : { ...(initialTargets || {}) });
        setBrand(service?.brand ? String(service.brand) : '');
        setModel(service?.model ? String(service.model) : '');
        setName(service?.name || '');
        setDescription(service?.description || '');
        setPrice(service?.price == null ? '' : String(service.price));
        setMinutes(service?.estimatedMinutes == null ? '' : String(service.estimatedMinutes));
        setPriority(service?.priority == null ? '' : String(service.priority));
        setSaving(false);
        setError(null);
    }, [visible, service]);

    const modelsOf = (brandId) => brands.find((b) => b._id === brandId)?.models || [];
    const toggleBrand = (brandId) => setTargets((cur) => {
        const next = { ...cur };
        if (next[brandId]) delete next[brandId];
        else next[brandId] = modelsOf(brandId).map((m) => m._id); // ticking a brand selects all its models
        return next;
    });
    const toggleModel = (brandId, modelId) => setTargets((cur) => {
        const picked = cur[brandId] || [];
        return { ...cur, [brandId]: picked.includes(modelId) ? picked.filter((id) => id !== modelId) : [...picked, modelId] };
    });
    const setAllModels = (brandId, all) => setTargets((cur) => ({ ...cur, [brandId]: all ? modelsOf(brandId).map((m) => m._id) : [] }));
    const combos = countTargets(targets);

    const submit = async () => {
        const bikeProblem = validateBikeSelection({ editing, brand, model, targets }, brands);
        if (bikeProblem) { setError(bikeProblem); return; }
        const problem = validateServiceForm({ name, price, estimatedMinutes: minutes, priority });
        if (problem) { setError(problem); return; }
        setSaving(true);
        setError(null);
        try {
            const payload = {
                name: name.trim(),
                description: description.trim(),
                price: Number(price),
                estimatedMinutes: Math.round(Number(minutes)),
            };
            if (String(priority).trim() !== '') payload.priority = Number(priority);
            if (editing) {
                payload.brand = brand;
                payload.model = model;
            } else {
                payload.targets = Object.entries(targets).map(([b, models]) => ({ brand: b, models }));
            }
            await onSave(payload);
        } catch (e) {
            setError(getServiceApiError(e, 'Could not save the service.'));
            setSaving(false);
        }
    };

    const inputStyle = [s.input, { color: C.textPrimary, borderColor: C.border, backgroundColor: C.surfaceLow }];
    const minutesNum = Number(minutes);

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
                                <Text style={[s.title, { color: C.textPrimary }]}>{editing ? 'Edit service' : 'Add service'}</Text>
                                <Text style={{ color: C.textMuted, fontSize: 12, marginTop: 2 }}>
                                    {editing ? 'Changes apply to this brand and model only.' : 'Pick the brands and models this service is for.'}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={onClose} disabled={saving} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                <Ionicons name="close" size={22} color={C.textMuted} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={{ maxHeight: 500 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                            {editing ? (
                                <>
                                    <Text style={[s.label, { color: C.textMuted, marginTop: 8 }]}>BRAND *</Text>
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
                                        {brands.map((b) => {
                                            const on = brand === b._id;
                                            return (
                                                <TouchableOpacity key={b._id} onPress={() => { setBrand(b._id); setModel(''); }} activeOpacity={0.8}
                                                    style={[s.chip, { borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surfaceLow }]}>
                                                    <Text style={{ fontSize: 12.5, fontWeight: on ? '800' : '600', color: on ? '#1a1a1a' : C.textPrimary }}>{b.brandName}</Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                    <Text style={[s.label, { color: C.textMuted }]}>MODEL *</Text>
                                    {!brand ? (
                                        <Text style={[s.help, { color: C.textMuted, marginTop: 0 }]}>Select a brand first.</Text>
                                    ) : (
                                        <View style={s.wrap}>
                                            {modelsOf(brand).map((m) => {
                                                const on = model === m._id;
                                                return (
                                                    <TouchableOpacity key={m._id} onPress={() => setModel(m._id)} activeOpacity={0.8}
                                                        style={[s.chip, { borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surfaceLow }]}>
                                                        <Text style={{ fontSize: 12.5, fontWeight: on ? '800' : '600', color: on ? '#1a1a1a' : C.textPrimary }}>{m.name}</Text>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    )}
                                </>
                            ) : (
                                <>
                                    <View style={[s.rowBetween, { marginTop: 8 }]}>
                                        <Text style={[s.labelPlain, { color: C.textMuted }]}>BRANDS &amp; MODELS *</Text>
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: combos ? C.primary : C.textMuted }}>{combos} selected</Text>
                                    </View>
                                    <Text style={[s.help, { color: C.textMuted, marginTop: 2 }]}>
                                        Tick every brand and model this service (at this price) applies to. It is created once for each.
                                    </Text>
                                    <View style={[s.pickBox, { borderColor: C.border, backgroundColor: C.surfaceLow }]}>
                                        <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                                            {brands.length === 0 && (
                                                <Text style={{ color: C.textMuted, fontSize: 13, padding: 14 }}>No brands yet. Add brands and models first.</Text>
                                            )}
                                            {brands.map((b, i) => {
                                                const on = !!targets[b._id];
                                                const picked = targets[b._id] || [];
                                                return (
                                                    <View key={b._id} style={{ borderBottomWidth: i === brands.length - 1 ? 0 : StyleSheet.hairlineWidth, borderBottomColor: C.border }}>
                                                        <TouchableOpacity onPress={() => toggleBrand(b._id)} activeOpacity={0.8} style={[s.brandRow, { backgroundColor: on ? `${C.primary}1A` : 'transparent' }]}>
                                                            <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? C.primary : C.textMuted} />
                                                            <Text style={{ flex: 1, color: C.textPrimary, fontWeight: '800', fontSize: 14 }}>{b.brandName}</Text>
                                                            <Text style={{ color: C.textMuted, fontSize: 11.5 }}>{on ? `${picked.length}/${b.models.length}` : b.models.length} models</Text>
                                                        </TouchableOpacity>
                                                        {on && (
                                                            <View style={s.modelsWrap}>
                                                                {b.models.length === 0 ? (
                                                                    <Text style={{ color: '#EF4444', fontSize: 12 }}>This brand has no models yet.</Text>
                                                                ) : (
                                                                    <>
                                                                        <View style={{ flexDirection: 'row', gap: 16, marginBottom: 8 }}>
                                                                            <TouchableOpacity onPress={() => setAllModels(b._id, true)}><Text style={{ color: C.primary, fontSize: 12, fontWeight: '800' }}>Select all</Text></TouchableOpacity>
                                                                            <TouchableOpacity onPress={() => setAllModels(b._id, false)}><Text style={{ color: C.textMuted, fontSize: 12, fontWeight: '700' }}>Clear</Text></TouchableOpacity>
                                                                        </View>
                                                                        <View style={s.wrap}>
                                                                            {b.models.map((m) => {
                                                                                const mOn = picked.includes(m._id);
                                                                                return (
                                                                                    <TouchableOpacity key={m._id} onPress={() => toggleModel(b._id, m._id)} activeOpacity={0.8}
                                                                                        style={[s.chip, { borderColor: mOn ? C.primary : C.border, backgroundColor: mOn ? C.primary : C.surface }]}>
                                                                                        <Text style={{ fontSize: 12.5, fontWeight: mOn ? '800' : '600', color: mOn ? '#1a1a1a' : C.textPrimary }}>{m.name}</Text>
                                                                                    </TouchableOpacity>
                                                                                );
                                                                            })}
                                                                        </View>
                                                                    </>
                                                                )}
                                                            </View>
                                                        )}
                                                    </View>
                                                );
                                            })}
                                        </ScrollView>
                                    </View>
                                </>
                            )}

                            <Text style={[s.label, { color: C.textMuted }]}>SERVICE NAME *</Text>
                            <TextInput
                                value={name}
                                onChangeText={setName}
                                maxLength={MAX_NAME}
                                placeholder="e.g. General service"
                                placeholderTextColor={C.textMuted}
                                style={inputStyle}
                            />

                            <Text style={[s.label, { color: C.textMuted }]}>DESCRIPTION (OPTIONAL)</Text>
                            <TextInput
                                value={description}
                                onChangeText={setDescription}
                                maxLength={MAX_DESCRIPTION}
                                multiline
                                numberOfLines={3}
                                textAlignVertical="top"
                                placeholder="What is included in this service?"
                                placeholderTextColor={C.textMuted}
                                style={[inputStyle, { minHeight: 80 }]}
                            />
                            {hasHtml(description) && (
                                <View style={[s.preview, { borderColor: C.border, backgroundColor: C.surface }]}>
                                    <Text style={{ color: C.textMuted, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, marginBottom: 4 }}>PREVIEW</Text>
                                    <RichText html={description} style={{ color: C.textPrimary, fontSize: 13, lineHeight: 19 }} />
                                </View>
                            )}

                            <View style={s.twoCol}>
                                <View style={{ flex: 1 }}>
                                    <Text style={[s.label, { color: C.textMuted }]}>PRICE (₹) *</Text>
                                    <TextInput
                                        value={price}
                                        onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))}
                                        keyboardType="decimal-pad"
                                        placeholder="0"
                                        placeholderTextColor={C.textMuted}
                                        style={inputStyle}
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[s.label, { color: C.textMuted }]}>PRIORITY</Text>
                                    <TextInput
                                        value={priority}
                                        onChangeText={(v) => setPriority(v.replace(/[^0-9]/g, ''))}
                                        keyboardType="number-pad"
                                        maxLength={5}
                                        placeholder="0"
                                        placeholderTextColor={C.textMuted}
                                        style={inputStyle}
                                    />
                                </View>
                            </View>
                            <Text style={[s.help, { color: C.textMuted }]}>Priority is the display order: a lower number is shown first.</Text>

                            <Text style={[s.label, { color: C.textMuted }]}>APPROX. TIME TO COMPLETE (MINUTES) *</Text>
                            <TextInput
                                value={minutes}
                                onChangeText={(v) => setMinutes(v.replace(/[^0-9]/g, ''))}
                                keyboardType="number-pad"
                                maxLength={5}
                                placeholder="e.g. 90"
                                placeholderTextColor={C.textMuted}
                                style={inputStyle}
                            />
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }} keyboardShouldPersistTaps="handled">
                                {TIME_PRESETS.map((p) => {
                                    const on = minutesNum === p;
                                    return (
                                        <TouchableOpacity
                                            key={p}
                                            onPress={() => setMinutes(String(p))}
                                            activeOpacity={0.8}
                                            style={[s.chip, { borderColor: on ? C.primary : C.border, backgroundColor: on ? C.primary : C.surfaceLow }]}
                                        >
                                            <Text style={{ fontSize: 12, fontWeight: on ? '800' : '600', color: on ? '#1a1a1a' : C.textPrimary }}>{formatDuration(p)}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                            {minutesNum >= 1 && (
                                <Text style={[s.help, { color: C.textMuted }]}>Shown as {formatDuration(minutesNum)}.</Text>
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
                                style={[s.saveBtn, { backgroundColor: C.primary, opacity: saving ? 0.6 : 1 }]}
                                onPress={submit}
                                disabled={saving}
                                activeOpacity={0.85}
                            >
                                {saving
                                    ? <ActivityIndicator size="small" color="#1a1a1a" />
                                    : <Text style={{ fontSize: 14, fontWeight: '900', color: '#1a1a1a' }}>{editing ? 'Save changes' : combos > 1 ? `Add to ${combos} models` : 'Add service'}</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}

const s = StyleSheet.create({
    preview: { borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 8 },
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    sheet: {
        borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0,
        paddingHorizontal: 18, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 30 : 18,
    },
    handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 6 },
    title: { fontSize: 18, fontWeight: '800' },
    twoCol: { flexDirection: 'row', gap: 10 },
    label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 16, marginBottom: 6 },
    labelPlain: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pickBox: { borderWidth: 1, borderRadius: 14, marginTop: 8, overflow: 'hidden' },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 12 },
    modelsWrap: { paddingHorizontal: 12, paddingBottom: 12, paddingLeft: 44 },
    help: { fontSize: 11.5, lineHeight: 16, marginTop: 6 },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 14 },
    chip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
    error: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 14 },
    actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    cancelBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1 },
    saveBtn: { flex: 1.6, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14 },
});
