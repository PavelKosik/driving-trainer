import type { ExamArea } from '../types/model'

// ---------------------------------------------------------------------------
// Seed scaffold for the Tacca Car (Marie Cibulkové, Nusle) exam area.
//
// IMPORTANT: coordinates and rules below are an approximate STARTING POINT.
// Everything is `verified: false` until you confirm it in Street View together
// with Claude. The map pins are roughly placed; reposition them as you study.
// The real value is filling/correcting each junction — that IS the studying.
// ---------------------------------------------------------------------------

const SCHOOL = { name: 'Autoškola Tacca Car — Marie Cibulkové 379/14', lat: 50.05931, lng: 14.42775 }

/** Where the practical exam actually starts: zkušební místo, Nad Vršovskou horou 88/4, Bohdalec. */
export const EXAM_START = { name: 'Start zkoušky — Nad Vršovskou horou 88/4', lat: 50.06122, lng: 14.47397 }

/**
 * Gas stations near the exam start (coords from OpenStreetMap) — the examiner's
 * "pojedeme k čerpací stanici" targets. The Bohdalecká cluster is minutes away.
 */
export const FUEL_STATIONS: { name: string; lat: number; lng: number }[] = [
  { name: 'MOL — Bohdalecká (sever)', lat: 50.06139, lng: 14.47106 },
  { name: 'Shell — Bohdalecká', lat: 50.06036, lng: 14.47015 },
  { name: 'MOL — Bohdalecká (jih)', lat: 50.05914, lng: 14.47086 },
  { name: 'OMV — Bohdalecká / Michle', lat: 50.05555, lng: 14.47147 },
  { name: 'Brutus — U Plynárny', lat: 50.06236, lng: 14.45325 },
  { name: 'Shell — Jižní spojka', lat: 50.0588, lng: 14.4833 },
  { name: 'Prim — V Korytech', lat: 50.07036, lng: 14.48692 },
]

export const seedArea: ExamArea = {
  name: 'Praha 4 — zkušební oblast (Nusle / Pankrác)',
  school: SCHOOL,
  center: { lat: 50.0598, lng: 14.4255 },
  zoom: 15,

  destinations: [
    {
      id: 'dest-vysehrad',
      name: 'Vyšehrad',
      lat: 50.06421,
      lng: 14.41945,
      directionFromSchool: 'NW',
      verified: true,
      note: 'OVĚŘENO (geokódováno z adresy autoškoly): Vyšehrad-hradiště je od autoškoly na SEVEROZÁPAD (~313°), NE na západ. „Směr Vyšehrad" na 5. května = sjezd vpravo k Nuselskému mostu / Vyšehradu. Tady tě komisař musel několikrát opravovat — teď to máš ukotvené: Vyšehrad = SZ.',
    },
    {
      id: 'dest-centrum',
      name: 'Centrum',
      lat: 50.0825,
      lng: 14.4256,
      directionFromSchool: 'N',
      verified: false,
      note: 'Centrum = na sever, přes Nuselský most / 5. května nahoru.',
    },
    {
      id: 'dest-brno-d1',
      name: 'Brno / D1',
      lat: 50.0436,
      lng: 14.486,
      directionFromSchool: 'SE',
      verified: false,
      note: 'Směr Brno = na jihovýchod přes Jižní spojku na D1.',
    },
    {
      id: 'dest-sporilov',
      name: 'Spořilov',
      lat: 50.043,
      lng: 14.476,
      directionFromSchool: 'SE',
      verified: false,
      note: 'Spořilov = jih/jihovýchod, za Pankrácí.',
    },
  ],

  junctions: [
    {
      id: 'j-right-crossing',
      name: 'Odbočení vpravo s přechodem',
      lat: 50.0602,
      lng: 14.4292,
      heading: 90,
      priority: 'neznama',
      speedZone: 50,
      signs: [],
      lanes: [],
      hazards: ['prechod'],
      notes: 'Tady jsi správně dal přednost chodci na přechodu při odbočování vpravo. Drž to.',
      commands: [
        {
          command: 'Na další křižovatce doprava',
          correctAction: 'Zpomalit, blinkr vpravo, před odbočením zkontrolovat přechod a dát přednost chodcům.',
          why: 'Při odbočování přes přechod má chodec přednost — klasické místo, kde se sráží body.',
        },
      ],
      mistakeFlag: false,
      status: 'new',
      verified: false,
    },
    {
      id: 'j-taxi-merge',
      name: 'Výjezd z vedlejší — stojící taxi',
      lat: 50.061,
      lng: 14.43,
      heading: 80,
      priority: 'vedlejsi',
      speedZone: 50,
      signs: ['Dej přednost v jízdě'],
      lanes: [],
      hazards: ['cykliste'],
      notes: 'CHYBA: taxi stálo (vysazovalo cestující) a ty sis myslel, že tě pouští, tak jsi vyjel. Komisař: i kdyby tě někdo „pouštěl", musíš se podívat doleva za taxi, jestli tam nejede kolo/auto, které není přes taxi vidět.',
      commands: [
        {
          command: '(výjezd z vedlejší na hlavní)',
          correctAction: 'Nespoléhat na to, že mě někdo pouští. Rozhlédnout se doleva i za stojící vozidlo — můžou tam být cyklisté/auta v zákrytu. Vyjet, až vidím, že je volno.',
          why: '„Pouštění" gestem nepřebírá tvoji odpovědnost. Za stojícím vozidlem bývá nepřehledný zákryt.',
        },
      ],
      mistakeFlag: true,
      mistakeNote: 'Vyjel jsem, protože jsem myslel, že mě taxi pouští — ale ono jen vysazovalo cestující. Příště pohled doleva za taxi.',
      status: 'new',
      verified: false,
    },
    {
      id: 'j-prikazany-vlevo',
      name: 'Přikázaný směr vlevo (přes překážku)',
      lat: 50.0618,
      lng: 14.4288,
      heading: 0,
      priority: 'neznama',
      speedZone: 50,
      signs: ['Přikázaný směr jízdy vlevo (C2)'],
      lanes: [],
      hazards: [],
      notes: 'CHYBA: byl tam přikázaný směr vlevo, ale ty jsi překážku objel zprava, protože tak jeli jiní řidiči, když sis trasu procházel. Komisař: musíš mít vlastní hlavu — když je přikázaný směr vlevo, jedu vlevo, bez ohledu na chybující řidiče.',
      commands: [
        {
          command: '(modrá kruhová značka se šipkou vlevo)',
          correctAction: 'Objet překážku VLEVO podle přikázaného směru. Neřídit se tím, jak jedou ostatní.',
          why: 'Přikázaný směr (modrá kruhová C2) je příkaz. Jiní řidiči ho můžou porušovat — to není tvoje omluva.',
        },
      ],
      mistakeFlag: true,
      mistakeNote: 'Objel jsem zprava podle ostatních řidičů. Přikázaný směr vlevo = jedu vlevo.',
      status: 'new',
      verified: false,
    },
    {
      id: 'j-lights-hill',
      name: 'Semafor + rozjezd do kopce, pak vpravo',
      lat: 50.0625,
      lng: 14.427,
      heading: 350,
      priority: 'semafor',
      speedZone: 50,
      signs: [],
      lanes: [],
      hazards: ['kopec'],
      notes: 'Tady ti jednou utekla spojka, ale rozjel ses napodruhé ještě na zelenou — to je v pohodě, jedna chyba + klidná oprava není pád. Pak rozjezd do kopce a odbočení vpravo zvládnuto.',
      commands: [
        {
          command: 'Na semaforu doprava',
          correctAction: 'Zařadit se vpravo, blinkr, na zelenou plynulý rozjezd (klidně přes ruční/nožní brzdu do kopce), odbočit vpravo.',
          why: 'Rozjezd do kopce: spojka do záběru, teprve pak povolit brzdu — auto neujede dozadu.',
        },
      ],
      mistakeFlag: false,
      status: 'new',
      verified: false,
    },
    {
      id: 'j-otoceni',
      name: 'Odbočení vlevo, které je vlastně otočení',
      lat: 50.063,
      lng: 14.425,
      heading: 270,
      priority: 'neznama',
      speedZone: 50,
      signs: [],
      lanes: [],
      hazards: [],
      notes: 'Komisař vysvětlil: to, co jsi udělal (rovně přes křižovatku a pak doleva zpátky druhou stranou), nebylo „odbočení" ale „otočení" — jeli jsme vlastně zpátky druhou stranou. Drobnost, ale pojmy: odbočit = zahnout na křižovatce; otočit se = jet opačným směrem.',
      commands: [
        {
          command: 'Otočte se / jeďte zpátky',
          correctAction: 'Rozlišit, jestli komisař chce odbočit (zahnout) nebo otočit se (jet opačným směrem). Při pochybnostech se dá ujasnit.',
          why: 'Odbočení ≠ otočení. Komisaři na ten rozdíl slyší.',
        },
      ],
      mistakeFlag: false,
      status: 'new',
      verified: false,
    },
    {
      id: 'j-lights-mirror',
      name: 'Semafor doleva pak doprava (změna pruhu)',
      lat: 50.0622,
      lng: 14.4232,
      heading: 250,
      priority: 'semafor',
      speedZone: 50,
      signs: [],
      lanes: [
        { lane: 'levý', directions: 'vlevo' },
        { lane: 'pravý', directions: 'rovně + vpravo' },
      ],
      hazards: [],
      notes: 'Zvládl jsi to docela dobře, ale kvůli ŠPATNĚ NASTAVENÝM ZRCÁTKŮM sis nebyl jistý, jestli jsi nevjel autu za sebou při přejíždění do pravého pruhu. → Nech si od instruktorky pořádně nastavit boční zrcátka a nacvič: zrcátko → přes rameno → blinkr → manévr.',
      commands: [
        {
          command: 'Doleva, pak hned doprava',
          correctAction: 'Před každou změnou pruhu: zrcátko + pohled přes rameno do mrtvého úhlu, blinkr, teprve pak přejet.',
          why: 'Tohle byla tvoje slabina dnes — zrcátka. Správně nastavená zrcátka + pohled přes rameno = jistota.',
        },
      ],
      mistakeFlag: true,
      mistakeNote: 'Nejistota při změně do pravého pruhu kvůli špatným zrcátkům. Vyřešit nastavení zrcátek.',
      status: 'new',
      verified: false,
    },
    {
      id: 'j-final-left',
      name: 'FINÁLNÍ CHYBA — pozdě viděný odbočovací pokyn vlevo',
      lat: 50.061,
      lng: 14.4215,
      heading: 240,
      priority: 'semafor',
      speedZone: 50,
      signs: [],
      lanes: [],
      hazards: ['tramvaj'],
      notes: 'CHYBA, kvůli které to dnes nevyšlo: na první světelné rovně, na druhé doleva. Neznal jsi to, takže než sis všiml, že máš doleva, byl jsi moc blízko → řízl jsi to ostře a prudce brzdil. Správně jsi pak ale zkontroloval, že nejede tramvaj. Lék: ZNÁT TRASU dopředu, ať pokyn nepřijde jako překvapení.',
      commands: [
        {
          command: 'Na druhé světelné doleva',
          correctAction: 'Vědět dopředu, že druhá křižovatka je doleva → včas se zařadit do levého pruhu, plynule zpomalit, před odbočením zkontrolovat tramvaj. Žádné ostré řezání ani prudké brzdění.',
          why: 'Tohle je jádro celého problému: neznalost trasy → pozdní reakce. Proto tahle appka existuje.',
        },
      ],
      mistakeFlag: true,
      mistakeNote: 'Pozdě jsem zaregistroval „doleva", byl jsem blízko, řízl ostře + prudká brzda. Naučit trasu dopředu.',
      status: 'new',
      verified: false,
    },
    {
      id: 'j-roundabout',
      name: 'Kruhový objezd',
      lat: 50.0588,
      lng: 14.421,
      heading: 200,
      priority: 'kruhovy-objezd',
      speedZone: 30,
      signs: ['Kruhový objezd', 'Dej přednost v jízdě'],
      lanes: [],
      hazards: [],
      notes: 'Kruhový objezd jsi vyřešil správně. Drž: před vjezdem zpomalit, dát přednost vozidlům v kruhu, při výjezdu blinkr vpravo.',
      commands: [
        {
          command: 'Na kruháči druhý/třetí výjezd',
          correctAction: 'Dát přednost vozidlům v kruhu, projet, při opouštění blinkr vpravo.',
          why: 'V kruhu mají přednost vozidla už jedoucí v kruhu.',
        },
      ],
      mistakeFlag: false,
      status: 'new',
      verified: false,
    },
    {
      id: 'j-merge-right',
      name: 'Pokyn vpravo + připojovací pruh (plná čára)',
      lat: 50.0568,
      lng: 14.4258,
      heading: 150,
      priority: 'vedlejsi',
      speedZone: 50,
      signs: ['Dej přednost v jízdě'],
      lanes: [],
      hazards: [],
      notes: 'CHYBA: dostal jsi pokyn vpravo (což jste v autoškole nikdy nejeli). Dal jsi přednost správně, ale u připojovacího pruhu jsi trochu přejel plnou čáru a mohl se víc rozhlédnout při napojování.',
      commands: [
        {
          command: 'Tady doprava',
          correctAction: 'Dát přednost, pak při napojování nepřejíždět plnou čáru, pořádně se rozhlédnout do připojovaného pruhu (zrcátko + rameno).',
          why: 'Plnou čáru nesmíš přejet ani částečně. Napojování chce pohled do mrtvého úhlu.',
        },
      ],
      mistakeFlag: true,
      mistakeNote: 'Přejel jsem trochu plnou čáru u připojovacího pruhu, málo jsem se rozhlédl.',
      status: 'new',
      verified: false,
    },
    {
      id: 'j-vysehrad-exit',
      name: '5. května — sjezd „směr Vyšehrad"',
      lat: 50.0585,
      lng: 14.4272,
      heading: 20,
      priority: 'neznama',
      speedZone: 80,
      signs: ['Silnice pro motorová vozidla'],
      lanes: [
        { lane: 'pravý', directions: 'sjezd Vyšehrad' },
        { lane: 'levý', directions: 'rovně po magistrále' },
      ],
      hazards: [],
      notes: 'CHYBA: na 5. května jsi měl jet „směr Vyšehrad" a sjet vpravo, ale komisař ti musel několikrát říct „doprava", protože jsi NEVĚDĚL, kterým směrem Vyšehrad je. → Tohle je přesně to, co se naučíš v orientačním drilu: kde jsou cíle a kterým pruhem.',
      commands: [
        {
          command: 'Směr Vyšehrad',
          correctAction: 'Vědět, že Vyšehrad = sjezd vpravo z 5. května. Včas se zařadit do pravého (sjezdového) pruhu.',
          why: 'Neznalost polohy cíle = pozdní/žádná reakce. Orientace na cíle (Vyšehrad, centrum, Brno, Spořilov) je samostatná dovednost.',
        },
      ],
      mistakeFlag: true,
      mistakeNote: 'Nevěděl jsem, kde je Vyšehrad → komisař musel opakovat „doprava". Naučit polohu cílů.',
      status: 'new',
      verified: false,
    },
  ],

  routes: [
    {
      id: 'route-today',
      name: 'Dnešní zkušební trasa (rekonstrukce)',
      isRealExamRoute: true,
      notes:
        'Rekonstrukce z tvého popisu. Pořadí sedí zhruba; souřadnice a detaily upřesníme ve Street View. Projížděj „pokyn → co udělám" dokud to nebude automatické.',
      steps: [
        { junctionId: 'j-right-crossing', command: 'Na další křižovatce doprava' },
        { junctionId: 'j-taxi-merge', command: 'Výjezd na hlavní (stojící taxi)' },
        { junctionId: 'j-prikazany-vlevo', command: 'Objet překážku (přikázaný směr vlevo!)' },
        { junctionId: 'j-lights-hill', command: 'Na semaforu doprava, rozjezd do kopce' },
        { junctionId: 'j-otoceni', command: 'Otočit se / doleva' },
        { junctionId: 'j-lights-mirror', command: 'Doleva, pak doprava (změna pruhu — zrcátka!)' },
        { junctionId: 'j-final-left', command: 'Na druhé světelné doleva (pozor, pozdě viděno!)' },
        { junctionId: 'j-roundabout', command: 'Kruhový objezd' },
        { junctionId: 'j-merge-right', command: 'Doprava + připojovací pruh' },
        { junctionId: 'j-vysehrad-exit', command: 'Směr Vyšehrad (sjezd vpravo)' },
      ],
    },
  ],
}
