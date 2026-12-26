import type { Locale } from '@pointme/shared';

/** Kinyarwanda and French are first drafts (docs/BLOCKERS.md, B6). */
export const help: Record<Locale, { title: string; contact: string; danger: string; groups: Array<[string, Array<[string, string]>]> }> = {
  en: {
    title: 'How can we help?', contact: 'Still stuck? Write to us', danger: 'In danger now? Call the police first.',
    groups: [
      ['Getting something fixed', [
        ['Does it cost anything to ask for help?', 'No. Clients never pay PointMe. You pay the worker the price you agreed, in cash or with Mobile Money.'],
        ['Who sees my address?', 'Only the worker you accept, and only until the job ends. Everyone else sees your area.'],
        ['Can I choose a day?', 'Yes. Under When, pick Choose a day and set a time up to 7 days ahead. Workers can answer until that moment.'],
        ['Can I ask for the same worker again?', 'Yes. Open their profile and save them, or press Ask again after a finished job. They get your request first.'],
        ['Nobody answered. What now?', 'Post it again with a higher price or more time. A photo helps workers decide.'],
        ['Can I speak instead of writing?', 'Yes. Press Record a voice note and talk for up to a minute. Workers nearby can listen until you choose one, so do not say your address or phone number.'],
      ]],
      ['Working with PointMe', [
        ['What does it cost?', 'Your first two finished jobs are free. After that you need a weekly or monthly plan to send new offers. PointMe takes no part of your pay.'],
        ['What if my plan ends during a job?', 'You can always finish a job you already have.'],
        ['How do I get my ID checked?', 'Meet PointMe staff in person with your ID. We record that we saw it. We do not keep a copy or the number.'],
        ['How do I reach a higher level?', 'Finish jobs, earn good reviews and have your ID checked. Days off never lower your level.'],
      ]],
      ['Problems and privacy', [
        ['Something went wrong on a job', 'Open the job and press Get help. Our team reviews every report, and the job stays under review until we close it.'],
        ['How do I delete my account?', 'Open Your account and press Delete account. Your name, phone number, messages, photos, voice notes and places are removed at once.'],
      ]],
    ],
  },
  rw: {
    title: 'Twagufasha dute?', contact: 'Biracyakugoye? Twandikire', danger: 'Uri mu kaga ubu? Banza uhamagare polisi.',
    groups: [
      ['Gukoresha ikintu', [
        ['Gusaba ubufasha birishyurwa?', 'Oya. Umukiriya ntajya yishyura PointMe. Wishyura umukozi igiciro mwumvikanye, mu ntoki cyangwa kuri Mobile Money.'],
        ['Ni nde ubona aho ntuye?', 'Umukozi wemeye wenyine, kandi kugeza akazi karangiye. Abandi babona agace gusa.'],
        ['Nshobora guhitamo umunsi?', 'Yego. Ahanditse Ryari, hitamo Hitamo umunsi, ushyireho isaha bitarenze iminsi 7. Abakozi basubiza kugeza icyo gihe.'],
        ['Nshobora kongera gusaba umukozi umwe?', 'Yego. Fungura umwirondoro we umubike, cyangwa ukande Ongera usabe akazi karangiye. Ni we ubanza kubona icyo usaba.'],
        ['Nta wansubije. Nkore iki?', 'Ongera ukohereze wongereye igiciro cyangwa igihe. Ifoto ifasha abakozi guhitamo.'],
        ['Nshobora kuvuga aho kwandika?', 'Yego. Kanda Fata ijwi uvuge igihe kitarenze umunota. Abakozi bari hafi bashobora kuryumva kugeza uhisemo umwe, ntuvuge aho utuye cyangwa nimero ya telefone.'],
      ]],
      ['Gukorana na PointMe', [
        ['Bisaba angahe?', 'Imirimo ibiri ya mbere urangije ni ubuntu. Nyuma yaho ukenera ifatabuguzi ry’icyumweru cyangwa ukwezi kugira ngo wohereze ibiciro bishya. PointMe nta mugabane ifata.'],
        ['Ifatabuguzi rirangiye nkiri mu kazi?', 'Buri gihe ushobora kurangiza akazi usanganywe.'],
        ['Indangamuntu yanjye irebwa ite?', 'Hura n’abakozi ba PointMe imbonankubone witwaje indangamuntu. Twandika ko twayibonye. Ntitubika kopi cyangwa nimero.'],
        ['Nagera ku rwego rwisumbuye nte?', 'Rangiza imirimo, ubone ibitekerezo byiza kandi indangamuntu irebwe. Iminsi y’ikiruhuko ntigabanya urwego.'],
      ]],
      ['Ibibazo n’ubuzima bwite', [
        ['Habaye ikibazo ku kazi', 'Fungura akazi ukande Saba ubutabazi. Dusuzuma buri raporo, akazi kakaguma gusuzumwa kugeza tugafunze.'],
        ['Nasiba konti nte?', 'Fungura Konti yawe ukande Siba konti. Izina, telefone, ubutumwa, amafoto, amajwi n’ahantu bihita bisibwa.'],
      ]],
    ],
  },
  fr: {
    title: 'Comment pouvons-nous aider ?', contact: 'Toujours bloqué ? Écrivez-nous', danger: 'En danger maintenant ? Appelez d’abord la police.',
    groups: [
      ['Faire réparer', [
        ['Demander de l’aide est-il payant ?', 'Non. Les clients ne paient jamais PointMe. Vous payez à l’artisan le prix convenu, en espèces ou par Mobile Money.'],
        ['Qui voit mon adresse ?', 'Seulement l’artisan accepté, et jusqu’à la fin du travail. Les autres ne voient que votre quartier.'],
        ['Puis-je choisir un jour ?', 'Oui. Sous Quand, choisissez Choisir un jour, puis une heure dans les 7 jours. Les artisans peuvent répondre jusque-là.'],
        ['Puis-je redemander le même artisan ?', 'Oui. Gardez-le depuis son profil, ou touchez Redemander après un travail terminé. Il reçoit votre demande en premier.'],
        ['Personne n’a répondu. Que faire ?', 'Publiez à nouveau avec un prix plus élevé ou plus de temps. Une photo aide les artisans à décider.'],
        ['Puis-je parler au lieu d’écrire ?', 'Oui. Touchez Enregistrer une note vocale et parlez une minute au plus. Les artisans proches peuvent l’écouter jusqu’à votre choix : ne dites ni adresse ni numéro de téléphone.'],
      ]],
      ['Travailler avec PointMe', [
        ['Combien ça coûte ?', 'Vos deux premiers travaux terminés sont gratuits. Ensuite, un forfait hebdomadaire ou mensuel est nécessaire pour envoyer de nouvelles offres. PointMe ne prend rien sur votre paie.'],
        ['Et si mon forfait se termine pendant un travail ?', 'Vous pouvez toujours finir un travail en cours.'],
        ['Comment faire vérifier mon identité ?', 'Rencontrez l’équipe PointMe avec votre pièce d’identité. Nous notons l’avoir vue. Nous ne gardons ni copie ni numéro.'],
        ['Comment atteindre un niveau supérieur ?', 'Terminez des travaux, recevez de bons avis et faites vérifier votre identité. Les jours de repos ne font jamais baisser votre niveau.'],
      ]],
      ['Problèmes et vie privée', [
        ['Un travail s’est mal passé', 'Ouvrez la demande et touchez Obtenir de l’aide. Notre équipe examine chaque signalement.'],
        ['Comment supprimer mon compte ?', 'Ouvrez Votre compte et touchez Supprimer le compte. Nom, téléphone, messages, photos, notes vocales et lieux sont effacés aussitôt.'],
      ]],
    ],
  },
};
