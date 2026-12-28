import { hasDanger } from './domain.js';
import { followUp, nearly, ruleScores } from './help-rules.js';
import { searchServices, plain, type CategoryId } from './catalog.js';
import type { Locale } from './i18n.js';
import type { MessageKey } from './i18n.js';
import type { SupportTopic } from './schemas.js';

/**
 * Every help answer, in one place. The Help page shows them all, and the assistant in both apps picks one.
 * The assistant runs on the person's own device: it costs nothing, works offline, and no question leaves the phone.
 * It can only say what is written here, so it can never promise a price, show someone's details or change a job.
 * Kinyarwanda and French are first drafts (docs/BLOCKERS.md, B6). Order: English, Kinyarwanda, French.
 */
type Text = readonly [string, string, string];
/** A screen an answer can open. Each app knows its own address for it. */
export type Place = 'app' | 'requests' | 'verify' | 'details' | 'new' | 'jobs' | 'work' | 'worker' | 'profile' | 'settings' | 'privacy' | 'plan' | 'gold' | 'signIn';
export const PLACE_LABEL: Record<Place, MessageKey> = { app: 'getApp', requests: 'myRequests', verify: 'getVerified', details: 'pfTitle', new: 'postJob', jobs: 'yourJobs', work: 'jobsNear', worker: 'workerProfile', profile: 'editProfile', settings: 'settings', privacy: 'privacyData', plan: 'plan', gold: 'gold', signIn: 'signIn' };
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
  { id: 'what', group: 'client', to: 'new', words: ['what is pointme', 'pointme ni iki', 'que fait pointme'],
    q: ['What is PointMe?', 'PointMe ni iki?', 'Qu’est-ce que PointMe ?'],
    a: ['PointMe helps you find a worker near you in Kigali. You say what you need, workers send their price, and you choose who comes.', 'PointMe igufasha kubona umukozi uri hafi yawe i Kigali. Uvuga icyo ukeneye, abakozi bakohereza ibiciro, ugahitamo uza.', 'PointMe vous aide à trouver un artisan près de chez vous à Kigali. Vous dites ce qu’il vous faut, les artisans envoient leur prix, et vous choisissez qui vient.'] },
  { id: 'post', group: 'client', to: 'new', words: ['post a job', 'ask for help', 'how does it work', 'how it works', 'find a worker', 'find someone', 'get started', 'gutanga akazi', 'gusaba ubufasha', 'gushaka umukozi', 'bikora bite', 'ikora ite', 'publier une demande', 'comment ca marche', 'trouver quelqu', 'trouver un artisan'],
    q: ['How do I ask for help?', 'Nabona umukozi nte?', 'Comment demander de l’aide ?'],
    a: ['Say what you need done in your own words, write what you would like to pay and set the place. People nearby send you their offers, and you choose who comes.', 'Vuga icyo ukeneye gukorerwa mu magambo yawe, wandike icyo wifuza kwishyura, ushyireho n’ahantu. Abantu bari hafi bakoherereza ibiciro, ugahitamo uza.', 'Dites ce qu’il vous faut avec vos mots, écrivez le prix que vous aimeriez payer et indiquez le lieu. Des personnes proches envoient leurs offres, et vous choisissez.'] },
  { id: 'price', group: 'client', to: 'new', words: ['how much', 'price', 'what does a', 'expensive', 'cheap', 'angahe', 'igiciro', 'amafaranga angahe', 'combien', 'prix', 'tarif'],
    q: ['How much will the work cost?', 'Akazi kazatwara angahe?', 'Combien coûtera le travail ?'],
    a: ['We cannot promise a price. You write what feels fair, workers accept it or send their own, and nothing is agreed until you accept an offer. A photo helps them name a fair price.', 'Ntidushobora kwizeza igiciro. Wandika icyo ubona gikwiye, abakozi bakacyemera cyangwa bagatanga icyabo. Nta cyo muba mwemeranyije utaremera igiciro. Ifoto ibafasha gutanga igiciro gikwiye.', 'Nous ne pouvons pas promettre un prix. Vous écrivez ce qui vous paraît juste, les artisans l’acceptent ou proposent le leur, et rien n’est convenu avant votre accord. Une photo les aide.'] },
  { id: 'free', group: 'client', words: ['is it free', 'pay pointme', 'cost to ask', 'commission', 'ni ubuntu', 'kwishyura pointme', 'est-ce gratuit', 'gratuit', 'payer pointme'],
    q: ['Does it cost anything to ask for help?', 'Gushaka umukozi birishyurwa?', 'Demander de l’aide est-il payant ?'],
    a: ['No. Asking for help is always free. You pay the worker the price you agreed, in cash or with Mobile Money.', 'Oya. Gushaka umukozi ni ubuntu buri gihe. Wishyura umukozi igiciro mwumvikanye, mu ntoki cyangwa kuri Mobile Money.', 'Non. Demander de l’aide est toujours gratuit. Vous payez à l’artisan le prix convenu, en espèces ou par Mobile Money.'] },
  { id: 'address', group: 'client', to: 'privacy', words: ['who sees', 'my address', 'my number', 'my phone number', 'my location', 'exact place', 'phone number', 'ni nde ubona', 'aho ntuye', 'nimero yanjye', 'nimero ya', 'aho ndi', 'qui voit', 'mon adresse', 'mon numero', 'ma position', 'numero de'],
    q: ['Who sees my address and phone number?', 'Ni nde ubona aho ntuye na nimero yanjye?', 'Qui voit mon adresse et mon numéro ?'],
    a: ['Only the worker you accept, and only until the job ends. Everyone else sees your area. You see the worker’s number in the job once you have agreed.', 'Umukozi wemeye wenyine, kandi kugeza akazi karangiye. Abandi babona agace gusa. Nimero y’umukozi uyibona mu kazi iyo mumaze kwemeranya.', 'Seulement l’artisan accepté, et jusqu’à la fin du travail. Les autres ne voient que votre quartier. Vous voyez le numéro de l’artisan dans la demande une fois d’accord.'] },
  { id: 'safe', group: 'client', words: ['is it safe', 'can i trust', 'umutekano wanjye', 'puis-je faire confiance'],
    q: ['Is it safe?', 'Ese bifite umutekano?', 'Est-ce sûr ?'],
    a: ['Before you choose, look at the worker’s reviews, finished jobs and checks. For work such as plumbing and electricity, our staff must first see their ID. A check does not promise that all goes well, so it is better not to be alone at home.', 'Mbere yo guhitamo, reba ibitekerezo, imirimo yarangije n’ibyarebwe. Ku mirimo nk’amazi n’amashanyarazi, itsinda rya PointMe ribanza kureba indangamuntu. Ibyo ntibyizeza ko byose bizagenda neza, ni byiza kutaba uri wenyine mu rugo.', 'Avant de choisir, regardez les avis, les travaux terminés et les vérifications. Pour la plomberie ou l’électricité, notre équipe doit d’abord voir la pièce d’identité. Cela ne garantit pas que tout ira bien : mieux vaut ne pas être seul à la maison.'] },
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
  { id: 'noJobs', group: 'worker', to: 'worker', words: ['no jobs near', 'nta kazi kari hafi', 'aucun travail pres'],
    q: ['Why do I see no jobs?', 'Kuki nta kazi mbona?', 'Pourquoi je ne vois aucun travail ?'],
    a: ['You see jobs that match your skills and distance. Add more kinds of work or a longer distance. Some jobs open only after your ID check.', 'Ubona akazi kajyanye n’ibyo uzi gukora n’intera wahisemo. Ongeraho indi mirimo cyangwa intera ndende. Hari akazi ubona ari uko indangamuntu yawe imaze kurebwa.', 'Vous voyez les travaux qui correspondent à vos compétences et à votre distance. Ajoutez des types de travail ou une distance plus longue. Certains s’ouvrent seulement après la vérification d’identité.'] },
  { id: 'offer', group: 'worker', to: 'work', words: ['send an offer', 'my offer', 'send my price', 'kohereza igiciro', 'envoyer une offre', 'mon offre'],
    q: ['How do I send my price?', 'Nohereza igiciro cyanjye nte?', 'Comment envoyer mon prix ?'],
    a: ['Open a job near you, write your price and press Send offer. To change it, send a new price before the client chooses.', 'Fungura akazi kari hafi yawe, wandike igiciro cyawe ukande “Ohereza igiciro”. Niba ushaka kugihindura, ohereza ikindi mbere y’uko umukiriya ahitamo.', 'Ouvrez un travail près de vous, écrivez votre prix et touchez Envoyer l’offre. Pour le changer, envoyez un nouveau prix avant que le client choisisse.'] },
  { id: 'unpaid', group: 'worker', to: 'jobs', words: ['did not pay me', 'refused to pay', 'yanze kunyishyura', 'pas paye'],
    q: ['The client did not pay me', 'Umukiriya ntiyanyishyuye', 'Le client ne m’a pas payé'],
    a: ['I am sorry. Open the job and press Get help. Our team hears both of you. The client pays you directly, so PointMe does not hold that money.', 'Ihangane. Fungura akazi ukande “Saba ubufasha”. Itsinda rya PointMe ryumva impande zombi. Umukiriya akwishyura ubwe, ni yo mpamvu PointMe itabika ayo mafaranga.', 'Je suis désolé. Ouvrez la demande et touchez Demander de l’aide. Notre équipe écoute les deux personnes. Le client vous paie directement : PointMe ne garde pas cet argent.'] },
  { id: 'payFail', group: 'worker', to: 'plan', words: ['payment failed', 'plan not active', 'kwishyura byanze', 'paiement echoue'],
    q: ['I paid, but my plan is not active', 'Narishyuye ariko ifatabuguzi ntirikora', 'J’ai payé, mais mon forfait n’est pas actif'],
    a: ['Do not pay again yet. The plan starts as soon as Mobile Money confirms, which can take a few minutes. If it still does not start, write to us and we check the payment.', 'Ntiwongere kwishyura ubu. Ifatabuguzi ritangira Mobile Money imaze kubyemeza, bishobora gufata iminota mike. Niba ridatangiye, twandikire turebe uko kwishyura byagenze.', 'Ne payez pas encore une fois. Le forfait commence dès que Mobile Money confirme, ce qui peut prendre quelques minutes. S’il ne commence pas, écrivez-nous et nous vérifions le paiement.'] },
  { id: 'plan', group: 'worker', to: 'plan', words: ['subscription', 'my plan', 'a plan', 'cost to work', 'free jobs', 'does it cost workers', 'ifatabuguzi', 'umugabane', 'forfait', 'abonnement'],
    q: ['What does it cost to work?', 'Gukora bisaba angahe?', 'Combien ça coûte pour travailler ?'],
    a: ['Your first two finished jobs are free. After that you need an active plan to send new offers. PointMe takes no part of your pay.', 'Imirimo ibiri ya mbere urangije ni ubuntu. Nyuma yaho ukenera ifatabuguzi kugira ngo wohereze ibiciro bishya. PointMe nta cyo ikura ku mafaranga ukorera.', 'Vos deux premiers travaux terminés sont gratuits. Ensuite, un forfait actif est nécessaire pour envoyer de nouvelles offres. PointMe ne prend rien sur votre paie.'] },
  { id: 'gold', group: 'client', to: 'gold', words: ['gold', 'pointme gold', 'gold member', 'golden badge', 'gold badge', 'membre gold', 'badge gold', 'ikirango cya gold'],
    q: ['What is PointMe Gold?', 'PointMe Gold ni iki?', 'Qu’est-ce que PointMe Gold ?'],
    a: ['An optional membership for one month at a time. Support answers you sooner, and workers also get everything in the monthly plan and earlier alerts for new jobs. The Gold badge only shows that a person pays. It is not an ID check.', 'Ni ubunyamuryango budahatirwa, wishyura ukwezi kumwe kumwe. Ubufasha bugusubiza vuba, kandi abakozi babona ibyo mu ifatabuguzi ry’ukwezi byose n’ubutumwa bw’akazi gashya mbere y’abandi. Ikirango cya Gold cyerekana gusa ko umuntu yishyura. Ntikivuze ko indangamuntu yarebwe.', 'Une adhésion facultative, un mois à la fois. L’assistance vous répond plus vite, et les artisans ont aussi tout le forfait mensuel et les alertes de nouveaux travaux plus tôt. Le badge Gold montre seulement que la personne paie. Ce n’est pas une vérification d’identité.'] },
  { id: 'planEnds', group: 'worker', to: 'work', words: ['plan ends', 'plan expired', 'ifatabuguzi rirangiye', 'forfait se termine', 'forfait expire'],
    q: ['What if my plan ends during a job?', 'Ifatabuguzi rirangiye nkiri mu kazi?', 'Et si mon forfait se termine pendant un travail ?'],
    a: ['You can always finish a job you already have.', 'Buri gihe ushobora kurangiza akazi usanganywe.', 'Vous pouvez toujours finir un travail en cours.'] },
  { id: 'id', group: 'worker', to: 'verify', words: ['id check', 'id checked', 'verify', 'verified', 'licence', 'license', 'indangamuntu', 'uruhushya', 'piece d\'identite', 'verifier mon identite', 'identite'],
    q: ['How do I get my ID or licence checked?', 'Indangamuntu cyangwa uruhushya birebwa bite?', 'Comment faire vérifier mon identité ou ma licence ?'],
    a: ['Open Get verified and ask for a time and a place. You meet PointMe staff with your ID, and your licence if the work needs one. We record that we saw it. We do not keep a copy or the number.', 'Fungura “Emeza umwirondoro wawe” usabe igihe n’ahantu. Uhura n’itsinda rya PointMe witwaje indangamuntu, n’uruhushya niba akazi karusaba. Twandika ko twabibonye. Ntitubika kopi cyangwa nimero.', 'Ouvrez Se faire vérifier et demandez un moment et un lieu. Vous rencontrez l’équipe PointMe avec votre pièce d’identité, et votre licence si le travail l’exige. Nous notons l’avoir vue. Nous ne gardons ni copie ni numéro.'] },
  { id: 'profile', group: 'worker', to: 'details', words: ['endorse', 'endorsement', 'my profile', 'work profile', 'experience', 'certificate', 'share my profile', 'ubuhamya', 'umwirondoro wanjye', 'impamyabumenyi', 'recommandation', 'mon profil', 'certificat'],
    q: ['How do I make my work profile stronger?', 'Nakomeza nte umwirondoro wanjye w’akazi?', 'Comment améliorer mon profil de travail ?'],
    a: ['Open Your work profile. Add your experience, skills and training, and send your private link to someone you worked for. You decide which endorsements appear.', 'Fungura “Umwirondoro wawe w’akazi”. Andika aho wakoze, ibyo uzi n’amahugurwa, wohereze umurongo wawe wihariye uwo wakoreye. Ni wowe uhitamo ubuhamya bugaragara.', 'Ouvrez « Votre profil de travail ». Ajoutez votre expérience, vos compétences et vos formations, puis envoyez votre lien privé à quelqu’un pour qui vous avez travaillé. Vous choisissez les recommandations affichées.'] },
  { id: 'level', group: 'worker', to: 'work', words: ['higher level', 'my level', 'next level', 'urwego', 'niveau superieur', 'mon niveau'],
    q: ['How do I reach a higher level?', 'Nagera ku rwego rwisumbuye nte?', 'Comment atteindre un niveau supérieur ?'],
    a: ['Finish jobs, earn good reviews and have your ID checked. Days off never lower your level.', 'Rangiza imirimo, ubone ibitekerezo byiza kandi indangamuntu irebwe. Iminsi y’ikiruhuko ntigabanya urwego.', 'Terminez des travaux, recevez de bons avis et faites vérifier votre identité. Les jours de repos ne font jamais baisser votre niveau.'] },
  { id: 'wrong', group: 'safety', to: 'jobs', words: ['went wrong', 'did not come', 'complain', 'report', 'problem with', 'bad work', 'stole', 'scam', 'ikibazo', 'ntiyaje', 'kurega', 'yanyibye', 'mal passe', 'pas venu', 'plainte', 'signaler', 'arnaque'],
    q: ['Something went wrong on a job', 'Habaye ikibazo ku kazi', 'Un travail s’est mal passé'],
    a: ['Open the job and press Get help. Our team reviews every report, and the job stays under review until we close it.', 'Fungura akazi ukande “Saba ubutabazi”. Itsinda rya PointMe risuzuma buri kibazo. Akazi karangira ari uko turangije kugisuzuma.', 'Ouvrez la demande et touchez Obtenir de l’aide. Notre équipe examine chaque signalement, et la demande reste en examen jusqu’à ce que nous la fermions.'] },
  { id: 'refund', group: 'safety', words: ['money back', 'refund', 'gusubizwa amafaranga', 'rembours'],
    q: ['Can I get my money back?', 'Nshobora gusubizwa amafaranga?', 'Puis-je récupérer mon argent ?'],
    a: ['I cannot promise that. You pay the worker directly, so PointMe does not hold that money. Tell us what happened, and our team looks at it.', 'Ibyo sinabyizeza. Wishyura umukozi ubwe, ni yo mpamvu PointMe itabika ayo mafaranga. Tubwire uko byagenze, itsinda rya PointMe ribisuzume.', 'Je ne peux pas le promettre. Vous payez l’artisan directement : PointMe ne garde pas cet argent. Dites-nous ce qui s’est passé, et notre équipe regarde.'] },
  { id: 'myRequest', group: 'safety', to: 'requests', words: ['my request', 'ubusabe bwanjye', 'ma demande a l\'assistance'],
    q: ['Where is the answer to my request?', 'Igisubizo cy’ubusabe bwanjye kiri he?', 'Où est la réponse à ma demande ?'],
    a: ['In My requests, in your account. Each request has a number, its status and our answers.', 'Kiri mu “Busabe bwanjye”, muri konti yawe. Buri busabe bufite nimero, aho bugeze n’ibisubizo byacu.', 'Dans Mes demandes, dans votre compte. Chaque demande a un numéro, un statut et nos réponses.'] },
  { id: 'suspended', group: 'safety', words: ['account suspended', 'konti yahagaritswe', 'compte suspendu'],
    q: ['Why is my account suspended?', 'Kuki konti yanjye yahagaritswe?', 'Pourquoi mon compte est-il suspendu ?'],
    a: ['Our team pauses an account when something must be looked at first. Write to us with the email address of your account. A person reads it and answers.', 'Itsinda rya PointMe rihagarika konti by’igihe gito iyo hari ibigomba kubanza gusuzumwa. Twandikire ukoresheje imeyili ya konti yawe. Umuntu arabisoma akagusubiza.', 'Notre équipe suspend un compte quand quelque chose doit d’abord être examiné. Écrivez-nous avec l’adresse e-mail de votre compte. Une personne lit et répond.'] },
  { id: 'myDetails', group: 'safety', to: 'profile', words: ['change my name', 'change my number', 'guhindura izina', 'changer mon nom'],
    q: ['How do I change my name or phone number?', 'Nahindura nte izina cyangwa nimero ya telefone?', 'Comment changer mon nom ou mon numéro ?'],
    a: ['Open Your profile, change it and press Save.', 'Fungura “Umwirondoro wawe”, ubihindure, ukande Bika.', 'Ouvrez Votre profil, modifiez et touchez Enregistrer.'] },
  { id: 'app', group: 'safety', to: 'app', words: ['download the app', 'install the app', 'gushyiramo porogaramu', 'telecharger l\'application'],
    q: ['Where do I get the app?', 'Porogaramu nayikura he?', 'Où trouver l’application ?'],
    a: ['The Android test app is on our Get the app page. It is not in Google Play or the App Store yet. On an iPhone, use the website.', 'Porogaramu y’igerageza ya Android iri ku rupapuro “Shyiramo porogaramu”. Ntiragera muri Google Play cyangwa App Store. Kuri iPhone, koresha urubuga.', 'L’application de test Android est sur la page Installer l’application. Elle n’est pas encore sur Google Play ni l’App Store. Sur iPhone, utilisez le site.'] },
  { id: 'block', group: 'safety', to: 'settings', words: ['block someone', 'block a', 'block him', 'block her', 'annoying', 'stop someone', 'guhagarika umuntu', 'bloquer'],
    q: ['How do I block someone?', 'Nahagarika umuntu nte?', 'Comment bloquer quelqu’un ?'],
    a: ['Open their profile and press Block. You no longer see each other’s jobs or offers, and we do not tell them. Your list is in Settings.', 'Fungura umwirondoro we ukande Hagarika. Ntimuzongera kubonana akazi cyangwa ibiciro, kandi ntitubimubwira. Urutonde rwawe ruri mu Igenamiterere.', 'Ouvrez son profil et touchez Bloquer. Vous ne voyez plus vos demandes ni vos offres respectives, et nous ne le lui disons pas. Votre liste est dans Réglages.'] },
  { id: 'code', group: 'safety', to: 'signIn', words: ['code', 'code did not', 'sign in', 'log in', 'login', 'email did not', 'kwinjira', 'kode', 'connexion', 'connecter'],
    q: ['The sign-in code did not arrive', 'Kode yo kwinjira ntiyaje', 'Le code de connexion n’est pas arrivé'],
    a: ['Look in your spam folder and check the address you typed. You can ask for a new code after a minute. Never share a code: PointMe will never ask for it.', 'Reba mu butumwa bwa spam, urebe niba imeyili wanditse ari yo. Ushobora gusaba kode nshya nyuma y’umunota. Ntugahe undi kode: PointMe ntizayikubaza.', 'Regardez dans vos courriers indésirables et vérifiez l’adresse. Vous pouvez demander un nouveau code après une minute. Ne partagez jamais un code : PointMe ne vous le demandera jamais.'] },
  { id: 'password', group: 'safety', to: 'signIn', words: ['password', 'forgot password', 'forgot my password', 'change password', 'reset password', 'new password', 'ijambobanga', 'ijambo banga', 'wibagiwe ijambobanga', 'nibagiwe ijambobanga', 'guhindura ijambobanga', 'mot de passe', 'mot de passe oublie', 'oublie mon mot de passe', 'changer mon mot de passe'],
    q: ['I forgot my password', 'Nibagiwe ijambobanga', 'J’ai oublié mon mot de passe'],
    a: ['Press Forgot password? on the sign-in page. We email you a code, then you choose a new one. You can also sign in with a code and no password. To change it, open Settings, How you sign in.', 'Kanda “Wibagiwe ijambobanga?” aho winjirira. Tukoherereza kode kuri imeyili, ugahitamo irindi. Ushobora no kwinjira ukoresheje kode gusa. Kurihindura, fungura Igenamiterere, Uko winjira.', 'Touchez « Mot de passe oublié ? » sur la page de connexion. Vous recevez un code par e-mail, puis vous en choisissez un nouveau. Vous pouvez aussi vous connecter avec un code seul. Pour le changer, ouvrez Réglages, Vos moyens de connexion.'] },
  { id: 'lost', group: 'safety', to: 'settings', words: ['lost my phone', 'lost phone', 'stolen phone', 'phone was stolen', 'sign out everywhere', 'hacked', 'natakaje telefone', 'telefone yibwe', 'telephone perdu', 'telephone vole', 'perdu mon telephone', 'pirate'],
    q: ['I lost my phone', 'Natakaje telefone yanjye', 'J’ai perdu mon téléphone'],
    a: ['Sign in on another phone or browser, open Settings and press Sign out everywhere else. The lost phone is signed out at once.', 'Injira ukoresheje indi telefone cyangwa mudasobwa, ufungure Igenamiterere ukande “Sohoka ahandi hose”. Telefone yatakaye ihita isohoka.', 'Connectez-vous depuis un autre téléphone ou navigateur, ouvrez Réglages et touchez Déconnecter partout ailleurs. Le téléphone perdu est déconnecté aussitôt.'] },
  { id: 'data', group: 'safety', to: 'privacy', words: ['my data', 'download my', 'privacy', 'amakuru yanjye', 'ubuzima bwite', 'mes donnees', 'confidentialite'],
    q: ['What do you know about me?', 'Muzi iki kuri njye?', 'Que savez-vous de moi ?'],
    a: ['Privacy and data shows who sees what, and lets you download everything we hold about you.', 'Ubuzima bwite n’amakuru herekana ubona iki, kandi ushobora kuhakurura amakuru yose tukubitseho.', 'Confidentialité et données montre qui voit quoi, et permet de télécharger tout ce que nous avons sur vous.'] },
  { id: 'done', group: 'client', to: 'jobs', words: ['finish a job', 'mark as done', 'job is finished', 'close a job', 'pay the worker', 'kurangiza akazi', 'akazi karangiye', 'kwishyura umukozi', 'terminer un travail', 'travail termine', 'payer l artisan', 'payer l\'artisan'],
    q: ['How do I finish and pay for a job?', 'Akazi karangira gute, kandi nishyura nte?', 'Comment terminer et payer un travail ?'],
    a: ['When the work is done, pay the worker directly, in cash or with Mobile Money. Then both of you open the job and press Mark as done. After that you can each leave a review.', 'Akazi karangiye, ishyura umukozi mu ntoki cyangwa kuri Mobile Money. Hanyuma mwembi mufungure akazi mukande “Emeza ko byarangiye”. Nyuma yaho buri wese ashobora gutanga igitekerezo.', 'Une fois le travail fini, payez l’artisan directement, en espèces ou par Mobile Money. Ensuite, ouvrez tous les deux la demande et touchez Marquer comme terminé. Chacun peut alors laisser un avis.'] },
  { id: 'review', group: 'client', to: 'jobs', words: ['review', 'rating', 'stars', 'gutanga igitekerezo', 'inyenyeri', 'avis', 'noter', 'etoiles'],
    q: ['How do reviews work?', 'Ibitekerezo bikora bite?', 'Comment fonctionnent les avis ?'],
    a: ['Only two people who finished a job together can review each other, once for each job. That is why every review on PointMe comes from real work.', 'Abantu babiri barangije akazi ni bo bonyine batanga igitekerezo umwe ku wundi, rimwe kuri buri kazi. Ni yo mpamvu buri gitekerezo kuri PointMe gituruka ku kazi nyako.', 'Seules deux personnes ayant terminé un travail ensemble peuvent s’évaluer, une fois par travail. Chaque avis sur PointMe vient donc d’un vrai travail.'] },
  { id: 'alerts', group: 'safety', to: 'settings', words: ['notification', 'alerts', 'turn off alerts', 'too many messages', 'imenyesha', 'kumenyeshwa', 'notifications', 'alertes'],
    q: ['How do I change my alerts?', 'Nahindura imenyesha nte?', 'Comment régler mes alertes ?'],
    a: ['Open Settings and choose which alerts reach your phone. The others still wait for you under Alerts. News about a job you agreed always reaches you.', 'Fungura Igenamiterere uhitemo imenyesha rigera kuri telefone yawe. Irindi rigutegereza ahanditse Imenyesha. Amakuru y’akazi mwumvikanyeho akugeraho buri gihe.', 'Ouvrez Réglages et choisissez les alertes que reçoit votre téléphone. Les autres vous attendent dans Alertes. Les nouvelles d’un travail convenu vous parviennent toujours.'] },
  { id: 'language', group: 'safety', to: 'settings', words: ['change language', 'language', 'kinyarwanda', 'english', 'french', 'ururimi', 'icyongereza', 'igifaransa', 'langue', 'francais', 'anglais'],
    q: ['How do I change the language?', 'Nahindura ururimi nte?', 'Comment changer de langue ?'],
    a: ['Open Settings and choose English, Kinyarwanda or French. Your alerts follow the same language.', 'Fungura Igenamiterere uhitemo Ikinyarwanda, Icyongereza cyangwa Igifaransa. N’imenyesha riza muri urwo rurimi.', 'Ouvrez Réglages et choisissez français, kinyarwanda ou anglais. Vos alertes suivent la même langue.'] },
  { id: 'where', group: 'client', words: ['which city', 'where do you work', 'outside kigali', 'kigali', 'musanze', 'huye', 'rubavu', 'other towns', 'mukorera he', 'umujyi', 'quelle ville', 'hors de kigali'],
    q: ['Where does PointMe work?', 'PointMe ikorera he?', 'Où PointMe est-il disponible ?'],
    a: ['Only in Kigali for now.', 'Muri Kigali gusa muri iki gihe.', 'Seulement à Kigali pour le moment.'] },
  { id: 'delete', group: 'safety', to: 'privacy', words: ['delete', 'close my account', 'remove my account', 'gusiba konti', 'siba konti', 'supprimer', 'fermer mon compte'],
    q: ['How do I delete my account?', 'Nasiba konti nte?', 'Comment supprimer mon compte ?'],
    a: ['Open Privacy and data and press Delete account. Your name, phone number, messages, photos, voice notes and places are removed at once. I cannot do it for you.', 'Fungura Ubuzima bwite n’amakuru ukande Siba konti. Izina, telefone, ubutumwa, amafoto, amajwi n’ahantu bihita bisibwa. Sinshobora kubigukorera.', 'Ouvrez Confidentialité et données et touchez Supprimer le compte. Nom, téléphone, messages, photos, notes vocales et lieux sont effacés aussitôt. Je ne peux pas le faire à votre place.'] },
];

export { complaintRequest, isComplaint, WISHES, type Complaint } from './complaint.js';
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
export interface Answer { danger: boolean; topic: Topic | null; service: CategoryId | null; /** Small talk, or the wish to speak to a person. */ talk?: Talk; /** Only when nothing was found: questions that come close. */ near?: Topic[] }
export type Talk = 'hello' | 'thanks' | 'who' | 'person';
const TALK: ReadonlyArray<readonly [Talk, readonly string[]]> = [
  ['who', ['who are you', 'what are you', 'are you a', 'are you human', 'are you real', 'robot', 'uri nde', 'uri umuntu', 'qui es tu', 'qui etes vous', 'es tu humain', 'etes vous humain']],
  ['person', ['to a person', 'real person', 'a human', 'an agent', 'customer care', 'customer service', 'support number', 'phone number of support', 'to someone', 'i can phone', 'i can call', 'call you', 'contact you', 'contact support', 'somebody from', 'someone from', 'speak with somebody', 'speak to somebody', 'your team', 'an operator', 'a human being', 'kuvugana n', 'navugana n', 'kubahamagara', 'nahamagara', 'guhamagaraho', 'nabahamagara', 'wo muri mwe', 'vugana n umuntu', 'umuntu nyawe', 'parler a quelqu', 'parler a une personne', 'vous contacter', 'vous appeler', 'je peux appeler', 'service client', 'un humain', 'de votre equipe', 'avec quelqu', 'un conseiller']],
  ['thanks', ['thanks', 'thank you', 'murakoze', 'urakoze', 'merci']],
  ['hello', ['hello', 'hi', 'hey', 'good morning', 'good evening', 'muraho', 'mwaramutse', 'mwiriwe', 'amakuru yawe', 'bonjour', 'bonsoir', 'salut']],
];
const talkOf = (text: string): Talk | undefined => { const flat = ` ${text.replaceAll('\'', ' ').replaceAll('’', ' ').replace(/\s+/g, ' ')} `; return TALK.find(([, words]) => words.some((w) => flat.includes(` ${w}${w.endsWith(' n') || w.endsWith('quelqu') ? '' : ' '}`)))?.[0]; };
/** Words in almost every sentence. They must not be taken for a kind of work. */
const SMALL = new Set(['the', 'and', 'can', 'for', 'app', 'you', 'how', 'was', 'not', 'any', 'get', 'has', 'have', 'here', 'want', 'work', 'with', 'from', 'this', 'that', 'does', 'did', 'person', 'someone', 'need', 'nkeneye', 'umuntu', 'akazi', 'nshaka', 'ndashaka', 'kuri', 'ariko', 'les', 'des', 'une', 'est', 'pour', 'dans', 'mon', 'mes', 'besoin', 'quelqu', 'quelqu\'un', 'veux', 'travail', 'faire']);
/** `last`: the answer just before, so that "how much?" can be understood. */
export function answerHelp(question: string, last?: Topic | null): Answer {
  const text = tidy(question);
  const words = text.split(' ');
  // A phrase says most, then a whole word. A word that only starts the same ("blocked drain") says least, so a kind of work wins over it.
  const points = (w: string) => (w.includes(' ') ? (text.includes(w) ? 3 : 0) : words.includes(w) ? 2 : w.length > 3 && words.some((o) => o.startsWith(w) || (w.length > 5 && o[0] === w[0] && nearly(o, w))) ? 1 : 0);
  const more = followUp(text, last?.group);
  if (more) return { danger: hasDanger(question), topic: topic(more)!, service: null };
  const rules = ruleScores(text);
  let best: Topic | null = null; let most = 0;
  for (const x of TOPICS) {
    const n = x.q.some((q) => tidy(q) === text) ? 99 : x.words.reduce((sum, w) => sum + points(w), 0) + 3 * (rules.best.get(x.id) ?? 0);
    if (n > most) { best = x; most = n; }
  }
  const service = most < 2 ? searchServices(words.filter((w) => !SMALL.has(w)).join(' ')).find((c) => c.id !== 'other')?.id ?? null : null;
  const said = talkOf(text);
  // Asking for a person is clear, even beside a word that also belongs to a topic.
  const talk = said === 'person' && most < 6 ? said : most < 2 && !service ? said : undefined;
  return { danger: hasDanger(question), topic: service || talk ? null : best, service: talk ? null : service, ...(talk ? { talk } : {}), ...(!talk && !service && !best && rules.near.length ? { near: rules.near.slice(0, 3).map((id) => topic(id)!) } : {}) };
}

/** Three questions that fit the page someone is on. */
export type HelpPage = 'client' | 'findWork' | 'work' | 'new' | 'job' | 'offer' | 'workerProfile' | 'alerts' | 'account' | 'settings' | 'privacy' | 'person' | 'requests';
const FOR_PAGE: Record<HelpPage, readonly [string, string, string]> = {
  client: ['post', 'price', 'silence'], findWork: ['start', 'id', 'where'], work: ['id', 'level', 'plan'], new: ['price', 'day', 'address'], job: ['silence', 'done', 'wrong'], offer: ['id', 'address', 'done'],
  workerProfile: ['start', 'id', 'level'], alerts: ['alerts', 'silence', 'again'], account: ['data', 'lost', 'language'], settings: ['alerts', 'block', 'lost'], privacy: ['address', 'data', 'delete'], person: ['again', 'review', 'block'], requests: ['wrong', 'data', 'lost'],
};
export const suggestFor = (page: HelpPage): Topic[] => FOR_PAGE[page].map((id) => topic(id)!);
/** What people usually ask next. Anything not named here is followed by a question of the same kind. */
const NEXT: Record<string, readonly string[]> = { what: ['post', 'start'], post: ['price', 'free'], price: ['free', 'done'], free: ['done', 'safe'], safe: ['address', 'id'], address: ['safe', 'block'], start: ['plan', 'id'], plan: ['start', 'planEnds'], id: ['noJobs', 'start'], noJobs: ['id', 'offer'], offer: ['plan', 'level'], unpaid: ['done', 'block'], payFail: ['plan', 'myRequest'], refund: ['wrong', 'myRequest'], wrong: ['block', 'myRequest'], done: ['review', 'wrong'], silence: ['price', 'again'], code: ['lost', 'myDetails'], suspended: ['myRequest', 'data'] };
/** One or two next questions: one beside a button that opens a page, otherwise two. */
export const relatedTo = (x: Topic, asked: readonly string[]): Topic[] => [...(NEXT[x.id] ?? []).map((id) => topic(id)!), ...TOPICS.filter((o) => o.group === x.group)].filter((o, i, all) => o.id !== x.id && !asked.includes(o.id) && all.indexOf(o) === i).slice(0, x.to ? 1 : 2);

/** What was said, for our team, when the person agrees to send it. The newest part, so it always fits in one request. */
export function conversationText(locale: Locale, turns: ReadonlyArray<{ asked: string; answer: Answer }>, max = 1200): string {
  const lines = turns.map(({ asked, answer }) => `- ${asked}\n  Pim: ${answer.topic ? say(locale, answer.topic.q) : answer.service ?? answer.talk ?? (answer.danger ? '112' : '?')}`);
  while (lines.length > 1 && lines.join('\n').length > max) lines.shift();
  return lines.join('\n').slice(-max);
}
/** What the request is about, from the last thing that was asked. */
export function supportTopicOf(turns: ReadonlyArray<{ answer: Answer }>): SupportTopic {
  if (turns.some((x) => x.answer.danger)) return 'safety';
  const id = turns.flatMap((x) => x.answer.topic?.id ?? []).at(-1) ?? '';
  if (id === 'code') return 'signin';
  if (id === 'plan' || id === 'planEnds') return 'payment';
  if (['lost', 'data', 'delete', 'language', 'alerts', 'id'].includes(id)) return 'account';
  return ['wrong', 'silence', 'cancel', 'done', 'again', 'review'].includes(id) ? 'job' : 'other';
}
