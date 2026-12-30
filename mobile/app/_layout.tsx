import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider, focusManager, onlineManager } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { AppState, Linking, Platform } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { SessionProvider } from '../src/session';
import { ApiError, androidDownload, minimumBuild } from '../src/api';
import { Action, Body, Page } from '../src/ui';
import { color, font } from '../src/theme';

onlineManager.setEventListener(setOnline => NetInfo.addEventListener(state => setOnline(state.isConnected !== false)));

Notifications.setNotificationHandler({ handleNotification: async () => ({
  shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false
}) });

const client = new QueryClient({ defaultOptions: { queries: {
  staleTime: 30_000, retry: (count, error) => count < 1 && (!(error instanceof ApiError) || error.status >= 500 || error.status === 0)
} } });

export default function Root() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_600SemiBold, Newsreader_500Medium });
  const [needsUpdate, setNeedsUpdate] = useState(false);
  useEffect(() => {
    function check() {
      void minimumBuild().then(value => setNeedsUpdate(value.minimumBuild > Number(Constants.expoConfig?.extra?.buildNumber || 1))).catch(() => {});
    }
    check();
    const subscription = AppState.addEventListener('change', state => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') check();
    });
    const incoming = Notifications.addNotificationReceivedListener(() => {
      void client.invalidateQueries({ predicate: query => query.queryKey[1] === '/api/notifications' });
    });
    return () => { subscription.remove(); incoming.remove(); };
  }, []);
  return <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: color.page }} edges={['top', 'left', 'right']}>
    <StatusBar style="dark" />
    {needsUpdate ? <Page title="Update Pathfolio"><Body>Install the current version to continue.</Body>
      {Platform.OS === 'android' && <Action label="Get the Android update" onPress={() => { void Linking.openURL(androidDownload); }} />}
    </Page> : (loaded || fontError) && <QueryClientProvider client={client}><SessionProvider>
      <Stack screenOptions={{ headerStyle: { backgroundColor: color.page }, headerTintColor: color.forest,
        headerTitleStyle: { fontFamily: font.bold }, contentStyle: { backgroundColor: color.page } }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="account/[mode]" options={{ title: 'Pathfolio account' }} />
        <Stack.Screen name="feature/[name]" options={{ title: 'Pathfolio' }} />
        <Stack.Screen name="p/[token]" options={{ title: 'Shared profile' }} />
      </Stack>
    </SessionProvider></QueryClientProvider>}
  </SafeAreaView></SafeAreaProvider>;
}
