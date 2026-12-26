import type { IconName, Locale } from '@pointme/shared';

/** Text used only on the public pages. Kinyarwanda and French are first drafts (docs/BLOCKERS.md, B6). */
export interface SiteText {
  lead: string; android: string; browser: string; how: string; workers: string; workersTitle: string; workersText: string; plans: string; ask: string;
  stepsTitle: string; steps: Array<[string, string]>; screens: string[]; safeTitle: string; safe: Array<[IconName, string, string]>;
  getTitle: string; getText: string; scan: string; install: string[]; installTitle: string; iphone: string; iphoneText: string; testBuild: string; size: string;
  search: string; go: string; post: string; faqTitle: string; faqAll: string; seoTitle: string; seo: string;
  services: string; people: string; company: string; deletion: string; startEarning: string; city: string;
}
export const site: Record<Locale, SiteText> = {
  en: {
    search: 'What do you need done?', go: 'Go', post: 'Post a job', faqTitle: 'Common questions', faqAll: 'See all help', seoTitle: 'PointMe: good hands, close by', seo: 'Find someone near you in Kigali for repairs, cleaning, laundry, moving, hair, phones and more. Agree the price together. Workers keep everything they earn.',
    lead: 'Tell us what you need done. Skilled people in your Kigali neighbourhood answer with a price, and you choose who comes.',
    android: 'Get the Android app', browser: 'Use it in the browser', how: 'How it works', workers: 'For workers',
    ask: 'What needs doing?', stepsTitle: 'From asked to done',
    steps: [['Say what you need', 'Write it the way you would text a friend, or say it. PointMe finds the kind of work.'], ['Choose who comes', 'Nearby workers send a price and an arrival time. You see their reviews and whether staff checked their ID.'], ['Pay them directly', 'Agree, get it done, and pay in cash or with Mobile Money. PointMe takes nothing from the job.']],
    screens: ['PointMe app showing the job form', 'PointMe app showing an offer from a nearby worker', 'PointMe app showing a matched worker, with call and chat'],
    workersTitle: 'Workers keep every franc', workersText: 'Your first two finished jobs are free. After that, a flat plan lets you send as many offers as you like.', plans: 'See plans', startEarning: 'Offer your skills',
    safeTitle: 'Your home stays private', safe: [['pin', 'Address hidden', 'People see your area only. The worker you choose gets the exact place.'], ['idCard', 'ID checked in person', 'Plumbing, cleaning and some other work needs a checked ID before anyone can send an offer. Electrical work needs a licence too.'], ['shield', 'Help on every job', 'Call 112 or report a problem from the job itself. Our team reviews every report.']],
    getTitle: 'PointMe on your phone', getText: 'Get told the moment an offer or a job comes in.', scan: 'Scan with your phone',
    installTitle: 'Install on Android', install: ['Tap the download button on your phone.', 'Open the file. If Android asks, allow installs from your browser.', 'Open PointMe and sign in with your email or Google.'],
    iphone: 'On an iPhone', iphoneText: 'The iPhone app is not in the App Store yet. PointMe works in Safari: open it, tap Share, then Add to Home Screen.',
    testBuild: 'This is a test version. It takes no real payments.', size: 'About 100 MB, Android 7 or newer',
    services: 'Services', people: 'Workers', company: 'PointMe', deletion: 'Delete your account', city: 'Made for Kigali',
  },
  rw: {
    search: 'Ni iki ukeneye ko gikorwa?', go: 'Komeza', post: 'Tanga akazi', faqTitle: 'Ibibazo bikunze kubazwa', faqAll: 'Reba ubufasha bwose', seoTitle: 'PointMe: amaboko meza, hafi yawe', seo: 'Shaka umuntu uri hafi yawe i Kigali: gusana, isuku, kumesa, kwimuka, umusatsi, telefoni n’ibindi. Mwumvikane igiciro. Umukozi atwara ibyo yinjije byose.',
    lead: 'Tubwire igikeneye gukorwa. Abahanga bo mu gace utuyemo i Kigali bagusubiza n’igiciro, ukihitiramo uza.',
    android: 'Shyiramo porogaramu ya Android', browser: 'Koresha urubuga', how: 'Uko bikora', workers: 'Abakozi',
    ask: 'Ni iki gikeneye gukorwa?', stepsTitle: 'Kuva ubisabye kugeza bikozwe',
    steps: [['Vuga icyo ukeneye', 'Cyandike nk’uko wakibwira inshuti, cyangwa ubivuge. PointMe ishaka ubwoko bw’akazi.'], ['Hitamo uza', 'Abakozi bari hafi bohereza igiciro n’igihe bazagerera aho. Ubona ibitekerezo n’uko indangamuntu yarebwe.'], ['Ishyura umukozi ako kanya', 'Mwumvikane, akazi gakorwe, wishyure mu ntoki cyangwa kuri Mobile Money. PointMe nta cyo ikuraho.']],
    screens: ['Porogaramu ya PointMe yerekana ifishi y’akazi', 'Porogaramu ya PointMe yerekana igiciro cy’umukozi uri hafi', 'Porogaramu ya PointMe yerekana umukozi wahisemo'],
    workersTitle: 'Umukozi atwara byose', workersText: 'Imirimo ibiri ya mbere urangije ni ubuntu. Nyuma yaho, ifatabuguzi rikwemerera kohereza ibiciro byose ushaka.', plans: 'Reba amafatabuguzi', startEarning: 'Tanga ubumenyi bwawe',
    safeTitle: 'Urugo rwawe ruguma ari ibanga', safe: [['pin', 'Aho utuye harahishwa', 'Abantu babona agace gusa. Umukozi wahisemo ni we uhabwa ahantu nyakuri.'], ['idCard', 'Indangamuntu irebwa imbonankubone', 'Amazi, isuku n’indi mirimo imwe bisaba indangamuntu yarebwe. Amashanyarazi asaba n’uruhushya.'], ['shield', 'Ubufasha kuri buri kazi', 'Hamagara 112 cyangwa utumenyeshe ikibazo uhereye ku kazi. Dusuzuma buri raporo.']],
    getTitle: 'PointMe kuri telefone yawe', getText: 'Menyeshwa ako kanya iyo haje igiciro cyangwa akazi.', scan: 'Sikana ukoresheje telefone',
    installTitle: 'Uko uyishyira kuri Android', install: ['Kanda buto yo gukurura uri kuri telefone.', 'Fungura dosiye. Android nibikubaza, wemere gushyiramo ibivuye muri mushakisha yawe.', 'Fungura PointMe winjire ukoresheje imeyili cyangwa Google.'],
    iphone: 'Kuri iPhone', iphoneText: 'Porogaramu ya iPhone ntiragera muri App Store. PointMe ikora muri Safari: yifungure, kanda Share, hanyuma Add to Home Screen.',
    testBuild: 'Iyi ni verisiyo y’igerageza. Nta kwishyura nyako.', size: 'Hafi MB 100, Android 7 cyangwa hejuru',
    services: 'Serivisi', people: 'Abakozi', company: 'PointMe', deletion: 'Siba konti yawe', city: 'Yakorewe Kigali',
  },
  fr: {
    search: 'De quoi avez-vous besoin ?', go: 'Continuer', post: 'Publier une demande', faqTitle: 'Questions fréquentes', faqAll: 'Voir toute l’aide', seoTitle: 'PointMe : de bonnes mains, tout près', seo: 'Trouvez quelqu’un près de chez vous à Kigali : réparations, ménage, linge, déménagement, coiffure, téléphones et plus. Convenez du prix ensemble. L’artisan garde tout ce qu’il gagne.',
    lead: 'Dites-nous ce qu’il vous faut. Des artisans de votre quartier à Kigali répondent avec un prix, et vous choisissez qui vient.',
    android: 'Installer l’app Android', browser: 'Utiliser dans le navigateur', how: 'Comment ça marche', workers: 'Pour les artisans',
    ask: 'Que faut-il faire ?', stepsTitle: 'De la demande au travail fait',
    steps: [['Dites ce qu’il vous faut', 'Écrivez comme à un ami, ou dites-le. PointMe trouve le type de travail.'], ['Choisissez qui vient', 'Les artisans proches envoient un prix et une heure d’arrivée. Vous voyez leurs avis et si leur identité a été vérifiée.'], ['Payez-les directement', 'Mettez-vous d’accord, faites faire le travail, payez en espèces ou par Mobile Money. PointMe ne prend rien.']],
    screens: ['L’app PointMe avec la demande', 'L’app PointMe avec l’offre d’un artisan proche', 'L’app PointMe avec l’artisan choisi, appel et discussion'],
    workersTitle: 'L’artisan garde tout', workersText: 'Vos deux premiers travaux terminés sont gratuits. Ensuite, un forfait fixe permet d’envoyer autant d’offres que vous voulez.', plans: 'Voir les forfaits', startEarning: 'Proposer vos compétences',
    safeTitle: 'Votre adresse reste privée', safe: [['pin', 'Adresse masquée', 'Les autres ne voient que votre quartier. L’artisan choisi reçoit le lieu exact.'], ['idCard', 'Identité vérifiée en personne', 'La plomberie, le ménage et d’autres travaux exigent une identité vérifiée avant toute offre. L’électricité exige aussi une licence.'], ['shield', 'De l’aide sur chaque demande', 'Appelez le 112 ou signalez un problème depuis la demande. Notre équipe examine chaque signalement.']],
    getTitle: 'PointMe sur votre téléphone', getText: 'Soyez prévenu dès qu’une offre ou un travail arrive.', scan: 'Scannez avec votre téléphone',
    installTitle: 'Installer sur Android', install: ['Touchez le bouton de téléchargement sur votre téléphone.', 'Ouvrez le fichier. Si Android le demande, autorisez l’installation depuis votre navigateur.', 'Ouvrez PointMe et connectez-vous avec votre e-mail ou Google.'],
    iphone: 'Sur iPhone', iphoneText: 'L’app iPhone n’est pas encore dans l’App Store. PointMe fonctionne dans Safari : ouvrez-le, touchez Partager, puis Sur l’écran d’accueil.',
    testBuild: 'Ceci est une version de test. Aucun paiement réel.', size: 'Environ 100 Mo, Android 7 ou plus récent',
    services: 'Services', people: 'Artisans', company: 'PointMe', deletion: 'Supprimer votre compte', city: 'Conçu pour Kigali',
  },
};
