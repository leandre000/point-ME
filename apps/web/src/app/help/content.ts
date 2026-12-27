import type { Locale } from '@pointme/shared';

/** The words around the answers. The answers are in `packages/shared/src/help.ts`, shared with the assistant. */
export const help: Record<Locale, { title: string; contact: string; danger: string }> = {
  en: { title: 'How can we help?', contact: 'Still stuck? Write to us', danger: 'In danger now? Call the police first.' },
  rw: { title: 'Twagufasha dute?', contact: 'Biracyakugoye? Twandikire', danger: 'Uri mu kaga ubu? Banza uhamagare polisi.' },
  fr: { title: 'Comment pouvons-nous aider ?', contact: 'Toujours bloqué ? Écrivez-nous', danger: 'En danger maintenant ? Appelez d’abord la police.' },
};
