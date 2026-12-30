import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Fields } from './forms';

jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@react-native-community/netinfo', () => ({ useNetInfo: () => ({ isConnected: true }) }));

test('sign-in validates email before sending credentials', async () => {
  const submit = jest.fn();
  await render(<Fields label="Sign in" submit={submit} fields={[
    { key: 'email', label: 'Email', email: true, required: true },
    { key: 'password', label: 'Password', secret: true, required: true }
  ]} />);
  await fireEvent.changeText(screen.getByLabelText('Email'), 'fixture');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'example-password');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByText('Enter a valid email address.')).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByLabelText('Email'), 'fixture@example.test');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(submit).toHaveBeenCalledWith({ email: 'fixture@example.test', password: 'example-password' }, undefined));
});
