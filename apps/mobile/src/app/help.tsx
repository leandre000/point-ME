import { getCategory, space, ticketName, type SupportView } from '@pointme/shared';
import { answerHelp, conversationText, FIRST_TOPICS, isComplaint, PLACE_LABEL, relatedTo, say, suggestFor, supportTopicOf, topic, type Answer, type HelpPage, type Place, type Topic } from '@pointme/shared/help';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Switch, TextInput, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Complaint } from '@/components/complaint';
import { Icon } from '@/components/icon';
import { Button, Card, ErrorNote, Field, font, Form, Notice, Pim, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { useSite } from '@/lib/site';

/** Plans have no screen here, because the app never sells or links to one (FR-46). */
const SCREEN: Partial<Record<Place, Href>> = { requests: '/requests', verify: '/verify', details: '/details', new: '/new', jobs: '/', work: '/', worker: '/worker', profile: '/edit', settings: '/settings', privacy: '/privacy' };
interface Turn { id: number; asked: string; answer: Answer }
/** Kept while the app is open, for this person only, so an answer that opens a screen does not end the conversation. */
let kept: { who: string; turns: Turn[] } = { who: '', turns: [] };

/** A support request from inside the panel. The conversation goes along only when the person agrees. */
function TalkToPerson({ turns, onBack }: { turns: Turn[]; onBack: () => void }) {
  const c = useColors();
  const router = useRouter();
  const { me, t, locale } = useSession();
  const { busy, error, run } = useAction();
  const known = me?.loginEmail ?? me?.email ?? '';
  const [email, setEmail] = useState(known);
  const [message, setMessage] = useState('');
  const [attach, setAttach] = useState(false);
  const [sent, setSent] = useState<SupportView | null>(null);
  const [requestKey] = useState(() => Crypto.randomUUID());
  const pad = { padding: space.lg, gap: space.md, paddingBottom: 60 };
  if (sent) return <Form contentContainerStyle={pad}><Pim mood="happy" /><T v="title" live style={{ textAlign: 'center' }}>{t('contactSent', { n: ticketName(sent.number) })}</T><T style={{ textAlign: 'center' }}>{t('contactNextIn')}</T><Button title={t('cpView')} tone="main" onPress={() => router.replace({ pathname: '/request/[number]', params: { number: String(sent.number) } })} /></Form>;
  const send = () => run(async () => {
    const talk = attach && turns.length ? `\n\n${t('attachedChat')}:\n${conversationText(locale, turns, 1900 - message.trim().length)}` : '';
    setSent(await api<SupportView>('POST', '/support', { topic: supportTopicOf(turns), message: message.trim() + talk, email: email.trim(), locale, requestKey }));
  });
  return (
    <Form contentContainerStyle={pad}><T v="title">{t('talkToPerson')}</T><T>{t('talkLead', { email: known || '…' })}</T>
      {known ? null : <Field label={t('contactEmail')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} />}
      <Field label={t('contactMessage')} value={message} onChangeText={setMessage} multiline maxLength={1200} style={{ minHeight: 120, textAlignVertical: 'top' }} />
      {turns.length ? <Card><View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md }}><T v="strong" style={{ flex: 1 }}>{t('attachChat')}</T><Switch accessibilityLabel={t('attachChat')} value={attach} onValueChange={setAttach} trackColor={{ false: c.edge, true: c.accent }} thumbColor={c.surface} /></View><T v="small">{t('attachChatHint')}</T></Card> : null}
      <ErrorNote code={error} /><Button title={t('send')} icon="send" tone="main" busy={busy} disabled={message.trim().length < 10 || !email.includes('@')} onPress={() => void send()} /><Button title={t('goBack')} tone="line" onPress={onBack} />
    </Form>
  );
}

/** Answers from our own help topics, on this phone. Nothing typed here is stored, or sent anywhere while AI is off. */
export default function Help() {
  const c = useColors();
  const router = useRouter();
  const { me, t, locale } = useSession();
  const bottom = useSafeAreaInsets().bottom;
  const scroll = useRef<ScrollViewInstance>(null);
  const who = me?.id ?? '';
  const { page = 'client' } = useLocalSearchParams<{ page?: HelpPage }>();
  const [turns, setTurns] = useState<Turn[]>(() => kept.who === who ? kept.turns : []);
  useEffect(() => { kept = { who, turns }; }, [who, turns]);
  const [person, setPerson] = useState(false);
  /** The answers after which someone chose to tell our team. */
  const [telling, setTelling] = useState<number[]>([]);
  const [text, setText] = useState('');
  const signedIn = Boolean(me?.name);
  const ai = Boolean(useSite().helpAi) && signedIn;
  // The newest answer is shown from its top, so "Call 112" is never above the edge. For danger the keyboard makes room too.
  const top = useRef(0);
  const show = () => { if (turns.length) scroll.current?.scrollTo({ y: Math.max(0, top.current - space.sm), animated: true }); };
  const add = (asked: string, answer: Answer) => { if (answer.danger) Keyboard.dismiss(); setTurns((all) => [...all, { id: all.length, asked, answer }]); };
  const ask = () => {
    const asked = text.trim(); if (!asked) return;
    const answer = answerHelp(asked, turns.at(-1)?.answer.topic); setText('');
    if (answer.topic || answer.service || answer.danger || answer.talk || !ai) { add(asked, answer); return; }
    void api<{ topic: string | null }>('POST', '/ai/help', { text: asked }).then((r) => topic(r.topic ?? '') ?? null, () => null).then((found) => add(asked, { ...answer, topic: found }));
  };
  const buttons = (list: Topic[]) => <View style={{ gap: space.sm }}>{list.map((x) => <Button key={x.id} title={say(locale, x.q)} tone="line" onPress={() => add(say(locale, x.q), { danger: false, topic: x, service: null })} />)}</View>;
  const choices = buttons(signedIn ? suggestFor(page) : FIRST_TOPICS.map((id) => topic(id)!));
  const asked = turns.flatMap((x) => x.answer.topic?.id ?? []);
  const write = <Button title={t(signedIn ? 'talkToPerson' : 'contactSupport')} icon="chat" tone="line" onPress={() => { if (signedIn) setPerson(true); else router.push('/contact'); }} />;
  const reply = ({ danger, topic: x, service, talk, near }: Answer, newest: boolean, id: number) => {
    const to = signedIn && x?.to ? SCREEN[x.to] : undefined;
    if (x && signedIn && isComplaint(x.id)) return <>{danger ? <><Notice>{t('helpDanger')}</Notice><Button title={t('call112')} icon="phone" tone="danger" onPress={() => void Linking.openURL('tel:112')} /></> : null}<T live>{x.id === 'wrong' ? t('cpSorry') : say(locale, x.a)}</T>{x.id === 'wrong' || telling.includes(id) ? <Complaint about={x.id} /> : <Button title={t('cpTell')} tone="main" onPress={() => setTelling((all) => [...all, id])} />}</>;
    return <>
      {danger ? <><Notice>{t('helpDanger')}</Notice><Button title={t('call112')} icon="phone" tone="danger" onPress={() => void Linking.openURL('tel:112')} /></> : null}
      {x ? <T live>{say(locale, x.a)}</T> : null}{x?.to && to ? <Button title={t(PLACE_LABEL[x.to])} tone="main" onPress={() => router.replace(to)} /> : null}
      {service ? <><T live>{t('helpService', { service: getCategory(service).label[locale] })}</T>{signedIn ? <Button title={t('postJob')} tone="main" onPress={() => router.replace({ pathname: '/new', params: { kind: service } })} /> : null}</> : null}
      {x && newest && relatedTo(x, asked).length ? <><T v="small">{t('alsoAsk')}</T>{buttons(relatedTo(x, asked))}</> : null}
      {talk && !danger ? talk === 'person' ? <><T live>{t('talkLead', { email: me?.loginEmail ?? me?.email ?? '…' })}</T></> : talk === 'who' ? <T live>{t('pimWho')}</T> : <><T live>{t(talk === 'thanks' ? 'pimThanks' : 'helpHello')}</T>{newest ? choices : null}</> : null}
      {!x && !service && !talk && !danger ? <><T live>{t(near ? 'helpNear' : 'helpUnsure')}</T>{newest ? near ? buttons(near) : choices : null}</> : null}
    </>;
  };
  if (person) return <TalkToPerson turns={turns} onBack={() => setPerson(false)} />;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 72} style={{ flex: 1 }}>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.md }} onContentSizeChange={show}>
        <Pim mood="happy" />{signedIn ? <View style={{ alignItems: 'center' }}><T v="title">{t('askPim')}</T><T v="small">{t('chatWithUs')}</T></View> : null}<T v="h2">{t('helpHello')}</T><T v="small">{t(ai ? 'helpLimitsAi' : 'helpLimits')}</T>{turns.length ? null : choices}
        {turns.map((x) => <View key={x.id} onLayout={x.id === turns.length - 1 ? (e) => { top.current = e.nativeEvent.layout.y; show(); } : undefined} style={{ gap: space.sm }}>
          <View style={{ alignSelf: 'flex-end', maxWidth: '85%', borderRadius: 18, borderBottomRightRadius: 6, backgroundColor: c.action, padding: 12 }}><T style={{ color: c.onAction }}>{x.asked}</T></View>
          <View style={{ gap: space.md, borderRadius: 18, borderBottomLeftRadius: 6, backgroundColor: c.surface, padding: space.md }}>{reply(x.answer, x.id === turns.length - 1, x.id)}</View>
        </View>)}
        {write}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.sm, padding: space.sm, paddingBottom: space.sm + bottom, backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.line }}>
        <TextInput accessibilityLabel={t('askQuestion')} placeholder={t('askQuestion')} placeholderTextColor={c.quiet} value={text} onChangeText={setText} onSubmitEditing={ask} returnKeyType="send" maxLength={200} style={{ flex: 1, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, borderWidth: 1, borderColor: c.edge, backgroundColor: c.background, fontFamily: font.body, fontSize: 16, color: c.text }} />
        <Pressable accessibilityRole="button" accessibilityLabel={t('send')} onPress={ask} style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.action }}><Icon name="send" color={c.onAction} /></Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
