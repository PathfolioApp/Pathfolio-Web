import React from 'react';
import { Redirect, router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Fields } from '../src/forms';
import { Page, Body, Card, Action, Loading, Notice } from '../src/ui';
import { useSession } from '../src/session';
import { request, type Session } from '../src/api';

export default function SignIn() {
  const session = useSession();
  const login = useMutation({ mutationFn: async (values: Record<string, string>) =>
    session.adopt(await request<Session>('/api/auth/login', { method: 'POST', body: values })) });
  if (session.account?.mustChangePassword) return <Redirect href="/account/change" />;
  if (session.account) return <Redirect href={session.account.onboarding?.completed === false ? '/account/complete' : '/home'} />;
  return <Page title="Pathfolio">
    {session.restoring ? <Loading /> : session.problem ? <Card><Notice error={session.problem} />
      <Action label="Retry session" onPress={() => void session.resume()} /></Card> : <>
      <Body muted>Sign in to your campus placement account.</Body>
      <Card><Fields label="Sign in" submit={values => login.mutate(values)} busy={login.isPending} error={login.error}
        fields={[{ key: 'email', label: 'Email', required: true, email: true }, { key: 'password', label: 'Password', required: true, secret: true }]} /></Card>
      <Action label="Forgot password" variant="secondary" onPress={() => router.push('/account/forgot')} />
      <Action label="Create a student account" variant="secondary" onPress={() => router.push('/account/register')} />
    </>}
  </Page>;
}
