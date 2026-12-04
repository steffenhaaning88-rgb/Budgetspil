/* Egne Penge – spildata: roller, valgkort og hændelseskort.
   Tal er 2026-niveau og afrundede. Skat er forenklet: 8 % AM-bidrag af løn
   (ikke under 18 år), personfradrag 4.508 kr/md, 37 % skat af resten. */
'use strict';

const TAX = { am: 0.08, fradrag: 4508, rate: 0.37 };
const MONTHS = ['Januar', 'Februar', 'Marts', 'April', 'Maj', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'December'];

const ROLES = [
  {
    id: 'mathilde', name: 'Mathilde', age: 15, level: 1, levelName: 'Lommepenge',
    tagline: '9. klasse, bor hjemme, fritidsjob i supermarked 6 timer om ugen',
    hours: 26, rate: 81, su: 0, start: 300, home: true,
    goal: { name: 'Ny telefon', amount: 4000 },
    fixed: [ { n: 'Mobilabonnement', a: 129 } ],
    vars: [
      { k: 'mad', n: 'Snacks og mad ude', d: 250, min: 0 },
      { k: 'toej', n: 'Tøj og pleje', d: 400, min: 0 },
      { k: 'fritid', n: 'Fritid og venner', d: 450, min: 150 }
    ],
    save: 800, colors: ['#ffb38a', '#6b3b2a', '#ff5b4a']
  },
  {
    id: 'ahmed', name: 'Ahmed', age: 18, level: 2, levelName: 'Første lønseddel',
    tagline: 'Gymnasiet, bor hjemme, SU og job 10 timer om ugen',
    hours: 43, rate: 140, su: 1154, start: 1000, home: true,
    goal: { name: 'Kørekort', amount: 18000 },
    fixed: [
      { n: 'Kostpenge hjemme', a: 1000 },
      { n: 'Mobilabonnement', a: 149 },
      { n: 'Ungdomskort', a: 400 }
    ],
    vars: [
      { k: 'mad', n: 'Mad ude og snacks', d: 500, min: 0 },
      { k: 'toej', n: 'Tøj og pleje', d: 400, min: 0 },
      { k: 'fritid', n: 'Fritid og fester', d: 1000, min: 300 }
    ],
    save: 1500, colors: ['#c98b5e', '#1d1d2b', '#2b3bff']
  },
  {
    id: 'sofie', name: 'Sofie', age: 20, level: 3, levelName: 'Eget værelse',
    tagline: 'Studerende, kollegieværelse, SU og job 8 timer om ugen',
    hours: 34, rate: 140, su: 7426, start: 1500, home: false,
    goal: { name: 'Buffer på kontoen', amount: 10000 },
    fixed: [
      { n: 'Husleje inkl. varme', a: 3800, rent: true },
      { n: 'El og internet', a: 300 },
      { n: 'Indboforsikring', a: 100, opt: true, ins: true },
      { n: 'Mobilabonnement', a: 149 },
      { n: 'Ungdomskort', a: 400 },
      { n: 'Streaming', a: 99, opt: true }
    ],
    vars: [
      { k: 'mad', n: 'Mad og husholdning', d: 2200, min: 1600 },
      { k: 'toej', n: 'Tøj og pleje', d: 500, min: 0 },
      { k: 'fritid', n: 'Fritid og venner', d: 750, min: 300 }
    ],
    save: 800, colors: ['#f2c7a5', '#d9a23b', '#1f9e6e']
  },
  {
    id: 'jonas', name: 'Jonas', age: 19, level: 4, levelName: 'Egen økonomi',
    tagline: 'Ufaglært fuldtid på lager, egen 1-værelses lejlighed',
    hours: 160, rate: 144, su: 0, start: 2500, home: false,
    goal: { name: 'Depositum til større lejlighed', amount: 12000 },
    fixed: [
      { n: 'Husleje', a: 6500, rent: true },
      { n: 'El, varme og internet', a: 650 },
      { n: 'Indbo- og ansvarsforsikring', a: 250, opt: true, ins: true },
      { n: 'Mobilabonnement', a: 149 },
      { n: 'Pendlerkort', a: 700 },
      { n: 'Streaming', a: 149, opt: true },
      { n: 'Fagforening og a-kasse', a: 550, opt: true }
    ],
    vars: [
      { k: 'mad', n: 'Mad og husholdning', d: 2800, min: 2000 },
      { k: 'toej', n: 'Tøj og pleje', d: 600, min: 0 },
      { k: 'fritid', n: 'Fritid og venner', d: 1500, min: 400 }
    ],
    save: 1000, colors: ['#8d5a3b', '#2a2a2a', '#ff9f1c']
  }
];

/* Kategorier til regnskabet */
const CATS = {
  fast: 'Faste udgifter', mad: 'Mad', toej: 'Tøj og pleje', fritid: 'Fritid og venner',
  gaming: 'Gaming', andet: 'Andet og uforudset', renter: 'Renter og gebyrer'
};

/* Hjælpere brugt af kortene. g = spilmotor (se game.js). */
const kr = n => Math.round(n).toLocaleString('da-DK') + ' kr';

/* Hverdagsvalg. who: roller kortet passer til (tom = alle).
   cond(g): kortet kan kun trækkes, hvis betingelsen er sand. */
const CHOICES = [
  {
    id: 'koncert', icon: 'music', title: 'Koncert med vennerne',
    text: 'Dine venner har købt billetter til en koncert. Der er én billet tilbage til 450 kr.',
    opts: [
      { l: 'Køb billetten', run: g => { g.spend(450, 'fritid', 'Koncertbillet'); g.mood(6); } },
      { l: 'Spring over', run: g => { g.mood(-3); g.note('Du blev hjemme, mens de andre var til koncert.'); } }
    ]
  },
  {
    id: 'vagt', icon: 'clock', title: 'Ekstra vagt lørdag?',
    text: 'Chefen spørger, om du vil tage en ekstra vagt på 7 timer på lørdag.',
    opts: [
      { l: 'Tag vagten', run: g => { const net = g.extraPay(7); g.mood(-4); g.note(`Ekstra vagt: 7 timer gav ${kr(net)} efter skat.`); } },
      { l: 'Hold fri', run: g => { g.mood(2); } }
    ]
  },
  {
    id: 'sneakers', icon: 'shoe', title: 'Sneakers fra en influencer',
    text: 'En influencer anbefaler et par sneakers til 1.400 kr. Butikken tilbyder »køb nu, betal om 30 dage«.',
    opts: [
      { l: 'Køb og betal nu', run: g => { g.spend(1400, 'toej', 'Sneakers'); g.mood(4); } },
      { l: 'Køb nu, betal næste måned', run: g => { g.s.bnpl += 1400; g.mood(4); g.note('Regningen på 1.400 kr kommer næste måned. Kan du ikke betale, koster det et rykkergebyr på 100 kr.'); } },
      { l: 'Lad være', run: g => { g.mood(-2); } }
    ]
  },
  {
    id: 'lootbox', icon: 'chest', title: 'Loot boxes i dit yndlingsspil',
    text: 'En kiste koster 25 kr. Der er 4 % chance for den sjældne skin, alle dine venner vil have.',
    opts: [
      { l: 'Åbn 1 kiste (25 kr)', run: g => g.loot(1) },
      { l: 'Åbn 5 kister (125 kr)', run: g => g.loot(5) },
      { l: 'Åbn 20 kister (500 kr)', run: g => g.loot(20) },
      { l: 'Lad være', run: g => { g.note('Du åbnede ingen kister. I gennemsnit skal man åbne 25 kister (625 kr) for at få skin\'en.'); } }
    ]
  },
  {
    id: 'battlepass', icon: 'game', title: 'Ny sæson og battle pass',
    text: 'Ny sæson i spillet: battle pass koster 79 kr, og et spilabonnement koster 59 kr om måneden.',
    cond: g => !g.hasSub('Spilabonnement'),
    opts: [
      { l: 'Køb begge', run: g => { g.spend(79, 'gaming', 'Battle pass'); g.addSub('Spilabonnement', 59); g.mood(4); g.note('Spilabonnementet på 59 kr kører nu hver måned, indtil du opsiger det i budgettet.'); } },
      { l: 'Kun battle pass', run: g => { g.spend(79, 'gaming', 'Battle pass'); g.mood(2); } },
      { l: 'Ingen af dem', run: g => { g.mood(-1); } }
    ]
  },
  {
    id: 'guld', icon: 'coin', title: 'Køb guld til spillet',
    text: 'Spillet sælger »guld«: 500 guld for 39 kr eller 1.200 guld for 79 kr. Du skal bruge 500 guld.',
    opts: [
      { l: '500 guld for 39 kr', run: g => { g.spend(39, 'gaming', '500 guld'); g.note('Pris pr. 100 guld: 7,80 kr.'); } },
      { l: '1.200 guld for 79 kr', run: g => { g.spend(79, 'gaming', '1.200 guld'); g.note('Pris pr. 100 guld: 6,58 kr. Billigere pr. guld, men du brugte 40 kr mere end nødvendigt.'); } },
      { l: 'Køb ikke', run: g => { g.mood(-1); } }
    ]
  },
  {
    id: 'pizza', icon: 'pizza', title: 'Pizzaaften',
    text: 'I er fire, der bestiller pizza for 480 kr i alt. Nogen skal lægge ud.',
    opts: [
      { l: 'Læg ud for alle (480 kr)', run: g => {
          g.spend(480, 'mad', 'Pizza for fire'); g.income(240, 'MobilePay fra to venner');
          g.s.friendsOwe += 120; g.mood(3);
          g.note('To venner MobilePayede dig 120 kr hver med det samme. Den tredje har glemt det, så han skylder dig 120 kr.');
        } },
      { l: 'Betal kun din del (120 kr)', run: g => { g.spend(120, 'mad', 'Pizza, din del'); g.mood(2); } }
    ]
  },
  {
    id: 'ryk', icon: 'phone', title: 'Pengene fra vennen?',
    text: 'En ven skylder dig stadig penge. Skal du sende en MobilePay-anmodning?',
    cond: g => g.s.friendsOwe > 0,
    opts: [
      { l: 'Send en venlig anmodning', run: g => {
          const a = g.s.friendsOwe; g.s.friendsOwe = 0; g.income(a, 'Vennen betalte tilbage');
          g.note(`Vennen svarede »Sorry, glemte det!« og betalte ${kr(a)}.`);
        } },
      { l: 'Lad det ligge', run: g => { g.mood(-2); g.note('Det nager lidt, at pengene ikke er kommet.'); } }
    ]
  },
  {
    id: 'laan', icon: 'hand', title: 'En ven vil låne penge',
    text: 'Din ven mangler 300 kr til en busbillet hjem fra ferie og spørger, om du kan låne ham dem.',
    opts: [
      { l: 'Lån ham 300 kr', run: g => { g.spend(300, 'andet', 'Lån til ven'); g.s.friendsOwe += 300; g.mood(2); } },
      { l: 'Sig nej', run: g => { g.mood(-2); } }
    ]
  },
  {
    id: 'proeve', icon: 'play', title: 'Gratis i 30 dage',
    text: 'En musiktjeneste tilbyder 30 dages gratis prøve. Bagefter koster den 109 kr om måneden.',
    cond: g => !g.hasSub('Musiktjeneste'),
    opts: [
      { l: 'Start prøveperioden', run: g => { g.addSub('Musiktjeneste', 109, 1); g.mood(2); g.note('Husk at opsige den i næste måneds budget, hvis du ikke vil betale.'); } },
      { l: 'Nej tak', run: g => {} }
    ]
  },
  {
    id: 'udsalg', icon: 'tag', title: 'Udsalg: jakke til halv pris',
    text: 'En jakke, du har kigget på, er sat ned fra 1.200 kr til 600 kr. Din gamle jakke er stadig ok.',
    opts: [
      { l: 'Køb jakken', run: g => { g.spend(600, 'toej', 'Jakke på udsalg'); g.mood(3); g.note('Du »sparede« 600 kr, men brugte også 600 kr, du ikke havde planlagt.'); } },
      { l: 'Behold den gamle', run: g => {} }
    ]
  },
  {
    id: 'cafe', icon: 'cup', title: 'Café hver fredag',
    text: 'Vennerne vil på café hver fredag denne måned. Det koster ca. 45 kr pr. gang.',
    opts: [
      { l: 'Med hver gang (180 kr)', run: g => { g.spend(180, 'fritid', 'Café 4 gange'); g.mood(5); } },
      { l: 'Med én gang (45 kr)', run: g => { g.spend(45, 'fritid', 'Café 1 gang'); g.mood(1); } },
      { l: 'Ikke med', run: g => { g.mood(-3); } }
    ]
  },
  {
    id: 'festival', icon: 'tent', title: 'Festival med vennerne',
    text: 'Vennerne skal på festival. Billet, transport og mad koster ca. 1.800 kr.',
    opts: [
      { l: 'Tag med', run: g => { g.spend(1800, 'fritid', 'Festival'); g.mood(15); } },
      { l: 'Bliv hjemme', run: g => { g.mood(-5); } }
    ]
  },
  {
    id: 'gave', icon: 'gift', title: 'Fødselsdag',
    text: 'Din bedste ven har fødselsdag. Hvad gør du med gaven?',
    opts: [
      { l: 'Køb en gave til 250 kr', run: g => { g.spend(250, 'andet', 'Fødselsdagsgave'); g.mood(2); } },
      { l: 'Lav noget selv (50 kr)', run: g => { g.spend(50, 'andet', 'Hjemmelavet gave'); g.mood(2); } },
      { l: 'Gå sammen med andre (100 kr)', run: g => { g.spend(100, 'andet', 'Fællesgave'); g.mood(2); } }
    ]
  },
  {
    id: 'saelg', icon: 'tag', title: 'Ryd op i skabet',
    text: 'Du har tøj, du ikke bruger. Du kan sætte det til salg på en app, men det tager en eftermiddag.',
    opts: [
      { l: 'Sæt det til salg', run: g => { g.income(300, 'Solgt brugt tøj'); g.mood(-1); g.note('Du solgte tøj for 300 kr. Genbrug er godt for både pengepungen og miljøet.'); } },
      { l: 'Lad det hænge', run: g => {} }
    ]
  }
];

/* Hændelser. size: 'small' kan komme fra måned 1, 'big' fra måned 4. */
const EVENTS = [
  { id: 'cykel', icon: 'bike', size: 'big', good: false, title: 'Cyklen er stjålet',
    run: g => {
      const r = g.role;
      if (r.home) { g.spend(1000, 'andet', 'Selvrisiko, stjålet cykel'); return 'Dine forældres indboforsikring dækker, men selvrisikoen på 1.000 kr betaler du selv.'; }
      if (g.insured()) { g.spend(500, 'andet', 'Selvrisiko, stjålet cykel'); return 'Din indboforsikring dækker. Du betaler kun selvrisikoen på 500 kr.'; }
      g.spend(2500, 'andet', 'Ny brugt cykel'); return 'Du har ingen indboforsikring, så du må selv købe en ny brugt cykel til 2.500 kr.';
    } },
  { id: 'skaerm', icon: 'phone', size: 'big', good: false, title: 'Telefonskærmen knækker',
    run: g => { g.spend(1200, 'andet', 'Ny telefonskærm'); return 'Telefonen glider ud af lommen. En ny skærm koster 1.200 kr.'; } },
  { id: 'tand', icon: 'tooth', size: 'big', good: false, title: 'Tandlæge',
    run: g => {
      if (g.role.age < 18) return 'Du skal til tandlæge, men det er gratis, indtil du fylder 18. Fra 18 år betaler man selv en del.';
      g.spend(800, 'andet', 'Tandlæge'); return 'Du skal have lavet et hul. Efter 18 år betaler du selv: 800 kr.';
    } },
  { id: 'vask', icon: 'wrench', size: 'big', good: false, title: 'Vaskemaskinen går i stykker',
    who: ['jonas'],
    run: g => { g.spend(2200, 'andet', 'Reparation af vaskemaskine'); return 'Vaskemaskinen i lejligheden er din egen og skal repareres: 2.200 kr.'; } },
  { id: 'restskat', icon: 'paper', size: 'big', good: false, title: 'Restskat',
    who: ['jonas'],
    run: g => { g.spend(1100, 'andet', 'Restskat'); return 'Din forskudsopgørelse var forkert, så du skal betale 1.100 kr i restskat.'; } },
  { id: 'skattilbage', icon: 'paper', size: 'small', good: true, title: 'Årsopgørelsen er kommet',
    run: g => {
      if (g.role.age < 18) return 'Du har frikort og har ikke betalt skat, så der er hverken noget at få tilbage eller betale.';
      g.income(900, 'Penge tilbage i skat'); return 'Du har betalt for meget i skat sidste år og får 900 kr tilbage.';
    } },
  { id: 'proevesub', icon: 'play', size: 'small', good: false, title: 'Glemt prøveabonnement',
    run: g => { g.spend(297, 'andet', 'Glemt abonnement, 3 mdr.'); return 'Du opdager en app, du glemte at opsige efter prøveperioden. Den har kostet 99 kr om måneden i 3 måneder: 297 kr.'; } },
  { id: 'bode', icon: 'ticket', size: 'small', good: false, title: 'Billetkontrol',
    who: ['ahmed', 'sofie', 'mathilde'],
    run: g => { g.spend(750, 'andet', 'Kontrolafgift'); return 'Du havde glemt at checke ind og får en kontrolafgift på 750 kr.'; } },
  { id: 'cover', icon: 'phone', size: 'small', good: false, title: 'Nyt opladerkabel',
    run: g => { g.spend(149, 'andet', 'Opladerkabel'); return 'Dit opladerkabel er gået i stykker. Et nyt koster 149 kr.'; } },
  { id: 'gaeld', icon: 'phone', size: 'small', good: false, title: 'Du skylder vennerne',
    run: g => { g.spend(405, 'andet', 'MobilePay til venner'); return 'Du har glemt pengepungen tre gange, og vennerne har lagt ud: 120, 85 og 200 kr. Du betaler dem 405 kr tilbage.'; } },
  { id: 'fundet', icon: 'coin', size: 'small', good: true, title: 'Fundne penge',
    run: g => { g.income(200, 'Fundet i gammel jakke'); return 'Du finder 200 kr i lommen på en gammel jakke.'; } },
  { id: 'bedste', icon: 'gift', size: 'small', good: true, title: 'Hilsen fra mormor',
    run: g => { g.income(500, 'Gave fra mormor'); g.mood(3); return 'Din mormor sender 500 kr »til noget fornuftigt«.'; } },
  { id: 'tilbage', icon: 'hand', size: 'small', good: true, title: 'Vennen betaler tilbage',
    cond: g => g.s.friendsOwe > 0,
    run: g => { const a = g.s.friendsOwe; g.s.friendsOwe = 0; g.income(a, 'Ven betalte tilbage'); return `Vennen, der skyldte dig penge, MobilePayer dig ${kr(a)}.`; } }
];

/* Fælles kort, som hele klassen får samme måned */
const COMMON = {
  5: { id: 'madpris', icon: 'cart', good: false, title: 'Madpriserne stiger 5 %',
       run: g => { g.s.foodMult = 1.05; return 'Priserne på mad stiger 5 % (inflation). Fra nu af koster din mad 5 % mere, end du budgetterer.'; } },
  8: { id: 'husleje', icon: 'house', good: false, title: 'Huslejen stiger 3 %',
       run: g => {
         if (g.role.home) { g.mood(-1); return 'Dine forældre fortæller, at deres husleje stiger 3 %. Du bor hjemme, så det rammer ikke dig direkte, men det gør det for mange andre.'; }
         g.s.rentMult = 1.03; return 'Udlejeren hæver huslejen med 3 % fra næste måned. Det kan du ikke gøre noget ved.';
       } }
};
