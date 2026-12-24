// Home navigator for every staff member. Tabs and screens depend on what their role may do, so a new role
// created by the admin works here without an app update.
import React from 'react';
import { useSelector } from 'react-redux';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { can } from '../../utils/access';
import { selectUser } from '../../store/slices/authSlice';
import CustomTabBar from '../../components/common/CustomTabBar';
import AdminDashboardScreen from '../../screens/admin/dashboard/AdminDashboardScreen';
import AdminOrderScreen from '../../screens/admin/order/AdminOrderScreen';
import AdminOrderDetail from '../../screens/admin/order/AdminOrderDetail';
import AdminGenerateInvoice from '../../screens/admin/order/AdminGenerateInvoice';
import AdminBrandCatalog from '../../screens/admin/brand/AdminBrandCatalog';
import AdminAddModelScreen from '../../screens/admin/brand/AdminAddModelsScreen';
import AdminBrandsScreen from '../../screens/admin/brand/AdminBrandsScreen';
import ManualInvoiceDetail from '../../screens/admin/invoice/ManualInvoiceDetail';
import CreateInvoiceScreen from '../../screens/admin/invoice/CreateInoviceScreen';
import EmployeeDashboard from '../../screens/employee/dashboard/EmployeeDashboard';
import EmployeeOrdersScreen from '../../screens/employee/booking/EmployeeOrdersScreen';
import EmployeeOrderDetail from '../../screens/employee/booking/EmployeeOrderDetailScreen';
import EmployeeTermsScreen from '../../screens/employee/terms/EmployeeTermsScreen';
import TelecallerDashboardScreen from '../../screens/telecaller/dashboard/TelecallerDashboardScreen';
import LeadsScreen from '../../screens/telecaller/leads/LeadsScreen';
import LeadDetailScreen from '../../screens/telecaller/leads/LeadDetailScreen';
import LeadFormScreen from '../../screens/telecaller/leads/LeadFormScreen';
import StaffHomeScreen from '../../screens/staff/StaffHomeScreen';
import MyJobsScreen from '../../screens/staff/MyJobsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICON = {
    Dashboard: 'home-outline', Jobs: 'briefcase-outline', Orders: 'receipt-outline',
    Leads: 'people-outline', Brands: 'bicycle',
};

// The first dashboard the role has access to; everyone else gets the general staff home.
const dashboardFor = (user) => {
    if (can(user, 'dashboard.view')) return AdminDashboardScreen;
    if (can(user, 'orders.assigned')) return EmployeeDashboard;
    if (can(user, 'leads.own') && !can(user, 'jobs.work')) return TelecallerDashboardScreen;
    return StaffHomeScreen;
};

function StaffTabs() {
    const user = useSelector(selectUser);
    const seesAllOrders = can(user, 'orders.view');
    return (
        <Tab.Navigator
            tabBar={(props) => <CustomTabBar {...props} />}
            screenOptions={({ route }) => ({
                headerShown: false,
                tabBarIcon: ({ color, size }) => <Ionicons name={TAB_ICON[route.name]} size={size} color={color} />,
            })}
        >
            <Tab.Screen name="Dashboard" component={dashboardFor(user)} />
            {can(user, 'jobs.work') && <Tab.Screen name="Jobs" component={MyJobsScreen} options={{ tabBarLabel: 'My Jobs' }} />}
            {(seesAllOrders || can(user, 'orders.assigned')) && (
                <Tab.Screen name="Orders" component={seesAllOrders ? AdminOrderScreen : EmployeeOrdersScreen} />
            )}
            {can(user, 'leads.own') && !can(user, 'leads.all') && <Tab.Screen name="Leads" component={LeadsScreen} />}
            {can(user, 'brands.manage') && <Tab.Screen name="Brands" component={AdminBrandCatalog} />}
        </Tab.Navigator>
    );
}

export default function StaffNavigator() {
    const user = useSelector(selectUser);
    const allow = (...permissions) => permissions.some((p) => can(user, p));
    return (
        <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="StaffTabs">
            <Stack.Screen name="StaffTabs" component={StaffTabs} />
            <Stack.Screen name="EmployeeTerms" component={EmployeeTermsScreen} />
            {allow('orders.assigned') && <Stack.Screen name="EmployeeOrderDetail" component={EmployeeOrderDetail} />}
            {allow('orders.view') && <Stack.Screen name="AdminOrderDetail" component={AdminOrderDetail} />}
            {allow('orders.manage', 'invoices.manage') && <Stack.Screen name="AdminGenerateInvoice" component={AdminGenerateInvoice} />}
            {allow('orders.view', 'invoices.manage', 'leads.own', 'leads.all') && <Stack.Screen name="ManualInvoiceDetail" component={ManualInvoiceDetail} />}
            {allow('invoices.manage') && <Stack.Screen name="AdminEditManualInvoice" component={CreateInvoiceScreen} />}
            {allow('leads.own', 'leads.all') && <Stack.Screen name="LeadDetail" component={LeadDetailScreen} />}
            {allow('leads.own', 'leads.all') && <Stack.Screen name="LeadForm" component={LeadFormScreen} />}
            {allow('brands.manage') && <Stack.Screen name="AdminBrandCatalog" component={AdminBrandCatalog} />}
            {allow('brands.manage') && <Stack.Screen name="AdminAddModelScreen" component={AdminAddModelScreen} />}
            {allow('brands.manage') && <Stack.Screen name="AdminBrandsScreen" component={AdminBrandsScreen} />}
        </Stack.Navigator>
    );
}
