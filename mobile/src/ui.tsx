import React, { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable,
  RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import * as Haptics from 'expo-haptics';
import { useNetInfo } from '@react-native-community/netinfo';
import { asRecord, text, type Data } from './api';
import { color, font, spacing } from './theme';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  content: { padding: spacing.normal, paddingBottom: spacing.section, gap: spacing.normal },
  card: { backgroundColor: color.surface, borderColor: color.border, borderWidth: 1, borderRadius: 14, padding: spacing.normal, gap: spacing.small },
  title: { color: color.forest, fontFamily: font.title, fontSize: 34 },
  subtitle: { color: color.text, fontFamily: font.title, fontSize: 23 },
  body: { color: color.text, fontFamily: font.body, fontSize: 15 },
  muted: { color: color.muted, fontFamily: font.body, fontSize: 14 },
  value: { color: color.text, fontFamily: font.bold, fontSize: 15 },
  button: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.normal, paddingVertical: 10, borderRadius: 10, minHeight: 48, backgroundColor: color.forest },
  secondary: { backgroundColor: color.soft, borderColor: color.border, borderWidth: 1 },
  danger: { backgroundColor: color.danger },
  action: { fontFamily: font.bold, fontSize: 15, textAlign: 'center', color: color.surface },
  input: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderColor: color.border,
    borderWidth: 1, backgroundColor: color.surface, color: color.text, fontFamily: font.body, fontSize: 16 },
  row: { flexDirection: 'row', gap: spacing.small, alignItems: 'center', flexWrap: 'wrap' },
  stack: { gap: spacing.small },
  divider: { borderTopColor: color.border, borderTopWidth: 1, paddingTop: spacing.small, gap: spacing.small },
  offline: { padding: spacing.small, backgroundColor: color.soft }
});

export function Body({ children, muted = false }: React.PropsWithChildren<{ muted?: boolean }>) {
  return <Text style={muted ? styles.muted : styles.body}>{children}</Text>;
}

export function Title({ children }: React.PropsWithChildren) {
  return <Text accessibilityRole="header" style={styles.title}>{children}</Text>;
}

export function Subheading({ children }: React.PropsWithChildren) {
  return <Text accessibilityRole="header" style={styles.subtitle}>{children}</Text>;
}

export function Card({ children }: React.PropsWithChildren) {
  return <View style={styles.card}>{children}</View>;
}

export function Row({ children }: React.PropsWithChildren) {
  return <View style={styles.row}>{children}</View>;
}

export function Action({ label, onPress, variant = 'primary', busy = false, disabled = false }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; busy?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: disabled || busy }}
    disabled={disabled || busy} onPress={() => { void Haptics.selectionAsync().catch(() => {}); onPress(); }}
    style={({ pressed }) => [styles.button, variant === 'secondary' && styles.secondary, variant === 'danger' && styles.danger,
      (pressed || disabled) && { opacity: 0.65 }]}>
    {busy ? <ActivityIndicator color={variant === 'secondary' ? color.forest : color.surface} /> :
      <Text style={[styles.action, variant === 'secondary' && { color: color.forest }]}>{label}</Text>}
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.stack}><Text style={styles.value}>{label}</Text>
    <TextInput accessibilityLabel={label} style={[styles.input, props.multiline && { minHeight: 90, textAlignVertical: 'top' }]}
      placeholderTextColor={color.muted} {...props} /></View>;
}

export function Notice({ error }: { error: unknown }) {
  if (!error) return null;
  return <Text accessibilityRole="alert" style={[styles.body, { color: color.danger }]}>
    {error instanceof Error ? error.message : String(error)}
  </Text>;
}

function Offline() {
  const { isConnected } = useNetInfo();
  return isConnected === false ? <View style={styles.offline}><Body>Offline · Reconnect to sync changes.</Body></View> : null;
}

export function Page({ title, children, refresh, refreshing = false }: React.PropsWithChildren<{
  title?: string; refresh?: () => void; refreshing?: boolean;
}>) {
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Offline />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
      refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.forest} /> : undefined}>
      {title && <Title>{title}</Title>}{children}
    </ScrollView>
  </KeyboardAvoidingView>;
}

export function Loading() {
  return <View accessibilityLabel="Loading" accessibilityState={{ busy: true }} style={styles.stack}>
    {[0, 1, 2].map(index => <View key={index} style={{ height: 54, borderRadius: 10, backgroundColor: color.soft, opacity: 1 - index * 0.2 }} />)}
  </View>;
}

export function CardList<T>({ items, heading, render, keyFor, loading, refresh, refreshing }: {
  items: T[]; heading: React.ReactElement; render: (item: T) => React.ReactElement;
  keyFor: (item: T, index: number) => string; loading?: boolean; refresh?: () => void; refreshing?: boolean;
}) {
  return <View style={styles.screen}><Offline /><FlashList data={items} renderItem={({ item }) => render(item)}
    keyboardShouldPersistTaps="handled" keyExtractor={keyFor} ListHeaderComponent={heading}
    contentContainerStyle={styles.content} ItemSeparatorComponent={() => <View style={{ height: spacing.small }} />}
    ListEmptyComponent={loading ? <Loading /> : <Body muted>No records to show.</Body>}
    refreshing={refreshing} onRefresh={refresh} /></View>;
}

export const labelFor = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').replace(/^./, char => char.toUpperCase());
const skip = new Set(['id', 'studentId', 'avatarUrl', 'fileUrl', 'filepath', 'fileId', 'tokenHash', 'passwordHash']);

export function Facts({ value, onFile }: { value: unknown; onFile?: (path: string, name: string) => void }) {
  if (Array.isArray(value)) return <View style={styles.stack}>{value.filter(entry => entry != null && entry !== '').map((entry, index) =>
    <View style={typeof entry === 'object' ? styles.divider : undefined} key={text(asRecord(entry).id, String(index))}><Facts value={entry} onFile={onFile} /></View>)}</View>;
  if (typeof value === 'boolean') return <Body>{value ? 'Yes' : 'No'}</Body>;
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) {
    return <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(value).catch(() => Alert.alert('Unable to open link'))}><Body>{value}</Body></Pressable>;
  }
  if (!value || typeof value !== 'object') return <Body>{text(value)}</Body>;
  const record = asRecord(value);
  const download = text(record.downloadUrl);
  return <View style={styles.stack}>
    {Object.entries(record).filter(([key, entry]) => !skip.has(key) && key !== 'downloadUrl' && entry !== null && entry !== undefined
      && entry !== '' && (typeof entry !== 'object' || Object.keys(entry).length > 0)).map(([key, entry]) =>
      <View key={key} style={styles.stack}><Text style={styles.value}>{labelFor(key)}</Text><Facts value={entry} onFile={onFile} /></View>)}
    {download.startsWith('/api/') && onFile && <Action label="Download PDF" variant="secondary"
      onPress={() => onFile(download, text(record.filename || record.fileName, 'Pathfolio document'))} />}
  </View>;
}

export function DetailCard({ title, data, onFile, children }: React.PropsWithChildren<{
  title: string; data: Data; onFile?: (path: string, name: string) => void;
}>) {
  const [open, setOpen] = useState(false);
  return <Card>
    <Subheading>{title}</Subheading>
    <Action label={open ? 'Hide details' : 'View details'} variant="secondary" onPress={() => setOpen(value => !value)} />
    {open && <Facts value={data} onFile={onFile} />}
    {children}
  </Card>;
}

export function confirm(label: string, description: string, action: () => void) {
  Alert.alert(label, description, [{ text: 'Cancel', style: 'cancel' }, { text: label, style: 'destructive', onPress: action }]);
}
