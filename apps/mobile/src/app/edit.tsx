import { space, SPOKEN_LANGUAGES, SPOKEN_NAMES, type MeView, type SpokenLanguage } from '@pointme/shared';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, ErrorNote, Face, Field, Form, Notice, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { pickPhoto } from '@/lib/photo';
import { useSession } from '@/lib/session';

export default function EditProfile() {
  const { me, setMe, t } = useSession();
  const { busy, error, run } = useAction();
  const photo = useAction();
  const [name, setName] = useState(me?.name ?? '');
  const [area, setArea] = useState(me?.area ?? '');
  const [email, setEmail] = useState(me?.email ?? '');
  const [number, setNumber] = useState(me?.contactPhone ?? '');
  const [languages, setLanguages] = useState<SpokenLanguage[]>(me?.languages ?? []);
  const [saved, setSaved] = useState(false);
  if (!me) return null;
  const choose = () => photo.run(async () => { const p = await pickPhoto(); if (p) setMe({ ...me, ...await api<{ photo: string }>('PUT', '/me/photo', p.blob) }); });
  const save = () => { setSaved(false); void run(async () => { setMe(await api<MeView>('PATCH', '/me', { name, area, languages, ...(email.trim() ? { email: email.trim() } : {}), ...(number.trim() ? { contactPhone: number } : {}) })); setSaved(true); void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined); }); };
  const may = ` (${t('optional')})`;
  return (
    <Form contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 60 }}><T v="title">{t('editProfile')}</T>
      <Card style={{ gap: space.md }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}><Face id={me.id} name={me.name} photo={me.photo} size={88} /><T v="small" style={{ flex: 1 }}>{t('photoSeen')}</T></View>
        <Button title={t('choosePhoto')} icon="camera" tone="line" busy={photo.busy} onPress={() => void choose()} />
        {me.photo ? <Button title={t('removePhoto')} tone="line" disabled={photo.busy} onPress={() => void photo.run(async () => { await api('DELETE', '/me/photo'); setMe({ ...me, photo: null }); })} /> : null}<ErrorNote code={photo.error} /></Card>
      <Field label={t('yourName')} value={name} onChangeText={setName} maxLength={60} autoComplete="name" />
      <Field label={t('area') + may} value={area} onChangeText={setArea} maxLength={60} />
      <View style={{ gap: space.sm }}><T v="strong">{t('spoken') + may}</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{SPOKEN_LANGUAGES.map((l) => { const on = languages.includes(l); return <Chip key={l} label={SPOKEN_NAMES[l]} on={on} onPress={() => setLanguages(on ? languages.filter((x) => x !== l) : [...languages, l])} />; })}</View></View>
      <View style={{ gap: space.sm }}><Field label={t('contactNumber')} value={number} onChangeText={setNumber} keyboardType="phone-pad" autoComplete="tel" placeholder="078 000 0000" /><T v="small">{t('askContactHint')}</T></View>
      <Field label={t('email') + may} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      {saved ? <Notice tone="info">{t('saved')}</Notice> : null}<ErrorNote code={error} />
      <Button title={t('save')} tone="main" busy={busy} disabled={name.trim().length < 2} onPress={save} />
    </Form>
  );
}
