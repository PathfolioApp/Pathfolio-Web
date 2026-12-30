import * as DocumentPicker from 'expo-document-picker';

export async function pickPdf(field = 'file', values: Record<string, string> = {}) {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const [entry] = result.assets;
  if (!entry) return null;
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.append(key, value);
  data.append(field, { uri: entry.uri, type: entry.mimeType || 'application/pdf', name: entry.name } as unknown as Blob);
  return data;
}
