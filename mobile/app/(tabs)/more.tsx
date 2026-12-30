import React from 'react';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { useSession } from '../../src/session';
import { Action, Card, Notice, Page, Subheading } from '../../src/ui';

export default function More() {
  const session = useSession();
  const logout = useMutation({ mutationFn: session.signOut, onSuccess: () => router.replace('/') });
  const admin = session.account?.role?.portal === 'admin';
  const recruiter = session.account?.role?.portal === 'recruiter' || session.account?.isAdmin;
  const links = [
    ['Notifications', 'notifications', 'notification.view'], ['Announcements', 'announcements', 'announcement.view'],
    ['My story', 'story', 'story.view'], ['Settings and security', 'settings', 'account.manage'],
    ['Public profile sharing', 'sharing', 'profile.share']
  ];
  return <Page title="More">
    <Card><Subheading>Pathfolio account</Subheading>
      {links.filter(([, , permission]) => session.allowed(permission)).map(([label, name]) =>
        <Action key={name} label={label} variant="secondary" onPress={() => router.push({ pathname: '/feature/[name]', params: { name } })} />)}
    </Card>
    {(admin || recruiter) && <Card><Subheading>Portals</Subheading>
      {recruiter && <Action label="Recruiter portal" onPress={() => router.push('/feature/recruiter')} />}
      {admin && <Action label="Admin portal" onPress={() => router.push('/feature/admin')} />}
    </Card>}
    <Action label="Privacy, terms and cookies" variant="secondary" onPress={() => router.push('/feature/policies')} />
    <Notice error={logout.error} />
    <Action label="Sign out" variant="secondary" busy={logout.isPending}
      onPress={() => logout.mutate()} />
  </Page>;
}
