import { PASSWORD_MAX, PASSWORD_MIN, space } from '@pointme/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSession } from '@/lib/session';
import { Field, T } from './ui';

/** Pasting and password managers work. A new one says what it needs before anyone types. */
export function PasswordField({ label, value, onChange, onEnter, fresh = false, min = PASSWORD_MIN }: { label: string; value: string; onChange: (v: string) => void; onEnter?: () => void; fresh?: boolean; min?: number }) {
  const { t } = useSession();
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: space.xs }}>
      <Field label={label} value={value} onChangeText={onChange} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false} spellCheck={false} autoComplete={fresh ? 'new-password' : 'current-password'} textContentType={fresh ? 'newPassword' : 'password'} maxLength={PASSWORD_MAX} returnKeyType="go" onSubmitEditing={onEnter} />
      {fresh ? <T v="small">{t('passwordHint', { n: min })}</T> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={t(shown ? 'hidePasswordLabel' : 'showPasswordLabel')} onPress={() => setShown(!shown)} style={{ minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center', paddingRight: space.md }}><T v="small" style={{ textDecorationLine: 'underline' }}>{t(shown ? 'hidePasswordLabel' : 'showPasswordLabel')}</T></Pressable>
    </View>
  );
}
/** A pasted code may hold a space or a dash, so the length is cut after cleaning. */
export function CodeField({ label, value, onChange, onEnter }: { label: string; value: string; onChange: (v: string) => void; onEnter?: () => void }) {
  return <Field label={label} value={value} onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" autoFocus returnKeyType="go" onSubmitEditing={onEnter} style={{ fontSize: 26, letterSpacing: 8 }} />;
}
