import React, { useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Switch } from 'react-native';
import { asRecord, request, text, type Session } from '../../src/api';
import { Fields, type FormField } from '../../src/forms';
import { useSession } from '../../src/session';
import { Action, Body, Card, Notice, Page, Row } from '../../src/ui';

const email: FormField = { key: 'email', label: 'Email', email: true, required: true };
const password: FormField = { key: 'password', label: 'Password', secret: true, min: 8 };
const confirmPassword: FormField = { ...password, key: 'confirmPassword', label: 'Confirm password' };
const identity: FormField[] = [
  { key: 'fullName', label: 'Full name', min: 2 }, { key: 'dateOfBirth', label: 'Date of birth (YYYY-MM-DD)', required: true },
  { key: 'department', label: 'Department', required: true }, { key: 'batchYear', label: 'Batch year', required: true },
  { key: 'phone', label: 'Phone number' }
];
const extras: FormField[] = [
  { key: 'hobbies', label: 'Hobbies, separated by commas' },
  { key: 'passions', label: 'Passions, separated by commas' },
  { key: 'achievement', label: 'Achievement' },
  { key: 'family', label: 'Family context', multiline: true }
];

export default function AccountPage() {
  const { mode, token: linkToken } = useLocalSearchParams<{ mode: string; token?: string }>();
  const session = useSession();
  const [message, setMessage] = useState('');
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const action = useMutation({
    mutationFn: async (values: Record<string, string>) => {
      setMessage('');
      if (mode === 'register') {
        const entries = { ...draft, ...values };
        if (step < 3) {
          if (step === 0) await request('/api/onboarding/check-email', { method: 'POST', body: values });
          setDraft(entries); setStep(value => value + 1); return;
        }
        if (entries.password !== entries.confirmPassword) throw new Error('Passwords do not match.');
        const result = await request<Session & { pendingVerification?: boolean; message?: string }>('/api/onboarding/register', {
          method: 'POST', body: {
            personal: { email: entries.email, fullName: entries.fullName, dateOfBirth: entries.dateOfBirth, phone: entries.phone },
            academic: { rollNumber: entries.email.split('@')[0], department: entries.department, batchYear: entries.batchYear },
            credentials: { password: entries.password, confirmPassword: entries.confirmPassword },
            interests: { hobbies: split(entries.hobbies).map(name => ({ name, proficiency: 'beginner' })), passions: split(entries.passions).map(name => ({ name, proficiency: 'exploring' })) },
            achievements: entries.achievement ? [{ title: entries.achievement }] : [],
            familyContext: { details: entries.family, consentGiven: consent }
          }
        });
        if (result.pendingVerification) {
          setMessage(result.message || 'Check your email to verify your account.'); setDraft({});
        } else { await session.adopt(result); router.replace('/home'); }
        return;
      }
      const endpoint = {
        forgot: '/api/auth/forgot-password', reset: '/api/auth/reset-password', verify: '/api/onboarding/verify-email',
        change: '/api/auth/change-password', complete: '/api/onboarding/complete'
      }[mode];
      if (!endpoint) throw new Error('This page is unavailable.');
      if (values.confirmPassword && values.confirmPassword !== (values.password || values.newPassword)) throw new Error('Passwords do not match.');
      const result = await request<Session & { message?: string }>(endpoint, {
        token: session.token, method: 'POST', body: values
      });
      if (mode === 'verify' && result.token) {
        await session.adopt({ ...result, student: result.student || asRecord(result).data as Session['student'] });
        router.replace('/home');
      } else if (mode === 'change' || mode === 'complete') {
        await session.resume(); router.replace('/home');
      } else setMessage(result.message || 'Account updated.');
    }
  });
  if ((mode === 'change' || mode === 'complete') && !session.account) return <Redirect href="/" />;
  const tokenField = { key: 'token', label: 'Email verification or reset token', required: true, initial: linkToken };
  const config: Record<string, { title: string; button: string; fields: FormField[] }> = {
    register: {
      title: ['Institutional email', 'Your profile', 'Create your password', 'Interests and background'][step],
      button: step < 3 ? 'Continue' : 'Create account',
      fields: [[email], identity, [password, confirmPassword], extras][step]
    },
    forgot: { title: 'Reset your password', button: 'Send reset email', fields: [email] },
    reset: { title: 'Choose a new password', button: 'Reset password', fields: [tokenField, password, confirmPassword] },
    verify: { title: 'Verify your email', button: 'Verify email', fields: [tokenField] },
    change: { title: 'Change your password', button: 'Save password', fields: [
      { ...password, key: 'currentPassword', label: 'Current password', min: 1 }, { ...password, key: 'newPassword', label: 'New password' }, confirmPassword
    ] },
    complete: { title: 'Complete onboarding', button: 'Complete onboarding', fields: [] }
  };
  const screen = config[mode];
  if (!screen) return <Page title="Account"><Body>This account page is unavailable.</Body></Page>;
  return <Page title={screen.title}>
    {message ? <Card><Body>{message}</Body>
      {mode === 'register' && <Action label="Enter verification token" onPress={() => router.push('/account/verify')} />}
      {mode === 'forgot' && <Action label="Enter reset token" onPress={() => router.push('/account/reset')} />}
      <Action label="Back to sign in" variant="secondary" onPress={() => router.replace('/')} />
    </Card> : <Card>
      {mode === 'register' && step === 3 && <Row><Switch accessibilityLabel="Consent to save family context" value={consent} onValueChange={setConsent} /><Body>I consent to saving the family context I provide.</Body></Row>}
      {mode === 'register' && step > 0 && <Action label="Previous step" variant="secondary" onPress={() => setStep(value => value - 1)} />}
      {screen.fields.length ? <Fields key={`${mode}-${step}`} fields={screen.fields.map(field => ({ ...field, initial: field.initial || text(draft[field.key]) }))}
        submit={values => action.mutate(values)} busy={action.isPending} error={action.error} label={screen.button} /> :
        <><Notice error={action.error} /><Action label={screen.button} busy={action.isPending} onPress={() => action.mutate({})} /></>}
    </Card>}
  </Page>;
}

function split(value?: string) { return (value || '').split(',').map(item => item.trim()).filter(Boolean); }
