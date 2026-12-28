import { INVITE_STATE_TEXT, nextInviteStep, space, WEB_URL, type InvitesView } from '@pointme/shared';
import { useState } from 'react';
import { Share, View } from 'react-native';
import { Button, Card, ErrorNote, Field, Form, T, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction, useApi } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';

const pad = { padding: space.lg, gap: space.md, paddingBottom: 60 };

/** What the invites are good for is not said here: the app never sells or links to Gold (docs/technical/payments.md). */
export default function Invite() {
  const { t, date } = useSession();
  const { data: v, setData, error, reload } = useApi<InvitesView>('/me/invites');
  const c = useColors();
  const [how, setHow] = useState(false);
  if (!v) return <View style={pad}><T v="title">{t('ivTitle')}</T><Waiting error={error} retry={reload} /></View>;
  if (!v.on) return <View style={pad}><T v="title">{t('ivTitle')}</T><T>{t('ivOff')}</T></View>;
  const next = nextInviteStep(v.steps, v.counted);
  const goal = next ? t('ivStepNext', { n: next.invites }) : t('ivStepTop');
  return (
    <Form contentContainerStyle={pad}><T v="title">{t('ivTitle')}</T><T>{t('ivIntro')}</T>
      {v.canClaim ? <Claim onDone={setData} /> : null}
      {v.invitedBy ? <T v="strong">{t('ivInvitedBy', { name: v.invitedBy })}</T> : null}
      <Card style={{ gap: 12 }}><View><T v="small">{t('ivCode')}</T><T v="title" style={{ letterSpacing: 3 }}>{v.code}</T></View>
        <Button title={t('ivShare')} icon="share" tone="main" onPress={() => void Share.share({ message: t('ivShareText', { url: `${WEB_URL}/i/${v.code}` }) }).catch(() => undefined)} />
        {how ? <View style={{ gap: space.sm }}><T>1. {t('ivHow1')}</T><T>2. {t('ivHow2')}</T><T>3. {t('ivHow3')}</T><T v="small">{t('ivPrivacy')}</T></View> : <Button title={t('ivHow')} tone="line" onPress={() => setHow(true)} />}</Card>
      <Card style={{ gap: 8 }}><T v="h2">{t('ivCount')}</T><T v="small">{t('ivYear')}</T><T v="title">{v.counted}{next ? ` / ${next.invites}` : ''}</T>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={t('ivCount')} accessibilityValue={{ min: 0, max: next?.invites ?? v.counted, now: v.counted }} style={{ height: 12, borderRadius: 6, borderWidth: 1, borderColor: c.edge, backgroundColor: c.background, overflow: 'hidden' }}><View style={{ height: '100%', width: `${next ? (v.counted / next.invites) * 100 : 100}%`, backgroundColor: c.accent }} /></View>
        <T>{goal}</T></Card>
      <Card style={{ gap: 12 }}><T v="h2">{t('ivList')}</T>{v.invites.length ? v.invites.map((i) => <View key={i.id}><T v="strong">{i.name}</T><T v="small">{t(INVITE_STATE_TEXT[i.state])}. {date(i.joinedAt)}</T></View>) : <T>{t('ivEmpty')}</T>}</Card>
    </Form>
  );
}

function Claim({ onDone }: { onDone: (v: InvitesView) => void }) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [code, setCode] = useState('');
  return <Card style={{ gap: 12 }}><T v="h2">{t('ivClaim')}</T><T>{t('ivClaimHint')}</T><Field label={t('ivClaimField')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} maxLength={12} /><ErrorNote code={error} />
    <Button title={t('ivClaimSend')} tone={code ? 'main' : 'line'} busy={busy} disabled={code.trim().length < 8} onPress={() => void run(async () => onDone(await api<InvitesView>('POST', '/me/invites/claim', { code })))} /></Card>;
}
