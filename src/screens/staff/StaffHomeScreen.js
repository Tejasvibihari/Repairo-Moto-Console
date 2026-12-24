// Home for every role without a dashboard of its own (washer, helper, accountant…): attendance, jobs and
// shortcuts to whatever the admin has allowed for the role.
import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LightTheme, DarkTheme } from '../../styles/Theme';
import TabScreenWrapper from '../../components/common/TabScreenWrapper';
import AttendanceCard from '../../components/employee/AttendanceCard';
import { AttendanceSummary } from '../../components/employee/dashboard/DashboardWidgets';
import { employeeDashboardService } from '../../services/employeeDashboardService';
import { jobService } from '../../services/jobService';
import { can, roleNameOf } from '../../utils/access';
import { menuFor, openMenuItem } from '../../navigation/menu';

export default function StaffHomeScreen() {
    const navigation = useNavigation();
    const user = useSelector((st) => st.auth.user);
    const mode = useSelector((st) => st.theme?.mode || 'light');
    const theme = mode === 'dark' ? DarkTheme : LightTheme;
    const c = theme.colors;
    const hasJobs = can(user, 'jobs.work');
    const [attendance, setAttendance] = useState(null);
    const [jobs, setJobs] = useState(null);
    const [error, setError] = useState('');
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        const [overview, mine] = await Promise.allSettled([employeeDashboardService.overview(), hasJobs ? jobService.mine('open') : null]);
        if (overview.status === 'fulfilled') setAttendance(overview.value?.data?.attendance || null);
        if (mine.status === 'fulfilled') setJobs(mine.value);
        setError(overview.status === 'rejected' || mine.status === 'rejected' ? 'Some information could not be loaded. Pull down to try again.' : '');
        setRefreshing(false);
    }, [hasJobs]);
    useFocusEffect(useCallback(() => { load(); }, [load]));

    const shortcuts = menuFor(user).filter((i) => i.name !== 'Dashboard');
    const jobsItem = shortcuts.find((i) => i.name === 'Jobs');

    return (
        <TabScreenWrapper greeting={roleNameOf(user)} showMenuIcon>
            <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={c.primary} colors={[c.primary]} />}>
                <AttendanceCard theme={theme} onStateChange={load} style={{ marginBottom: 0 }} />
                {!!error && <Text style={{ color: c.error, fontSize: 13 }}>{error}</Text>}
                {hasJobs && (
                    <TouchableOpacity activeOpacity={0.85} accessibilityRole="button" onPress={() => openMenuItem(navigation, jobsItem, user)} style={[s.jobs, { backgroundColor: c.secondary }]}>
                        <Text style={[s.jobsCount, { color: c.primary }]}>{jobs ? jobs.length : '…'}</Text>
                        <View style={{ flex: 1 }}>
                            <Text style={s.jobsTitle}>{jobs?.length === 1 ? 'job to do' : 'jobs to do'}</Text>
                            {!!jobs?.length && <Text style={s.jobsSub} numberOfLines={1}>Next: {jobs[0].task}, {jobs[0].order.preferredTime}</Text>}
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={c.primary} />
                    </TouchableOpacity>
                )}
                {!!attendance && (
                    <View><Text style={[s.title, { color: c.textPrimary }]}>Attendance</Text><AttendanceSummary attendance={attendance} theme={theme} /></View>
                )}
                <View>
                    <Text style={[s.title, { color: c.textPrimary }]}>Your work</Text>
                    <View style={s.grid}>
                        {shortcuts.map((item) => (
                            <TouchableOpacity key={item.name} activeOpacity={0.8} accessibilityRole="button" onPress={() => openMenuItem(navigation, item, user)}
                                style={[s.tile, { backgroundColor: c.surface, borderColor: c.border }]}>
                                <Ionicons name={item.icon} size={22} color={c.primary} />
                                <Text style={[s.tileText, { color: c.textPrimary }]}>{item.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </ScrollView>
        </TabScreenWrapper>
    );
}

const s = StyleSheet.create({
    content: { padding: 16, paddingBottom: 120, gap: 18 },
    jobs: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 20, padding: 18 },
    jobsCount: { fontSize: 38, fontWeight: '900' },
    jobsTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
    jobsSub: { fontSize: 13, color: '#D6D0C4', marginTop: 2 },
    title: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    tile: { flexBasis: '47%', flexGrow: 1, borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
    tileText: { fontSize: 14, fontWeight: '700' },
});
