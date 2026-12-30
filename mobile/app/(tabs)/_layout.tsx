import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { BriefcaseBusiness, FileText, House, Menu, UserRound } from 'lucide-react-native';
import { useSession } from '../../src/session';
import { color, font } from '../../src/theme';

export default function StudentTabs() {
  const { account, restoring, allowed } = useSession();
  if (restoring) return null;
  if (!account) return <Redirect href="/" />;
  if (account.mustChangePassword) return <Redirect href="/account/change" />;
  if (account.onboarding?.completed === false) return <Redirect href="/account/complete" />;
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: color.forest,
    tabBarInactiveTintColor: color.muted, tabBarLabelStyle: { fontFamily: font.bold },
    tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border } }}>
    <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: ({ color: tint }) => <House size={22} color={tint} /> }} />
    <Tabs.Screen name="placements" options={{ title: 'Placements', href: allowed('opportunity.view') ? undefined : null,
      tabBarIcon: ({ color: tint }) => <BriefcaseBusiness size={22} color={tint} /> }} />
    <Tabs.Screen name="resumes" options={{ title: 'Resumes', href: allowed('resume.view') ? undefined : null,
      tabBarIcon: ({ color: tint }) => <FileText size={22} color={tint} /> }} />
    <Tabs.Screen name="profile" options={{ title: 'Profile', href: allowed('profile.view') ? undefined : null,
      tabBarIcon: ({ color: tint }) => <UserRound size={22} color={tint} /> }} />
    <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color: tint }) => <Menu size={22} color={tint} /> }} />
  </Tabs>;
}
