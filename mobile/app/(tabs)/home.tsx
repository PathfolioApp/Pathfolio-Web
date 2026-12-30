import React from 'react';
import { router } from 'expo-router';
import { asList, asRecord, text, type Data } from '../../src/api';
import { useRead } from '../../src/data';
import { useSession } from '../../src/session';
import { Action, Body, Card, Loading, Notice, Page, Subheading } from '../../src/ui';

export default function Home() {
  const { account, allowed } = useSession();
  const announcements = useRead<Data>(allowed('announcement.view') ? '/api/announcements' : null);
  const stats = useRead<Data>(allowed('opportunity.view') ? '/api/opportunities/stats' : null);
  const items = asList(announcements.data?.items);
  const campus = asRecord(stats.data?.stats);
  return <Page title={`Welcome, ${account?.personal?.fullName?.split(' ')[0] || 'student'}`}
    refresh={() => { if (allowed('announcement.view')) void announcements.refetch(); if (allowed('opportunity.view')) void stats.refetch(); }}
    refreshing={announcements.isRefetching || stats.isRefetching}>
    {allowed('announcement.view') && <Card><Subheading>Campus announcements</Subheading>
      {announcements.isLoading && <Loading />}<Notice error={announcements.error} />
      {items.slice(0, 3).map(item => <Body key={text(item.id)}>{text(item.title)}</Body>)}
      {!items.length && !announcements.isLoading && !announcements.error && <Body muted>No new campus announcements.</Body>}
      <Action label="Open announcements" variant="secondary" onPress={() => router.push('/feature/announcements')} />
    </Card>}
    {allowed('opportunity.view') && <Card><Subheading>Placement activity</Subheading>
      <Notice error={stats.error} />
      {Object.entries(campus).filter(([, value]) => typeof value === 'number').slice(0, 4)
        .map(([key, value]) => <Body key={key}>{key.replace(/([a-z])([A-Z])/g, '$1 $2')} · {text(value)}</Body>)}
      <Action label="Browse opportunities" onPress={() => router.push('/placements')} />
    </Card>}
    {allowed('profile.view') && <Action label="My profile" variant="secondary" onPress={() => router.push('/profile')} />}
  </Page>;
}
