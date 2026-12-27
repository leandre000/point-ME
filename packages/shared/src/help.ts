import { hasDanger } from './domain.js';
import { searchServices, plain, type CategoryId } from './catalog.js';
import type { Locale } from './i18n.js';
import type { MessageKey } from './i18n.js';

/**
 * Every help answer, in one place. The Help page shows them all, and the assistant in both apps picks one.
 * The assistant runs on the person's own device: it costs nothing, works offline, and no question leaves the phone.
 * It can only say what is written here, so it can never promise a price, show someone's details or change a job.
 * Kinyarwanda and French are first drafts (docs/BLOCKERS.md, B6). Order: English, Kinyarwanda, French.
 */
type Text = readonly [string, string, string];
/** A screen an answer can open. Each app knows its own address for it. */
export type Place = 'new' | 'jobs' | 'work' | 'worker' | 'profile' | 'settings' | 'privacy' | 'plan' | 'signIn';
export const PLACE_LABEL: Record<Place, MessageKey> = { new: 'postJob', jobs: 'yourJobs', work: 'jobsNear', worker: 'workerProfile', profile: 'editProfile', settings: 'settings', privacy: 'privacyData', plan: 'plan', signIn: 'signIn' };
export type HelpGroup = 'client' | 'worker' | 'safety';
export interface Topic {
  id: string; group: HelpGroup; q: Text; a: Text; to?: Place;
  /** Words people use for it, in any of the three languages, without accents. A phrase counts more than a word. */
  words: readonly string[];
}
export const GROUP_LABEL: Record<HelpGroup, Text> = {
  client: ['Getting something done', 'Gushaka umukozi', 'Faire faire un travail'],
  worker: ['Working with PointMe', 'Gushaka akazi', 'Travailler avec PointMe'],
  safety: ['Problems and privacy', 'Ibibazo n’ubuzima bwite', 'Problèmes et vie privée'],
};

export const TOPICS: readonly Topic[] = [
  { id: 'post', group: 'client', to: 'new', words: ['post a job', 'ask for help', 'how does it work', 'how it works', 'find a worker', 'find someone', 'get started', 'gutanga akazi', 'gusaba ubufasha', 'gushaka umukozi', 'bikora bite', 'ikora ite', 'publier une demande', 'comment ca marche', 'trouver quelqu', 'trouver un artisan'],
    q: ['How do I ask for help?', 'Nabona umukozi nte?', 'Comment demander de l’aide ?'],
    a: ['Say what you need done in your own words, write what you would like to pay and set the place. People nearby send you their offers, and you choose who comes.', 'Vuga icyo ukeneye gukorerwa mu magambo yawe, wandike icyo wifuza kwishyura, ushyireho n’ahantu. Abantu bari hafi bakoherereza ibiciro, ugahitamo uza.', 'Dites ce qu’il vous faut avec vos mots, écrivez le prix que vous aimeriez payer et indiquez le lieu. Des personnes proches envoient leurs offres, et vous choisissez.'] },
  { id: 'price', group: 'client', to: 'new', words: ['how much', 'price', 'what does a', 'expensive', 'cheap', 'angahe', 'igiciro', 'amafaranga angahe', 'combien', 'prix', 'tarif'],
    q: ['How much will the work cost?', 'Akazi kazatwara angahe?', 'Combien coûtera le travail ?'],
    a: ['We cannot promise a price. You write what feels fair, workers accept it or send their own, and nothing is agreed until you accept an offer. A photo helps them name a fair price.', 'Ntidushobora kwizeza igiciro. Wandika icyo ubona gikwiye, abakozi bakacyemera cyangwa bagatanga icyabo. Nta cyo muba mwemeranyije utaremera igiciro. Ifoto ibafasha gutanga igiciro gikwiye.', 'Nous ne pouvons pas promettre un prix. Vous écrivez ce qui vous paraît juste, les artisans l’acceptent ou proposent le leur, et rien n’est convenu avant votre accord. Une photo les aide.'] },
  { id: 'free', group: 'client', words: ['is it free', 'pay pointme', 'cost to ask', 'commission', 'ni ubuntu', 'kwishyura pointme', 'est-ce gratuit', 'gratuit', 'payer pointme'],
    q: ['Does it cost anything to ask for help?', 'Gushaka umukozi birishyurwa?', 'Demander de l’aide est-il payant ?'],
    a: ['No. Clients never pay PointMe. You pay the worker the price you agreed, in cash or with Mobile Money.', 'Oya. Umukiriya ntajya yishyura PointMe. Wishyura umukozi igiciro mwumvikanye, mu ntoki cyangwa kuri Mobile Money.', 'Non. Les clients ne paient jamais PointMe. Vous payez à l’artisan le prix convenu, en espèces ou par Mobile Money.'] },
  { id: 'address', group: 'client', to: 'privacy', words: ['who sees', 'my address', 'my number', 'my phone number', 'my location', 'exact place', 'phone number', 'ni nde ubona', 'aho ntuye', 'nimero yanjye', 'nimero ya', 'aho ndi', 'qui voit', 'mon adresse', 'mon numero', 'ma position', 'numero de'],
    q: ['Who sees my address and phone number?', 'Ni nde ubona aho ntuye na nimero yanjye?', 'Qui voit mon adresse et mon numéro ?'],
    a: ['Only the worker you accept, and only until the job ends. Everyone else sees your area. You see the worker’s number in the job once you have agreed.', 'Umukozi wemeye wenyine, kandi kugeza akazi karangiye. Abandi babona agace gusa. Nimero y’umukozi uyibona mu kazi iyo mumaze kwemeranya.', 'Seulement l’artisan accepté, et jusqu’à la fin du travail. Les autres ne voient que votre quartier. Vous voyez le numéro de l’artisan dans la demande une fois d’accord.'] },
  { id: 'day', group: 'client', to: 'new', words: ['choose a day', 'schedule', 'tomorrow', 'next week', 'later', 'guhitamo umunsi', 'ejo', 'choisir un jour', 'demain', 'plus tard', 'reserver'],
    q: ['Can I choose a day?', 'Nshobora guhitamo umunsi?', 'Puis-je choisir un jour ?'],
    a: ['Yes. Under When, pick Choose a day and set a time up to 7 days ahead. Workers can answer until that moment, and we remind you both before it starts.', 'Yego. Ahanditse “Ryari”, kanda “Hitamo umunsi”, ushyireho n’isaha, bitarenze iminsi 7. Abakozi bashobora gusubiza kugeza icyo gihe, kandi tubibutsa mwembi mbere y’uko akazi gatangira.', 'Oui. Sous Quand, choisissez Choisir un jour, puis une heure dans les 7 jours. Les artisans peuvent répondre jusque-là, et nous vous le rappelons à tous les deux avant le début.'] },
  { id: 'again', group: 'client', to: 'jobs', words: ['same worker', 'ask again', 'save a worker', 'saved worker', 'favourite', 'umukozi umwe', 'kongera gusaba', 'meme artisan', 'redemander'],
    q: ['Can I ask for the same worker again?', 'Nshobora kongera gusaba umukozi umwe?', 'Puis-je redemander le même artisan ?'],
    a: ['Yes. Open their profile and save them, or press Ask again after a finished job. They get your request first.', 'Yego. Fungura umwirondoro we umubike, cyangwa ukande Ongera usabe akazi karangiye. Ni we ubanza kubona icyo usaba.', 'Oui. Gardez-le depuis son profil, ou touchez Redemander après un travail terminé. Il reçoit votre demande en premier.'] },
  { id: 'silence', group: 'client', to: 'jobs', words: ['nobody answered', 'no one answered', 'no offers', 'no answer', 'no reply', 'nta wansubije', 'nta wasubije', 'nta biciro', 'personne n', 'pas de reponse', 'aucune offre'],
    q: ['Nobody answered. What now?', 'Nta wansubije. Nkore iki?', 'Personne n’a répondu. Que faire ?'],
    a: ['Post it again with a higher price or more time. A photo helps workers decide.', 'Ongera ukohereze wongereye igiciro cyangwa igihe. Ifoto ifasha abakozi guhitamo.', 'Publiez à nouveau avec un prix plus élevé ou plus de temps. Une photo aide les artisans à décider.'] },
  { id: 'cancel', group: 'client', to: 'jobs', words: ['cancel', 'change my job', 'edit my job', 'guhagarika akazi', 'guhindura akazi', 'kureka akazi', 'annuler', 'modifier ma demande'],
    q: ['How do I cancel a job?', 'Nahagarika akazi nte?', 'Comment annuler une demande ?'],
    a: ['Open the job and press Cancel job. I cannot do it for you. To change the words or the price, cancel it and post it again.', 'Fungura akazi ukande Hagarika akazi. Sinshobora kubigukorera. Niba ushaka guhindura amagambo cyangwa igiciro, gahagarike wongere ukohereze.', 'Ouvrez la demande et touchez Annuler. Je ne peux pas le faire à votre place. Pour changer le texte ou le prix, annulez puis publiez à nouveau.'] },
  { id: 'voice', group: 'client', to: 'new', words: ['voice', 'speak', 'record a', 'cannot write', 'ijwi', 'kuvuga', 'gufata ijwi', 'vocal', 'parler', 'enregistrer'],
    q: ['Can I speak instead of writing?', 'Nshobora kuvuga aho kwandika?', 'Puis-je parler au lieu d’écrire ?'],
    a: ['Yes. Press Record a voice note and talk for up to a minute. Workers nearby can listen until you choose one, so do not say your address or phone number.', 'Yego. Kanda Fata ijwi uvuge igihe kitarenze umunota. Abakozi bari hafi bashobora kuryumva kugeza uhisemo umwe, ntuvuge aho utuye cyangwa nimero ya telefone.', 'Oui. Touchez Enregistrer une note vocale et parlez une minute au plus. Les artisans proches peuvent l’écouter jusqu’à votre choix : ne dites ni adresse ni numéro de téléphone.'] },
  { id: 'start', group: 'worker', to: 'worker', words: ['want to work', 'become a worker', 'offer my skills', 'get jobs', 'find work', 'earn', 'gushaka akazi', 'gukora akazi', 'ndashaka gukora', 'kubona akazi', 'travailler avec', 'devenir artisan', 'trouver du travail', 'proposer mes services'],
    q: ['How do I get work?', 'Nabona akazi nte?', 'Comment trouver du travail ?'],
    a: ['Make a worker profile: what you do, where you start from and how far you travel. We tell you about jobs that match, and you send your price.', 'Kora umwirondoro w’umukozi: ibyo ukora, aho utangirira n’intera ugeraho. Tukumenyesha akazi kajyanye na byo, ukohereza igiciro cyawe.', 'Créez un profil d’artisan : ce que vous faites, votre point de départ et la distance. Nous vous signalons les travaux adaptés, et vous envoyez votre prix.'] },
  { id: 'plan', group: 'worker', to: 'plan', words: ['subscription', 'my plan', 'a plan', 'cost to work', 'free jobs', 'does it cost workers', 'ifatabuguzi', 'umugabane', 'forfait', 'abonnement'],
    q: ['What does it cost to work?', 'Gukora bisaba angahe?', 'Combien ça coûte pour travailler ?'],
    a: ['Your first two finished jobs are free. After that you need an active plan to send new offers. PointMe takes no part of your pay.', 'Imirimo ibiri ya mbere urangije ni ubuntu. Nyuma yaho ukenera ifatabuguzi kugira ngo wohereze ibiciro bishya. PointMe nta cyo ikura ku mafaranga ukorera.', 'Vos deux premiers travaux terminés sont gratuits. Ensuite, un forfait actif est nécessaire pour envoyer de nouvelles offres. PointMe ne prend rien sur votre paie.'] },
  { id: 'planEnds', group: 'worker', to: 'work', words: ['plan ends', 'plan expired', 'ifatabuguzi rirangiye', 'forfait se termine', 'forfait expire'],
    q: ['What if my plan ends during a job?', 'Ifatabuguzi rirangiye nkiri mu kazi?', 'Et si mon forfait se termine pendant un travail ?'],
    a: ['You can always finish a job you already have.', 'Buri gihe ushobora kurangiza akazi usanganywe.', 'Vous pouvez toujours finir un travail en cours.'] },
  { id: 'id', group: 'worker', to: 'worker', words: ['id check', 'id checked', 'verify', 'verified', 'licence', 'license', 'indangamuntu', 'uruhushya', 'piece d\'identite', 'verifier mon identite', 'identite'],
    q: ['How do I get my ID or licence checked?', 'Indangamuntu cyangwa uruhushya birebwa bite?', 'Comment faire vérifier mon identité ou ma licence ?'],
    a: ['Meet PointMe staff in person with your ID, and your licence if the work needs one. We record that we saw it. We do not keep a copy or the number.', 'Hura n’itsinda rya PointMe imbonankubone witwaje indangamuntu, n’uruhushya niba akazi karusaba. Twandika ko twabibonye. Ntitubika kopi cyangwa nimero.', 'Rencontrez l’équipe PointMe avec votre pièce d’identité, et votre licence si le travail l’exige. Nous notons l’avoir vue. Nous ne gardons ni copie ni numéro.'] },
  { id: 'level', group: 'worker', to: 'work', words: ['higher level', 'my level', 'next level', 'urwego', 'niveau superieur', 'mon niveau'],
    q: ['How do I reach a higher level?', 'Nagera ku rwego rwisumbuye nte?', 'Comment atteindre un niveau supérieur ?'],
    a: ['Finish jobs, earn good reviews and have your ID checked. Days off never lower your level.', 'Rangiza imirimo, ubone ibitekerezo byiza kandi indangamuntu irebwe. Iminsi y’ikiruhuko ntigabanya urwego.', 'Terminez des travaux, recevez de bons avis et faites vérifier votre identité. Les jours de repos ne font jamais baisser votre niveau.'] },
  { id: 'wrong', group: 'safety', to: 'jobs', words: ['went wrong', 'did not come', 'complain', 'report', 'problem with', 'bad work', 'stole', 'scam', 'refund', 'ikibazo', 'ntiyaje', 'kurega', 'yanyibye', 'mal passe', 'pas venu', 'plainte', 'signaler', 'arnaque', 'rembours'],
    q: ['Something went wrong on a job', 'Habaye ikibazo ku kazi', 'Un travail s’est mal passé'],
    a: ['Open the job and press Get help. Our team reviews every report, and the job stays under review until we close it.', 'Fungura akazi ukande “Saba ubutabazi”. Itsinda rya PointMe risuzuma buri kibazo. Akazi karangira ari uko turangije kugisuzuma.', 'Ouvrez la demande et touchez Obtenir de l’aide. Notre équipe examine chaque signalement, et la demande reste en examen jusqu’à ce que nous la fermions.'] },
  { id: 'block', group: 'safety', to: 'settings', words: ['block someone', 'block a', 'block him', 'block her', 'annoying', 'stop someone', 'guhagarika umuntu', 'bloquer'],
    q: ['How do I block someone?', 'Nahagarika umuntu nte?', 'Comment bloquer quelqu’un ?'],
    a: ['Open their profile and press Block. You no longer see each other’s jobs or offers, and we do not tell them. Your list is in Settings.', 'Fungura umwirondoro we ukande Hagarika. Ntimuzongera kubonana akazi cyangwa ibiciro, kandi ntitubimubwira. Urutonde rwawe ruri mu Igenamiterere.', 'Ouvrez son profil et touchez Bloquer. Vous ne voyez plus vos demandes ni vos offres respectives, et nous ne le lui disons pas. Votre liste est dans Réglages.'] },
  { id: 'code', group: 'safety', to: 'signIn', words: ['code', 'sign in', 'log in', 'login', 'password', 'email did not', 'kwinjira', 'kode', 'ijambo banga', 'connexion', 'connecter', 'mot de passe'],
    q: ['The sign-in code did not arrive', 'Kode yo kwinjira ntiyaje', 'Le code de connexion n’est pas arrivé'],
    a: ['Look in your spam folder and check the address you typed. You can ask for a new code after a minute. Never share a code: PointMe will never ask for it.', 'Reba mu butumwa bwa spam, urebe niba imeyili wanditse ari yo. Ushobora gusaba kode nshya nyuma y’umunota. Ntugahe undi kode: PointMe ntizayikubaza.', 'Regardez dans vos courriers indésirables et vérifiez l’adresse. Vous pouvez demander un nouveau code après une minute. Ne partagez jamais un code : PointMe ne vous le demandera jamais.'] },
  { id: 'lost', group: 'safety', to: 'settings', words: ['lost my phone', 'lost phone', 'stolen phone', 'phone was stolen', 'sign out everywhere', 'hacked', 'natakaje telefone', 'telefone yibwe', 'telephone perdu', 'telephone vole', 'perdu mon telephone', 'pirate'],
    q: ['I lost my phone', 'Natakaje telefone yanjye', 'J’ai perdu mon téléphone'],
    a: ['Sign in on another phone or browser, open Settings and press Sign out everywhere else. The lost phone is signed out at once.', 'Injira ukoresheje indi telefone cyangwa mudasobwa, ufungure Igenamiterere ukande “Sohoka ahandi hose”. Telefone yatakaye ihita isohoka.', 'Connectez-vous depuis un autre téléphone ou navigateur, ouvrez Réglages et touchez Déconnecter partout ailleurs. Le téléphone perdu est déconnecté aussitôt.'] },
  { id: 'data', group: 'safety', to: 'privacy', words: ['my data', 'download my', 'privacy', 'amakuru yanjye', 'ubuzima bwite', 'mes donnees', 'confidentialite'],
    q: ['What do you know about me?', 'Muzi iki kuri njye?', 'Que savez-vous de moi ?'],
    a: ['Privacy and data shows who sees what, and lets you download everything we hold about you.', 'Ubuzima bwite n’amakuru herekana ubona iki, kandi ushobora kuhakurura amakuru yose tukubitseho.', 'Confidentialité et données montre qui voit quoi, et permet de télécharger tout ce que nous avons sur vous.'] },
  { id: 'delete', group: 'safety', to: 'privacy', words: ['delete', 'close my account', 'remove my account', 'gusiba konti', 'siba konti', 'supprimer', 'fermer mon compte'],
    q: ['How do I delete my account?', 'Nasiba konti nte?', 'Comment supprimer mon compte ?'],
    a: ['Open Privacy and data and press Delete account. Your name, phone number, messages, photos, voice notes and places are removed at once. I cannot do it for you.', 'Fungura Ubuzima bwite n’amakuru ukande Siba konti. Izina, telefone, ubutumwa, amafoto, amajwi n’ahantu bihita bisibwa. Sinshobora kubigukorera.', 'Ouvrez Confidentialité et données et touchez Supprimer le compte. Nom, téléphone, messages, photos, notes vocales et lieux sont effacés aussitôt. Je ne peux pas le faire à votre place.'] },
];

const COLUMN: Record<Locale, 0 | 1 | 2> = { en: 0, rw: 1, fr: 2 };
export const say = (locale: Locale, text: Text): string => text[COLUMN[locale]];
export const topic = (id: string): Topic | undefined => TOPICS.find((x) => x.id === id);
export const TOPIC_IDS = TOPICS.map((x) => x.id);
/** The buttons shown before anything is typed. */
export const FIRST_TOPICS = ['post', 'price', 'address', 'start', 'wrong', 'code'] as const;

const tidy = (s: string) => plain(s).replace(/[?!.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();

/** The answers whose question, answer or usual words hold every word typed. Nothing typed: all of them. */
export function topicsFor(text: string): Topic[] {
  const words = tidy(text).split(' ').filter(Boolean);
  return TOPICS.filter((x) => { const all = tidy([...x.q, ...x.a, ...x.words].join(' ')); return words.every((w) => all.includes(w)); });
}

/** `danger` goes first, whatever else matches. Nothing found means: say so, and give the support address. */
export interface Answer { danger: boolean; topic: Topic | null; service: CategoryId | null }
export function answerHelp(question: string): Answer {
  const text = tidy(question);
  const words = text.split(' ');
  // A phrase says most, then a whole word. A word that only starts the same ("blocked drain") says least, so a kind of work wins over it.
  const points = (w: string) => (w.includes(' ') ? (text.includes(w) ? 3 : 0) : words.includes(w) ? 2 : w.length > 3 && words.some((o) => o.startsWith(w)) ? 1 : 0);
  let best: Topic | null = null; let most = 0;
  for (const x of TOPICS) {
    const n = x.q.some((q) => tidy(q) === text) ? 99 : x.words.reduce((sum, w) => sum + points(w), 0);
    if (n > most) { best = x; most = n; }
  }
  const service = most < 2 ? searchServices(text).find((c) => c.id !== 'other')?.id ?? null : null;
  return { danger: hasDanger(question), topic: service ? null : best, service };
}
