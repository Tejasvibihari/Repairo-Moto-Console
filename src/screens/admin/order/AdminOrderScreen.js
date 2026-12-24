// src/screens/admin/order/AdminOrderScreen.js
import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    SectionList,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    KeyboardAvoidingView,
    ScrollView,
    Platform,
    RefreshControl
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import TabScreenWrapper from '../../../components/common/TabScreenWrapper';
import AdminOrderCard from '../../../components/admin/order/AdminOrderCard';
import AdminOrderFilterSheet, { activeFilterCount } from '../../../components/admin/order/AdminOrderFilterSheet';
import useOrder from '../../../hooks/useOrder';
import { getDateLabel, getDayKey } from '../../../utils/dateLabel';
import { LightTheme, DarkTheme } from '../../../styles/Theme';

// ─── Status filter pills ──────────────────────────────────────────────────────
const STATUS_PILLS = [
    { key: '', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'mechanic assigned', label: 'Mechanic Assigned' },
    { key: 'mechanic start', label: 'On the way' },
    { key: 'mechanic arrived', label: 'Mechanic Arrived' },
    { key: 'in progress', label: 'In Progress' },
    { key: 'work completed', label: 'Work Completed' },
    { key: 'invoice generated', label: 'Invoice Generated' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
];

// ─── Search bar + filter trigger ──────────────────────────────────────────────
const SearchBar = ({ query, onQueryChange, onFilterPress, filterCount, theme }) => {
    const [focused, setFocused] = useState(false);
    return (
        <View style={sbStyles.row}>
            <View
                style={[
                    sbStyles.box,
                    {
                        backgroundColor: theme.colors.surfaceLow,
                        borderColor: focused ? theme.colors.primary : theme.colors.border,
                        flex: 1,
                    },
                ]}
            >
                <Ionicons
                    name="search-outline"
                    size={16}
                    color={focused ? theme.colors.primary : theme.colors.textMuted}
                />
                <TextInput
                    value={query}
                    onChangeText={onQueryChange}
                    placeholder="Search orders, customers…"
                    placeholderTextColor={theme.colors.textMuted}
                    style={[sbStyles.input, { color: theme.colors.textPrimary }]}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    returnKeyType="search"
                    clearButtonMode="while-editing"
                />
                {query.length > 0 && (
                    <TouchableOpacity
                        onPress={() => onQueryChange('')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Ionicons name="close-circle" size={16} color={theme.colors.textMuted} />
                    </TouchableOpacity>
                )}
            </View>

            <TouchableOpacity
                onPress={onFilterPress}
                activeOpacity={0.78}
                style={[
                    sbStyles.filterBtn,
                    {
                        backgroundColor: filterCount > 0 ? theme.colors.primary : theme.colors.surfaceLow,
                        borderColor: filterCount > 0 ? theme.colors.primary : theme.colors.border,
                    },
                ]}
            >
                <Ionicons
                    name="options-outline"
                    size={18}
                    color={filterCount > 0 ? '#1a1a1a' : theme.colors.textSecondary}
                />
                {filterCount > 0 && (
                    <View style={sbStyles.badge}>
                        <Text style={sbStyles.badgeText}>{filterCount}</Text>
                    </View>
                )}
            </TouchableOpacity>
        </View>
    );
};
const sbStyles = StyleSheet.create({
    row: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 12 },
    box: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: Platform.OS === 'ios' ? 11 : 9,
    },
    input: { flex: 1, fontSize: 14, padding: 0, margin: 0 },
    filterBtn: {
        width: 46, height: 46,
        borderRadius: 14, borderWidth: 1,
        alignItems: 'center', justifyContent: 'center',
    },
    badge: {
        position: 'absolute', top: -5, right: -5,
        minWidth: 16, height: 16, borderRadius: 8,
        backgroundColor: '#1a1a1a',
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
    },
    badgeText: { fontSize: 9, fontWeight: '800', color: '#e2a731' },
});

// ─── Status pills ─────────────────────────────────────────────────────────────
const StatusPills = ({ active, onSelect, theme }) => (
    <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
    >
        {STATUS_PILLS.map((p) => {
            const isActive = active === p.key;
            return (
                <TouchableOpacity
                    key={p.key}
                    onPress={() => onSelect(p.key)}
                    activeOpacity={0.75}
                    style={[
                        pillStyles.pill,
                        {
                            backgroundColor: isActive ? theme.colors.primary : theme.colors.surfaceLow,
                            borderColor: isActive ? theme.colors.primary : theme.colors.border,
                        },
                    ]}
                >
                    <Text
                        style={[
                            pillStyles.label,
                            {
                                color: isActive ? '#1a1a1a' : theme.colors.textSecondary,
                                fontWeight: isActive ? '700' : '500',
                            },
                        ]}
                    >
                        {p.label}
                    </Text>
                </TouchableOpacity>
            );
        })}
    </ScrollView>
);
const pillStyles = StyleSheet.create({
    pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
    label: { fontSize: 12.5, letterSpacing: 0.2 },
});

// ─── Summary strip ────────────────────────────────────────────────────────────
const SummaryStrip = ({ pagination, statusCounts, theme }) => {
    const items = [
        { label: 'Total', value: pagination.totalItems, color: theme.colors.primary },
        { label: 'Pending', value: statusCounts.pending ?? '–', color: theme.colors.textMuted },
        { label: 'Assigned', value: statusCounts.mechanic_assigned ?? '–', color: '#e2a731' },
        { label: 'Done', value: statusCounts.completed ?? '–', color: '#2ECC9A' },
    ];
    return (
        <View style={[sumStyles.strip, { backgroundColor: theme.colors.surfaceLow, borderColor: theme.colors.border }]}>
            {items.map((item, i) => (
                <React.Fragment key={item.label}>
                    <View style={sumStyles.cell}>
                        <Text style={[sumStyles.val, { color: item.color }]}>{item.value}</Text>
                        <Text style={[sumStyles.lbl, { color: theme.colors.textMuted }]}>{item.label}</Text>
                    </View>
                    {i < items.length - 1 && (
                        <View style={[sumStyles.sep, { backgroundColor: theme.colors.border }]} />
                    )}
                </React.Fragment>
            ))}
        </View>
    );
};
const sumStyles = StyleSheet.create({
    strip: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, marginBottom: 16, overflow: 'hidden' },
    cell: { flex: 1, alignItems: 'center', paddingVertical: 10, gap: 2 },
    val: { fontSize: 18, fontWeight: '800', letterSpacing: 0.2 },
    lbl: { fontSize: 10.5, fontWeight: '500', letterSpacing: 0.4 },
    sep: { width: StyleSheet.hairlineWidth, marginVertical: 8 },
});

// ─── Empty / Error ────────────────────────────────────────────────────────────
const EmptyState = ({ theme, error, onRetry }) => (
    <View style={stateStyles.wrap}>
        <Ionicons
            name={error ? 'cloud-offline-outline' : 'file-tray-outline'}
            size={48}
            color={theme.colors.textMuted}
        />
        <Text style={[stateStyles.title, { color: theme.colors.textSecondary }]}>
            {error ? 'Failed to load orders' : 'No orders found'}
        </Text>
        <Text style={[stateStyles.sub, { color: theme.colors.textMuted }]}>
            {error ?? 'Try adjusting your search or filters'}
        </Text>
        {error && (
            <TouchableOpacity
                onPress={onRetry}
                style={[stateStyles.retryBtn, { backgroundColor: theme.colors.primary }]}
                activeOpacity={0.8}
            >
                <Text style={stateStyles.retryLabel}>Retry</Text>
            </TouchableOpacity>
        )}
    </View>
);
const stateStyles = StyleSheet.create({
    wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, gap: 8 },
    title: { fontSize: 15, fontWeight: '700' },
    sub: { fontSize: 13, textAlign: 'center', paddingHorizontal: 32 },
    retryBtn: { marginTop: 12, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 12 },
    retryLabel: { fontSize: 13, fontWeight: '700', color: '#1a1a1a' },
});

// ─── WhatsApp-style date chip (sticky section header) ─────────────────────────
const DateChip = ({ label, theme }) => (
    <View style={chipStyles.wrap} pointerEvents="none">
        <View
            style={[
                chipStyles.chip,
                { backgroundColor: theme.colors.surface ?? theme.colors.surfaceLow, borderColor: theme.colors.border },
            ]}
        >
            <Text style={[chipStyles.text, { color: theme.colors.textSecondary }]}>{label}</Text>
        </View>
    </View>
);
const chipStyles = StyleSheet.create({
    wrap: { alignItems: 'center', paddingTop: 6, paddingBottom: 8 },
    chip: {
        paddingHorizontal: 14, paddingVertical: 5,
        borderRadius: 12, borderWidth: StyleSheet.hairlineWidth,
        elevation: 1,
        shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, shadowOffset: { width: 0, height: 1 },
    },
    text: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.3 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
const AdminOrderScreen = () => {
    const mode = useSelector((s) => s.theme?.mode || 'light');
    const theme = mode === 'dark' ? DarkTheme : LightTheme;
    const navigation = useNavigation();

    const [searchQuery, setSearchQuery] = useState('');
    const [statusPill, setStatusPill] = useState('');
    const [showFilter, setShowFilter] = useState(false);
    const [refreshing, setRefreshing] = useState(false);

    const {
        data,
        loading,
        error,
        pagination,
        statusCounts: allCounts,
        filters,
        setFilters,
        loadMore,
        hasMore,
        refetch,
    } = useOrder({}, 1, 10, { infinite: true });

    // Orders sorted by date (createdAt). Direction follows the "Sort by" filter
    // ('date_asc' = oldest first, otherwise newest first).
    const dateSortActive = !filters?.sortBy || filters.sortBy === 'date_desc' || filters.sortBy === 'date_asc';
    const ascending = filters?.sortBy === 'date_asc';

    const getOrderDate = (o) => o.createdAt || o.updatedAt || o.preferredDate;

    const sortedData = useMemo(() => {
        if (!dateSortActive) return data; // status / amount sort → keep backend order
        const dir = ascending ? 1 : -1;
        return [...data].sort(
            (a, b) => dir * (new Date(getOrderDate(a)) - new Date(getOrderDate(b)))
        );
    }, [data, dateSortActive, ascending]);

    // Group into sections: Today / Yesterday / weekday / 12 Oct 2026
    const sections = useMemo(() => {
        if (!dateSortActive) return [{ key: 'all', title: null, data: sortedData }];
        const out = [];
        sortedData.forEach((o) => {
            const d = getOrderDate(o);
            const key = getDayKey(d);
            const last = out[out.length - 1];
            if (last && last.key === key) {
                last.data.push(o);
            } else {
                out.push({ key, title: getDateLabel(d), data: [o] });
            }
        });
        return out;
    }, [sortedData, dateSortActive]);

    // Coming back from an order: show its new status and payment
    const refetchRef = useRef(refetch);
    refetchRef.current = refetch;
    const firstFocus = useRef(true);
    useFocusEffect(useCallback(() => {
        if (firstFocus.current) firstFocus.current = false;
        else refetchRef.current();
    }, []));

    const filterBadgeCount = activeFilterCount(filters);
    const handleRefresh = useCallback(async () => {
        setRefreshing(true);
        await refetch();
        setRefreshing(false);
    }, [refetch]);
    const handleSearchChange = useCallback((text) => {
        setSearchQuery(text);
        setFilters({ ...filters, search: text, status: statusPill });
    }, [filters, statusPill, setFilters]);

    const handleStatusPill = useCallback((key) => {
        setStatusPill(key);
        setFilters(prevFilters => ({
            ...prevFilters,
            search: searchQuery,
            status: key,
        }));
    }, [searchQuery, setFilters]);

    const handleFilterApply = useCallback((newFilters) => {
        setFilters({
            search: searchQuery,
            ...newFilters,
            status: newFilters.status ?? '',
        });
        setStatusPill(newFilters.status ?? '');
        setShowFilter(false);
    }, [searchQuery, setFilters]);

    const renderSectionHeader = useCallback(({ section }) => (
        section.title ? <DateChip label={section.title} theme={theme} /> : null
    ), [theme]);

    const renderItem = useCallback(({ item, index }) => (
        <AdminOrderCard
            order={item}
            index={index}
            onPress={() => navigation.navigate('AdminOrderDetail', { order: item })}
        />
    ), []);

    // Counted by the server over all orders
    const statusCounts = {
        pending: allCounts?.Pending ?? 0,
        mechanic_assigned: ['Mechanic Assigned', 'Mechanic Start', 'Mechanic Arrived'].reduce((n, st) => n + (allCounts?.[st] || 0), 0),
        completed: allCounts?.Completed ?? 0,
    };
    const totalOrders = Object.values(allCounts || {}).reduce((n, v) => n + v, 0);

    const ListHeader = (
        <View style={{ paddingHorizontal: 16, paddingTop: 10 }}>
            <SearchBar
                query={searchQuery}
                onQueryChange={handleSearchChange}
                onFilterPress={() => setShowFilter(true)}
                filterCount={filterBadgeCount}
                theme={theme}
            />
            <StatusPills active={statusPill} onSelect={handleStatusPill} theme={theme} />
            <View style={{ height: 14 }} />
            <SummaryStrip pagination={{ ...pagination, totalItems: totalOrders || pagination.totalItems }} statusCounts={statusCounts} theme={theme} />
        </View>
    );

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <TabScreenWrapper greeting="Orders" showMenuIcon>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    {loading && data.length === 0 ? (
                        <View style={{ flex: 1 }}>
                            {ListHeader}
                            <ActivityIndicator
                                size="large"
                                color={theme.colors.primary}
                                style={{ marginTop: 40 }}
                            />
                        </View>
                    ) : (
                        <SectionList
                            sections={sections}
                            renderSectionHeader={renderSectionHeader}
                            stickySectionHeadersEnabled
                            onEndReached={() => { if (hasMore && !error) loadMore(); }}
                            onEndReachedThreshold={0.4}
                            renderItem={renderItem}
                            keyExtractor={(item) => String(item._id ?? item.id ?? item.orderId)}
                            refreshControl={
                                <RefreshControl
                                    refreshing={refreshing}
                                    onRefresh={handleRefresh}
                                    tintColor={theme.colors.primary}
                                    colors={[theme.colors.primary]}
                                />
                            }
                            contentContainerStyle={[
                                listStyles.content,
                                sortedData.length === 0 && { flex: 1 },
                            ]}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                            ListHeaderComponent={ListHeader}
                            ListEmptyComponent={
                                !loading && <EmptyState theme={theme} error={error} onRetry={refetch} />
                            }
                            ListFooterComponent={
                                <>
                                    {loading && sortedData.length > 0 && (
                                        <ActivityIndicator
                                            size="small"
                                            color={theme.colors.primary}
                                            style={{ paddingVertical: 16 }}
                                        />
                                    )}
                                    {error && sortedData.length > 0 && (
                                        <TouchableOpacity onPress={loadMore} style={{ alignItems: 'center', paddingVertical: 14 }}>
                                            <Text style={{ color: theme.colors.primary, fontWeight: '700', fontSize: 13 }}>
                                                Couldn't load more — tap to retry
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                    {!hasMore && sortedData.length > 0 && !loading && (
                                        <Text style={{ textAlign: 'center', color: theme.colors.textMuted, fontSize: 12, paddingVertical: 14 }}>
                                            You've reached the end
                                        </Text>
                                    )}
                                    <View style={{ height: 100 }} />
                                </>
                            }
                        />
                    )}
                </KeyboardAvoidingView>

                <AdminOrderFilterSheet
                    visible={showFilter}
                    currentFilters={filters}
                    onApply={handleFilterApply}
                    onClose={() => setShowFilter(false)}
                />
            </TabScreenWrapper>
        </View>
    );
};

export default AdminOrderScreen;

const listStyles = StyleSheet.create({
    content: { paddingBottom: 24, paddingHorizontal: 0 },
});