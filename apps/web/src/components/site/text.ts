import type { Locale } from '@pointme/shared';

/** Text used only on the public pages. Kinyarwanda and French are first drafts (docs/BLOCKERS.md, B6). */
export interface SiteText {
  search: string; go: string; lead: string; common: string; seoTitle: string; seo: string; services: string;
  stepsTitle: string; steps: Array<[string, string]>; screen: string; safeTitle: string; safe: string[];
  workTitle: string; workText: string; work: string; deletion: string; security: string;
  android: string; browser: string; getTitle: string; getText: string; scan: string; install: string[]; installTitle: string; iphone: string; iphoneText: string; testBuild: string; size: string;
}
export const site: Record<Locale, SiteText> = {
  en: {
    search: 'What do you need done?', go: 'Find', lead: 'Say what you need done, and workers nearby send you a price.', common: 'Common services', services: 'Services',
    seoTitle: 'PointMe: find a good worker near you', seo: 'Find someone near you in Kigali for repairs, cleaning, laundry, moving, hair, phones and more. Agree the price together. Workers keep everything they earn.',
    stepsTitle: 'How it works', screen: 'PointMe app describing a leaking kitchen pipe before it is sent',
    steps: [['Say what you need', 'Write it, or record your voice.'], ['Choose who comes', 'Compare prices, reviews and ID checks.'], ['Pay the worker', 'Cash or Mobile Money. PointMe takes nothing.']],
    safeTitle: 'Safe at your door', safe: ['Only the worker you choose sees your address.', 'We check IDs in person for work like plumbing and cleaning.', 'You can report a problem from any job.'],
    workTitle: 'Want to work?', workText: 'Your first two finished jobs are free. After that you pay a flat plan, and keep everything you earn.', work: 'Find work', deletion: 'Delete your account', security: 'Report a security problem',
    android: 'Get the Android app', browser: 'Use it in the browser', getTitle: 'PointMe on your phone', getText: 'Get told the moment an offer or a job comes in.', scan: 'Scan with your phone',
    installTitle: 'Install on Android', install: ['Tap the download button on your phone.', 'Open the file. If Android asks, allow installs from your browser.', 'Open PointMe and sign in with your email or Google.'],
    iphone: 'On an iPhone', iphoneText: 'The iPhone app is not in the App Store yet. PointMe works in Safari: open it, tap Share, then Add to Home Screen.', testBuild: 'This is a test version. It takes no real payments.', size: 'About 100 MB, Android 7 or newer',
  },
  rw: {
    search: 'Ukeneye iki?', go: 'Shaka', lead: 'Vuga icyo ukeneye, abakozi bari hafi yawe bakoherereze ibiciro.', common: 'Serivisi zikunze gukenerwa', services: 'Serivisi',
    seoTitle: 'PointMe: shaka umukozi mwiza, hafi yawe', seo: 'Shaka umuntu uri hafi yawe i Kigali: gusana, isuku, kumesa, kwimuka, gusuka no kogosha, telefone n’ibindi. Mwumvikane igiciro. Umukozi atwara ibyo yinjije byose.',
    stepsTitle: 'Uko bikora', screen: 'Porogaramu ya PointMe yerekana umuyoboro w’amazi uva mbere yo kohereza',
    steps: [['Vuga icyo ukeneye', 'Cyandike, cyangwa ufate ijwi.'], ['Hitamo uza', 'Gereranya ibiciro, ibitekerezo n’abo twarebye indangamuntu.'], ['Ishyura umukozi', 'Mu ntoki cyangwa kuri Mobile Money. PointMe nta cyo ikuraho.']],
    safeTitle: 'Umutekano iwawe', safe: ['Umukozi wahisemo ni we wenyine ubona aho utuye.', 'Tureba indangamuntu imbonankubone ku mirimo nko gusana amazi no gukora isuku.', 'Ushobora kutumenyesha ikibazo kuri buri kazi.'],
    workTitle: 'Urashaka akazi?', workText: 'Imirimo ibiri ya mbere urangije ni ubuntu. Nyuma yaho wishyura ifatabuguzi. Amafaranga yose ukoreye ni ayawe.', work: 'Shaka akazi', deletion: 'Siba konti yawe', security: 'Ikibazo cy’umutekano',
    android: 'Shyiramo porogaramu ya Android', browser: 'Koresha urubuga', getTitle: 'PointMe kuri telefone yawe', getText: 'Menyeshwa ako kanya iyo haje igiciro cyangwa akazi.', scan: 'Sikana ukoresheje telefone',
    installTitle: 'Uko uyishyira kuri Android', install: ['Ukoresheje telefone yawe, kanda buto yo gushyiramo porogaramu.', 'Fungura dosiye. Android nibikubaza, emera ko ishyirwamo.', 'Fungura PointMe winjire ukoresheje imeyili cyangwa Google.'],
    iphone: 'Kuri iPhone', iphoneText: 'Porogaramu ya iPhone ntiragera muri App Store. PointMe ikora muri Safari: yifungure, kanda Share, hanyuma Add to Home Screen.', testBuild: 'Iyi ni verisiyo y’igerageza. Nta mafaranga nyayo yishyurwa.', size: 'Hafi MB 100, Android 7 cyangwa hejuru',
  },
  fr: {
    search: 'De quoi avez-vous besoin ?', go: 'Trouver', lead: 'Dites ce qu’il vous faut, et des artisans proches vous envoient leur prix.', common: 'Services courants', services: 'Services',
    seoTitle: 'PointMe : trouvez un bon artisan près de chez vous', seo: 'Trouvez quelqu’un près de chez vous à Kigali : réparations, ménage, linge, déménagement, coiffure, téléphones et plus. Convenez du prix ensemble. L’artisan garde tout ce qu’il gagne.',
    stepsTitle: 'Comment ça marche', screen: 'L’app PointMe décrit une fuite dans la cuisine avant l’envoi',
    steps: [['Dites ce qu’il vous faut', 'Écrivez-le, ou enregistrez votre voix.'], ['Choisissez qui vient', 'Comparez les prix, les avis et les identités vérifiées.'], ['Payez l’artisan', 'En espèces ou par Mobile Money. PointMe ne prend rien.']],
    safeTitle: 'En sécurité chez vous', safe: ['Seul l’artisan choisi voit votre adresse.', 'Nous vérifions l’identité en personne pour la plomberie ou le ménage, par exemple.', 'Vous pouvez signaler un problème depuis chaque demande.'],
    workTitle: 'Vous cherchez du travail ?', workText: 'Vos deux premiers travaux terminés sont gratuits. Ensuite, un forfait fixe, et vous gardez tout ce que vous gagnez.', work: 'Trouver du travail', deletion: 'Supprimer votre compte', security: 'Signaler une faille',
    android: 'Installer l’app Android', browser: 'Utiliser dans le navigateur', getTitle: 'PointMe sur votre téléphone', getText: 'Soyez prévenu dès qu’une offre ou un travail arrive.', scan: 'Scannez avec votre téléphone',
    installTitle: 'Installer sur Android', install: ['Touchez le bouton de téléchargement sur votre téléphone.', 'Ouvrez le fichier. Si Android le demande, autorisez l’installation depuis votre navigateur.', 'Ouvrez PointMe et connectez-vous avec votre e-mail ou Google.'],
    iphone: 'Sur iPhone', iphoneText: 'L’app iPhone n’est pas encore dans l’App Store. PointMe fonctionne dans Safari : ouvrez-le, touchez Partager, puis Sur l’écran d’accueil.', testBuild: 'Ceci est une version de test. Aucun paiement réel.', size: 'Environ 100 Mo, Android 7 ou plus récent',
  },
};
