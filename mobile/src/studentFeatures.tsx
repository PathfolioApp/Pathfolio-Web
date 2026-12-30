import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Share, Switch, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { asList, asRecord, identifier, text, type Data } from './api';
import { useAction, useRead } from './data';
import { Fields } from './forms';
import { useSession } from './session';
import { Action, Body, Card, confirm, DetailCard, Facts, Loading, Notice, Page, Row, Subheading } from './ui';
import { policyContent } from '../../shared/content/policies.mjs';

export function Inbox({ announcements = false }: { announcements?: boolean }) {
  const { allowed } = useSession();
  const path = announcements ? '/api/announcements' : '/api/notifications';
  const result = useRead<Data>(path);
  const action = useAction();
  const records = asList(result.data?.[announcements ? 'items' : 'notifications']);
  const canMark = announcements || allowed('notification.update');
  return <Page title={announcements ? 'Announcements' : 'Notifications'}
    refresh={() => void result.refetch()} refreshing={result.isRefetching}>
    <Notice error={result.error || action.error} />
    {result.isPending && <Loading />}
    {!result.isPending && records.length === 0 && <Body muted>No updates yet.</Body>}
    {!announcements && canMark && records.length > 0 && <Row>
      <Action label="Mark all as read" variant="secondary" onPress={() => action.mutate({ path: path + '/read-all', method: 'PATCH' })} />
      <Action label="Clear notifications" variant="secondary" onPress={() => confirm('Clear notifications', 'Remove the notifications in your inbox?',
        () => action.mutate({ path, method: 'DELETE' }))} />
    </Row>}
    {records.map(item => <Card key={text(item.id)}><Subheading>{text(item.title)}</Subheading>
      <Body muted>{text(item.publishAt || item.createdAt)}</Body>
      <Body>{text(item.message || item.body || item.content)}</Body>
      {canMark && !(item.isRead || item.readAt || item.read) && <Action label="Mark as read" variant="secondary"
        onPress={() => action.mutate({ path: `${path}/${identifier(item.id)}/read`, method: 'PATCH' })} />}
    </Card>)}
  </Page>;
}

export function Story() {
  const { allowed } = useSession();
  const path = '/api/story/me/summary';
  const summary = useRead<Data>(path);
  const profile = useRead<Data>(allowed('profile.view') ? '/api/profile' : null);
  const action = useAction<Data>();
  const record = asRecord(profile.data?.student);
  return <Page title="My story">
    <Notice error={summary.error || action.error || profile.error} />
    <Card><Subheading>Story summary</Subheading>
      {summary.isLoading ? <Loading /> : <Facts value={summary.data?.summary || summary.data?.story || summary.data} />}
      {allowed('story.generate') && <Action label={summary.data?.summary ? 'Regenerate summary' : 'Generate summary'} busy={action.isPending}
        onPress={() => confirm('Generate summary', 'Pathfolio will send selected academic and career details to its configured AI provider.',
          () => action.mutate({ path, body: { regenerate: Boolean(summary.data?.summary) } }))} />}
    </Card>
    {['achievements', 'projects', 'internships'].map(key =>
      <DetailCard key={key} title={key[0].toUpperCase() + key.slice(1)} data={{ records: record[key] }} />)}
  </Page>;
}

export function Settings() {
  const { allowed, resume, account } = useSession();
  const profile = useRead<Data>('/api/settings/privacy');
  const sessions = useRead<Data>('/api/auth/sessions');
  const action = useAction<Data>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [device, setDevice] = useState('');
  const deviceKey = 'pathfolio.push.' + account?.id;
  useEffect(() => {
    let alive = true;
    void SecureStore.getItemAsync(deviceKey).then(value => { if (alive) setDevice(value || ''); }).catch(setError);
    return () => { alive = false; };
  }, [deviceKey]);

  async function push(enable: boolean) {
    setError(null);
    setNotice('');
    try {
      if (enable) {
        const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
        if (!projectId || !Constants.expoConfig?.extra?.pushConfigured) throw new Error('Push is unavailable in this build.');
        if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', {
          // Expo re-exports this enum through its declaration files.
          // eslint-disable-next-line import/namespace
          name: 'Pathfolio notifications', importance: Notifications.AndroidImportance.DEFAULT
        });
        const permissions = await Notifications.requestPermissionsAsync();
        if (!permissions.granted) throw new Error('Allow notifications in system settings to enable push.');
        const result = await Notifications.getExpoPushTokenAsync({ projectId });
        await action.mutateAsync({ path: '/api/mobile/devices', body: { token: result.data } });
        await SecureStore.setItemAsync(deviceKey, result.data);
        setDevice(result.data);
        setNotice('Push notifications enabled for this session.');
      } else if (device) {
        await action.mutateAsync({ path: '/api/mobile/devices', method: 'DELETE', body: { token: device } });
        await SecureStore.deleteItemAsync(deviceKey);
        setDevice('');
        setNotice('Push notifications disabled.');
      }
    } catch (failure) { setError(failure); }
  }

  const privacy = asRecord(asRecord(profile.data?.student).profileSettings);
  return <Page title="Settings and security" refresh={() => { void sessions.refetch(); void profile.refetch(); }} refreshing={sessions.isRefetching || profile.isRefetching}>
    <Notice error={action.error || sessions.error || profile.error || error} />
    {notice ? <Body>{notice}</Body> : null}
    <Card><Subheading>Account security</Subheading>
      <Action label="Change password" variant="secondary" onPress={() => router.push('/account/change')} />
      {sessions.isLoading && <Loading />}
      {asList(sessions.data?.sessions).map(item => <DetailCard key={text(item.id)} title={item.current ? 'This session' : text(item.userAgent, 'Another session')} data={item}>
        <Action label="Sign out session" variant="secondary" onPress={() => action.mutate({
          path: '/api/auth/sessions/' + identifier(item.id), method: 'DELETE'
        }, { onSuccess: () => { if (item.current) void resume().then(() => router.replace('/')); } })} />
      </DetailCard>)}
      <Action label="Sign out all devices" variant="secondary" onPress={() => confirm('Sign out all devices', 'This ends every active session.',
        () => action.mutate({ path: '/api/settings/security/sessions/revoke-all' }, { onSuccess: () => { void resume().then(() => router.replace('/')); } }))} />
    </Card>
    {allowed('notification.view') && <Card><Subheading>Push notifications</Subheading>
      <Action label={device ? 'Refresh notification registration' : 'Enable notifications on this device'} variant="secondary"
        busy={action.isPending} onPress={() => void push(true)} />
      {device && <Action label="Disable notifications on this device" variant="secondary" onPress={() => void push(false)} />}
    </Card>}
    <Card><Subheading>Profile privacy</Subheading><Facts value={asRecord(privacy.fieldVisibility)} />
      <Fields fields={[{ key: 'visibility', label: 'Visibility (private or public)', initial: text(privacy.visibility, 'private'), required: true }]}
        label="Save privacy settings" busy={action.isPending}
        submit={body => action.mutate({ path: '/api/settings/privacy', method: 'PATCH', body })} />
    </Card>
    <Card><Subheading>Account deletion</Subheading><Action label="Delete account" variant="danger" onPress={() =>
      confirm('Delete account', 'Your account and student record will be permanently deleted.',
        () => action.mutate({ path: '/api/profile/account', method: 'DELETE' }, { onSuccess: () => { void resume().then(() => router.replace('/')); } }))} /></Card>
  </Page>;
}

export function PublicSharing() {
  const path = '/api/public-profile/me';
  const query = useRead<Data>(path);
  const create = useAction<Data>();
  const manage = useAction();
  const [resume, setResume] = useState(false);
  const [changed, setChanged] = useState(false);
  const share = asRecord(query.data?.share);
  const link = text(create.data?.url);
  const origin = String(Constants.expoConfig?.extra?.webUrl || 'https://pathfolio.potenfyr.in');
  return <Page title="Public profile sharing">
    <Notice error={query.error || create.error || manage.error} />
    {query.isPending ? <Loading /> : <>
      {Boolean(share.enabled) ? <Card><Body>Public profile link is active.</Body><Body muted>{text(share.viewCount, '0')} views</Body></Card> : <Body>Your profile has no active public link.</Body>}
      <Card>
        <Row><Switch accessibilityLabel="Include primary resume" value={changed ? resume : Boolean(share.includeResume)}
          onValueChange={value => { setResume(value); setChanged(true); }} /><Body>Include primary resume</Body></Row>
        <Fields fields={[{ key: 'bio', label: 'Public bio', multiline: true, initial: text(share.bio) }]}
          label={share.enabled ? 'Save link settings' : 'Create link'} busy={create.isPending || manage.isPending}
          submit={({ bio }) => {
            const body = { bio, includeResume: changed ? resume : Boolean(share.includeResume) };
            if (share.enabled) manage.mutate({ path, method: 'PATCH', body });
            else create.mutate({ path, body });
          }} />
        {link && Boolean(share.enabled) && <Action label="Share public link" onPress={() => void Share.share({ message: origin + link }).catch(() => {})} />}
        {Boolean(share.enabled) && <Action label="Revoke link" variant="danger" onPress={() => confirm('Revoke link', 'Anyone with this link will lose access.',
          () => manage.mutate({ path, method: 'DELETE' }, { onSuccess: () => create.reset() }))} />}
      </Card>
    </>}
  </Page>;
}

export function Policies() {
  const [policy, setPolicy] = useState<keyof typeof policyContent>('privacy');
  const content = policyContent[policy];
  return <Page title={content.title}>
    <Row>{(Object.keys(policyContent) as (keyof typeof policyContent)[]).map(key =>
      <Action key={key} label={policyContent[key].title} variant={key === policy ? 'primary' : 'secondary'} onPress={() => setPolicy(key)} />)}</Row>
    <Body>{content.intro}</Body>
    {content.sections.map(([title, value]) => <Card key={title}><Subheading>{title}</Subheading><Body>{value}</Body></Card>)}
  </Page>;
}
