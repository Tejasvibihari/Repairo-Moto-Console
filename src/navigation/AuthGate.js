// src/navigation/AuthGate.js
import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, AppState } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { loginSuccess } from '../store/slices/authSlice';
import { store } from '../store';
import { LightTheme, DarkTheme } from '../styles/Theme';
import { usePushNotifications } from '../hooks/usePushNotifications';

import AuthNavigator from './AuthNavigator';
import DrawerNavigator from './DrawerNavigator';

export default function AuthGate() {
    usePushNotifications();
    const { isAuthenticated } = useAuth();
    const dispatch = useDispatch();
    const [isBootstrapping, setIsBootstrapping] = useState(true);

    // ── Read theme from Redux — no hardcoded colors ──
    const themeMode = useSelector((state) => state.theme?.mode || 'light');
    const C = (themeMode === 'dark' ? DarkTheme : LightTheme).colors;

    useEffect(() => {
        const bootstrap = async () => {
            try {
                const { data } = await authService.getMe();
                dispatch(loginSuccess({ token: data.token, user: data.user }));
            } catch (_) {
                // Token expired or no session — stay logged out.
            } finally {
                setIsBootstrapping(false);
            }
        };
        bootstrap();
    }, []);

    // The admin can change a role at any time: pick it up when the app comes back to the screen.
    useEffect(() => {
        if (!isAuthenticated) return undefined;
        let last = Date.now();
        const sub = AppState.addEventListener('change', async (state) => {
            if (state !== 'active' || Date.now() - last < 60 * 1000) return;
            last = Date.now();
            try {
                const { data } = await authService.getMe();
                if (store.getState().auth.token === data.token) dispatch(loginSuccess(data));
            } catch (_) { /* offline: keep what we have */ }
        });
        return () => sub.remove();
    }, [isAuthenticated]);

    if (isBootstrapping) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.background }}>
                <ActivityIndicator size="large" color={C.primary} />
            </View>
        );
    }

    return isAuthenticated ? <DrawerNavigator /> : <AuthNavigator />;
}