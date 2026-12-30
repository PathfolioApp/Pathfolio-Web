import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { asRecord, identifier, text, type Data } from '../../src/api';
import { useRead } from '../../src/data';
import { Facts, Loading, Notice, Page } from '../../src/ui';

export default function PublicProfile() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const profile = useRead<Data>(token ? '/api/public-profile/p/' + identifier(token) : null, true);
  const details = asRecord(profile.data?.profile || profile.data?.student || profile.data);
  return <Page title={text(details.fullName || asRecord(details.personal).fullName, 'Shared profile')}>
    <Notice error={profile.error} />
    {profile.isLoading ? <Loading /> : <Facts value={details} />}
  </Page>;
}
