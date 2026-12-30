import React from 'react';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { Categories, ResumeDetails, Studio, Tailor } from '../../src/resume';
import { Inbox, Policies, PublicSharing, Settings, Story } from '../../src/studentFeatures';
import { Denied, isStaffWorkspace, StaffHome, StaffWorkspace, StudentRecord } from '../../src/staff';
import { isStaffDetail, StaffDetails } from '../../src/staffDetails';
import { Roles } from '../../src/permissions';
import { useSession } from '../../src/session';
import { Body, Page, labelFor } from '../../src/ui';

export default function Feature() {
  const { name, id } = useLocalSearchParams<{ name: string; id?: string }>();
  const { account, allowed, restoring } = useSession();
  if (name === 'policies') return <Policies />;
  if (restoring) return null;
  if (!account) return <Redirect href="/" />;
  if (account.mustChangePassword) return <Redirect href="/account/change" />;
  if (account.onboarding?.completed === false) return <Redirect href="/account/complete" />;
  let screen: React.ReactElement;
  if (name === 'admin' || name === 'recruiter') screen = <StaffHome portal={name} />;
  else if (name === 'student-record' && id) screen = <StudentRecord id={id} />;
  else if (name === 'overrides' && id) screen = <Roles id={id} />;
  else if (isStaffWorkspace(name)) screen = <StaffWorkspace key={name} name={name} />;
  else if (isStaffDetail(name) && id) screen = <StaffDetails name={name} id={id} />;
  else if (name === 'announcements') screen = allowed('announcement.view') ? <Inbox announcements /> : <Denied />;
  else if (name === 'notifications') screen = allowed('notification.view') ? <Inbox /> : <Denied />;
  else if (name === 'story') screen = allowed('story.view') ? <Story /> : <Denied />;
  else if (name === 'settings') screen = allowed('account.manage') ? <Settings /> : <Denied />;
  else if (name === 'sharing') screen = allowed('profile.share') ? <PublicSharing /> : <Denied />;
  else if (name === 'studio') screen = allowed(id ? 'resume.update' : 'resume.create') ? <Studio id={id} /> : <Denied />;
  else if (name === 'resume' && id) screen = allowed('resume.view') ? <ResumeDetails id={id} /> : <Denied />;
  else if (name === 'resume-categories') screen = allowed('resume.view') ? <Categories /> : <Denied />;
  else if (name === 'tailor') screen = allowed('resume.tailor') ? <Tailor /> : <Denied />;
  else screen = <Page title="Page unavailable"><Body>Open More to find available Pathfolio features.</Body></Page>;
  return <><Stack.Screen options={{ title: labelFor(name.replaceAll('-', ' ')) }} />{screen}</>;
}
