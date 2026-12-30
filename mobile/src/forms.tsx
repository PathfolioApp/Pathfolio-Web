import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Action, Field, Notice } from './ui';

export type FormField = {
  key: string; label: string; required?: boolean; secret?: boolean; multiline?: boolean;
  email?: boolean; min?: number; numeric?: boolean; initial?: string;
};

export function Fields({ fields, label, submit, error, busy }: {
  fields: FormField[]; label: string; submit: (values: Record<string, string>) => void; error?: unknown; busy?: boolean;
}) {
  const schema = z.object(Object.fromEntries(fields.map(field => {
    const minimum = field.min || (field.required ? 1 : 0);
    let value = z.string().min(minimum, minimum > 1 ? `Enter at least ${minimum} characters.` : 'This field is required.');
    if (field.email) value = value.email('Enter a valid email address.');
    return [field.key, value];
  })));
  const defaults = Object.fromEntries(fields.map(field => [field.key, field.initial || '']));
  const signature = JSON.stringify(defaults);
  const { control, handleSubmit, reset } = useForm({ defaultValues: defaults, resolver: zodResolver(schema) });
  useEffect(() => { reset(JSON.parse(signature) as Record<string, string>); }, [signature, reset]);
  return <>
    {fields.map(field => <Controller key={field.key} control={control} name={field.key} render={({ field: entry, fieldState }) =>
      <React.Fragment><Field label={field.label} value={entry.value} onBlur={entry.onBlur} onChangeText={entry.onChange}
        autoCapitalize={field.email || field.secret ? 'none' : 'sentences'} secureTextEntry={field.secret}
        autoCorrect={!field.email && !field.secret} keyboardType={field.email ? 'email-address' : field.numeric ? 'decimal-pad' : 'default'}
        multiline={field.multiline} /><Notice error={fieldState.error?.message} /></React.Fragment>
    } />)}
    <Notice error={error} />
    <Action label={label} onPress={() => { void handleSubmit(submit)(); }} busy={busy} />
  </>;
}
