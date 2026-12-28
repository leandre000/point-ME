import { getCategory, space } from '@pointme/shared';
import { answerHelp, FIRST_TOPICS, PLACE_LABEL, say, topic, type Answer, type Place } from '@pointme/shared/help';
import { useRouter, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { Button, font, Notice, Pim, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';

/** Plans have no screen here, because the app never sells or links to one (FR-46). */
const SCREEN: Partial<Record<Place, Href>> = { new: '/new', jobs: '/', work: '/', worker: '/worker', profile: '/edit', settings: '/settings', privacy: '/privacy' };
interface Turn { id: number; asked: string; answer: Answer }

/** Answers from our own help topics, on this phone. Nothing typed here is kept, or sent anywhere while AI is off. */
export default function Help() {
  const c = useColors();
  const router = useRouter();
  const { me, t, locale } = useSession();
  const bottom = useSafeAreaInsets().bottom;
  const scroll = useRef<ScrollViewInstance>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const signedIn = Boolean(me?.name);
  const ai = Boolean(useSite().helpAi) && signedIn;
  // The newest answer is shown from its top, so "Call 112" is never above the edge. For danger the keyboard makes room too.
  const top = useRef(0);
  const show = () => { if (turns.length) scroll.current?.scrollTo({ y: Math.max(0, top.current - space.sm), animated: true }); };
  const add = (asked: string, answer: Answer) => { if (answer.danger) Keyboard.dismiss(); setTurns((all) => [...all, { id: all.length, asked, answer }]); };
  const ask = () => {
    const asked = text.trim(); if (!asked) return;
    const answer = answerHelp(asked); setText('');
    if (answer.topic || answer.service || answer.danger || !ai) { add(asked, answer); return; }
    void api<{ topic: string | null }>('POST', '/ai/help', { text: asked }).then((r) => topic(r.topic ?? '') ?? null, () => null).then((found) => add(asked, { ...answer, topic: found }));
  };
  const choices = <View style={{ gap: space.sm }}>{FIRST_TOPICS.filter((id) => !signedIn || id !== 'code').map((id) => topic(id)!).map((x) => <Button key={x.id} title={say(locale, x.q)} tone="line" onPress={() => add(say(locale, x.q), { danger: false, topic: x, service: null })} />)}</View>;
  const write = <Button title={t('contactSupport')} tone="line" onPress={() => router.push('/contact')} />;
  const reply = ({ danger, topic: x, service }: Answer) => {
    const to = signedIn && x?.to ? SCREEN[x.to] : undefined;
    return <>
      {danger ? <><Notice>{t('helpDanger')}</Notice><Button title={t('call112')} icon="phone" tone="danger" onPress={() => void Linking.openURL('tel:112')} /></> : null}
      {x ? <T live>{say(locale, x.a)}</T> : null}{x?.to && to ? <Button title={t(PLACE_LABEL[x.to])} tone="main" onPress={() => router.replace(to)} /> : null}
      {service ? <><T live>{t('helpService', { service: getCategory(service).label[locale] })}</T>{signedIn ? <Button title={t('postJob')} tone="main" onPress={() => router.replace({ pathname: '/new', params: { kind: service } })} /> : null}</> : null}
      {!x && !service ? danger ? write : <><T live>{t('helpUnsure')}</T>{choices}{write}</> : null}
    </>;
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 72} style={{ flex: 1 }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md }} onContentSizeChange={show}>
        <Pim mood="happy" /><T v="h2">{t('helpHello')}</T><T v="small">{t(ai ? 'helpLimitsAi' : 'helpLimits')}</T>{turns.length ? null : <>{choices}{write}</>}
        {turns.map((x) => <View key={x.id} onLayout={x.id === turns.length - 1 ? (e) => { top.current = e.nativeEvent.layout.y; show(); } : undefined} style={{ gap: space.sm }}>
          <View style={{ alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 18, borderBottomRightRadius: 6, backgroundColor: c.action, padding: 12 }}><T style={{ color: c.onAction }}>{x.asked}</T></View>
          <View style={{ gap: space.md, borderRadius: 18, borderBottomLeftRadius: 6, backgroundColor: c.surface, padding: space.md }}>{reply(x.answer)}</View>
        </View>)}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.sm, padding: space.sm, paddingBottom: space.sm + bottom, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.line }}>
        <TextInput accessibilityLabel={t('askQuestion')} placeholder={t('askQuestion')} placeholderTextColor={c.quiet} value={text} onChangeText={setText} onSubmitEditing={ask} returnKeyType="send" maxLength={200} style={{ flex: 1, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, borderWidth: 1, borderColor: c.edge, backgroundColor: c.background, fontFamily: font.body, fontSize: 16, color: c.text }} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('send')} onPress={ask} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.action }}><Icon name="send" color={c.onAction} /></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
