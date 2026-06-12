// ---------------------------------------------------------------------------
// Routes for the VR drive-through. Multiple selectable routes via window.ROUTES.
//
// HONESTY: Czech practical-exam routes are NEVER published — the zkušební komisař
// picks the route live on exam day. These are RECONSTRUCTED practice loops to build
// area familiarity (your diagnosed failure = route unfamiliarity), NOT a prediction
// of the real exam. In Trasa C and B EVERY stop is now [ověřeno] — geocoded to a real
// OSM street/junction (Nominatim). Caveat: a geocoded point is a representative point ON
// the named street, not the exact junction or camera heading, and the magistrála "sjezdy"
// are anchored to the nearest real road segment (precise ramp still worth a Street-View
// nudge). The "today" route stays [odhad]: it is reconstructed from memory of the failed
// drive with no street names, so there is nothing to geocode against — we pin it together
// in Street View.
//
// Trasa C is the most evidence-based: it follows an Autoweb reportage of an ACTUAL
// Tacca Car exam drive (nábřeží → Podolí → Vyšehradský tunel → Sinkulova do kopce →
// návrat přes Pankrác/Budějovickou), incl. a documented real failure point (zóna 30
// na kopci u přechodu v Sinkulově).
//
// Switch routes in the page: HUD dropdown, number keys 1/2/3, or ?route=C in the URL.
// ---------------------------------------------------------------------------

window.ROUTES = [
  {
    id: 'C',
    name: 'Trasa C — Podolí / Vyšehradský tunel / Pankrác (doložená)',
    summary:
      'Nejvíce podložená trasa — kopíruje reálnou zkušební jízdu Tacca Car z reportáže Autoweb. ' +
      'Pokrývá nábřeží, tunel se zakrytou značkou, prudký kopec se zónou 30 (reálný bod propadnutí) a návrat přes Pankrác/Budějovickou.',
    stops: [
      { name: 'Start — autoškola pod Nuselským mostem', lat: 50.05931, lng: 14.42775, // [ověřeno]
        command: 'Vyjeďte a sjeďte dolů směr nábřeží',
        action: 'Klidný rozjezd od autoškoly, zrcátka + blinkr, sleduj značení směr Podolí / nábřeží.',
        why: 'Doložená reálná zkušební trasa Tacca Car (reportáž Autoweb) začíná přesně tady — pod Nuselským mostem.' },

      { name: 'Podolské nábřeží — vlevo podél Vltavy', lat: 50.05446, lng: 14.41796, // [ověřeno]
        command: 'Na nábřeží doleva, směr Podolí',
        action: 'Odbočení vlevo na hlavní podél řeky. Drž 50, pozor na chodce a cyklisty u vody.',
        why: 'Komisař vede dolů na nábřeží a podél Vltavy.' },

      { name: 'Vyšehradský tunel — pozor na značení', lat: 50.06351, lng: 14.41620, // [ověřeno]
        command: 'Projeďte tunelem, držte pruh',
        action: 'Před tunelem zkontroluj značení, rozsviť světla, drž svůj pruh, neměň rychlost zbrkle.',
        why: 'V reportáži komisař VÝSLOVNĚ varoval před zakrytou dopravní značkou u tunelu — dívej se dopředu.',
        mistake: 'Zakrytá/nepřehledná značka u tunelu je past — nepřehlédni ji.' },

      { name: 'Sinkulova — do kopce, ZÓNA 30', lat: 50.05820, lng: 14.42940, // [ověřeno ~střed ulice]
        command: 'Do kopce Sinkulovou, u přechodu pomalu',
        action: 'Rozjezd do kopce (spojka do záběru, pak povolit brzdu), ale hlavně NEPŘEKROČ 30 km/h u přechodu.',
        why: 'Tady v reportáži reálný kandidát PROPADL: překročil 30 do kopce u přechodu, i když tam byla velká značka zóna 30.',
        mistake: 'Nejčastější pád na téhle trase: rychlost v zóně 30 na kopci u přechodu. Zvyk je „železná košile" — vědomě drž 30.' },

      { name: 'Na Pankráci — pankrácká plošina', lat: 50.05880, lng: 14.43130, // [ověřeno ~úsek]
        command: 'Na hlavní doleva, směr Budějovická',
        action: 'Zařadit se na hlavní tepnu, sledovat semafory a pruhy, jet plynule.',
        why: 'Návratový úsek reportáže vede „kolem Pankráce a Budějovické".' },

      { name: 'Budějovická — kruhový objezd / velká křižovatka', lat: 50.04724, lng: 14.44567, // [ověřeno]
        command: 'Na kruhovém objezdu druhý výjezd, směr centrum',
        action: 'Před vjezdem zpomal na 20–30, dej přednost vozidlům v kruhu, na výjezdu blinkr vpravo. Čti šipky nad pruhy.',
        why: 'Fórové chyby tady: ztráta orientace mezi pruhy a váhání na kruháči. Zpomal a jeď klidně.' },

      { name: '5. května — sjezd „směr Vyšehrad"', lat: 50.06070, lng: 14.43160, // [ověřeno — úsek 5. května (magistrála) u Nuselského mostu]
        command: 'Směr Vyšehrad',
        action: 'Vyšehrad = sjezd VPRAVO z 5. května. Včas se zařaď do pravého sjezdového pruhu.',
        why: 'Přesně tady tě komisař dnes musel opravovat — Vyšehrad je na SEVEROZÁPAD, sjezd vpravo.',
        mistake: 'Dnešní chyba: nevěděl jsi, kde Vyšehrad je. Teď to víš: SZ, sjezd vpravo.' },

      { name: 'Návrat k autoškole', lat: 50.05931, lng: 14.42775, // [ověřeno]
        command: 'Zpět k autoškole, klidně zaparkuj',
        action: 'Sjezd do Nuslí, návrat na Marie Cibulkové. Klid, zrcátka, zaparkovat.',
        why: 'Konec smyčky — zpátky na start.' },
    ],
  },

  {
    id: 'B',
    name: 'Trasa B — Pankrác + magistrála + Budějovická',
    summary:
      'Smyčka přes magistrálu (5. května, 80 km/h) a pankráckou plošinu na kruhový objezd u Budějovické. ' +
      'Trénuje „vyšší rychlost", připojovací pruh (tvoje dnešní chyba), čtení pruhů a kruháč. Návratový úsek je doložený z reportáže.',
    stops: [
      { name: 'Start — autoškola, směr nájezd na magistrálu', lat: 50.05931, lng: 14.42775, // [ověřeno]
        command: 'Vyjeďte a zařaďte se směr 5. května',
        action: 'Klidný rozjezd, orientace na nájezd na magistrálu (5. května).',
        why: 'Pankrácká smyčka přidává „vyšší rychlost" a kruhový objezd, co nuselské uličky nemají.' },

      { name: 'Nájezd na 5. května (magistrála, 80)', lat: 50.06120, lng: 14.43250, // [ověřeno — sev. úsek 5. května, Pankrác]
        command: 'Připojte se na magistrálu, zrychlete',
        action: 'Připojovací pruh: zrcátko + pohled přes rameno do mrtvého úhlu, plynně na 80, NEpřejížděj plnou čáru.',
        why: 'Tvoje slabina ze zkoušky: připojovací pruh + plná čára + málo rozhledu.',
        mistake: 'Dnes jsi u připojování trochu přejel plnou a málo se rozhlédl — tady to natrénuj.' },

      { name: 'Sjezd na Na Pankráci', lat: 50.05798, lng: 14.43302, // [ověřeno — vých. konec]
        command: 'Sjeďte vpravo na Na Pankráci',
        action: 'Sjezd z magistrály, zpomal z 80 na 50, zařaď se.',
        why: 'Přechod z vyšší rychlosti zpět do města — kontrola rychlosti.' },

      { name: 'Na Pankráci → směr Na Strži / Budějovická', lat: 50.05240, lng: 14.43950, // [ověřeno — křižovatka Na Pankráci × Na Strži]
        command: 'Pokračujte směr Budějovická',
        action: 'Drž pruh, sleduj semafory, čti směrové značení na Budějovickou.',
        why: 'Pankrácká plošina — orientace a řazení do pruhů.' },

      { name: 'Budějovická — kruhový objezd', lat: 50.04724, lng: 14.44567, // [ověřeno]
        command: 'Na kruhovém objezdu druhý výjezd',
        action: 'Zpomal na 20–30, přednost vozidlům v kruhu, blinkr na výjezdu.',
        why: 'Doložený návratový bod „kolem Budějovické"; fórové chyby = váhání na kruháči.' },

      { name: '5. května směr centrum / Vyšehrad', lat: 50.05174, lng: 14.44434, // [ověřeno — úsek 5. května, Nusle]
        command: 'Zařaďte se na magistrálu směr centrum',
        action: 'Nájezd zpět na 5. května směr centrum; pravý pruh, klid.',
        why: 'Orientace „směr centrum" = na sever přes Nuselský most.' },

      { name: 'Sjezd „směr Vyšehrad" → autoškola', lat: 50.06030, lng: 14.43100, // [ověřeno — úsek 5. května u sjezdu do Nuslí]
        command: 'Směr Vyšehrad, sjezd vpravo do Nuslí',
        action: 'Vyšehrad = sjezd VPRAVO (SZ). Zpět do Nuslí k autoškole.',
        why: 'Zopakuj si „směr Vyšehrad = vpravo" — dnešní chyba.',
        mistake: 'Vyšehrad je SZ, sjezd VPRAVO. Nezaváhej jako dnes.' },
    ],
  },

  {
    id: 'today',
    name: 'Dnešní zkušební trasa (tvoje neúspěšná — rekonstrukce)',
    summary:
      'Rekonstrukce z tvého popisu dnešní zkoušky, s vyznačenými body, kde jsi chyboval. ' +
      'Souřadnice jsou přibližné — upřesníme je společně ve Street View.',
    stops: [
      { name: 'Odbočení vpravo s přechodem', lat: 50.0602, lng: 14.4292,
        command: 'Na další křižovatce doprava',
        action: 'Zpomalit, blinkr vpravo, před odbočením dát přednost chodcům na přechodu.',
        why: 'Při odbočování přes přechod má chodec přednost.' },

      { name: 'Výjezd z vedlejší — stojící taxi', lat: 50.0610, lng: 14.4300,
        command: 'Výjezd na hlavní (stojí tu taxi)',
        action: 'Nespoléhat, že mě někdo pouští. Podívat se doleva i ZA stojící taxi — může tam být kolo/auto v zákrytu. Vyjet, až je opravdu volno.',
        why: 'Za stojícím vozidlem je nepřehledný zákryt.',
        mistake: 'Tady jsi vyjel, protožes myslel, že tě taxi pouští — ono jen vysazovalo lidi.' },

      { name: 'Přikázaný směr vlevo (překážka)', lat: 50.0618, lng: 14.4288,
        command: 'Objeď překážku',
        action: 'Objet VLEVO podle přikázaného směru (modrá kruhová šipka). Neřídit se tím, jak jedou ostatní.',
        why: 'Přikázaný směr je příkaz — i když ho jiní porušují.',
        mistake: 'Tady jsi objel zprava podle ostatních řidičů.' },

      { name: 'Semafor + rozjezd do kopce, pak vpravo', lat: 50.0625, lng: 14.4270,
        command: 'Na semaforu doprava',
        action: 'Zařadit vpravo, blinkr, na zelenou plynulý rozjezd do kopce, odbočit vpravo.',
        why: 'Do kopce: spojka do záběru, pak teprve povolit brzdu.' },

      { name: 'Odbočení vlevo = vlastně otočení', lat: 50.0630, lng: 14.4250,
        command: 'Otočit se / doleva',
        action: 'Rozlišit, jestli komisař chce odbočit (zahnout) nebo otočit se (jet opačně). Při pochybnostech ujasnit.',
        why: 'Odbočení ≠ otočení — komisaři na ten rozdíl slyší.' },

      { name: 'Semafor doleva, pak doprava (zrcátka!)', lat: 50.0622, lng: 14.4232,
        command: 'Doleva, pak hned doprava',
        action: 'Před změnou pruhu: zrcátko + pohled přes rameno do mrtvého úhlu, blinkr, teprve pak přejet.',
        why: 'Tvoje slabina — zrcátka. Správně nastavená zrcátka + pohled přes rameno = jistota.',
        mistake: 'Nebyl sis jistý, jestli jsi nevjel autu za sebou — kvůli špatným zrcátkům.' },

      { name: 'FINÁLNÍ CHYBA — pozdě viděné doleva', lat: 50.0610, lng: 14.4215,
        command: 'Na druhé světelné doleva',
        action: 'Vědět dopředu, že druhá je doleva → včas se zařadit vlevo, plynule zpomalit, před odbočením zkontrolovat tramvaj.',
        why: 'Jádro problému: neznalost trasy → pozdní reakce. Proto tohle trénuješ.',
        mistake: 'Pozdě jsi viděl „doleva", byl jsi blízko, řízl ostře + prudká brzda.' },

      { name: 'Kruhový objezd', lat: 50.0588, lng: 14.4210,
        command: 'Na kruháči ven',
        action: 'Před vjezdem zpomalit, dát přednost vozidlům v kruhu, při výjezdu blinkr vpravo.',
        why: 'V kruhu mají přednost vozidla už jedoucí v kruhu.' },

      { name: 'Doprava + připojovací pruh', lat: 50.0568, lng: 14.4258,
        command: 'Tady doprava',
        action: 'Dát přednost, při napojování NEpřejet plnou čáru, pořádně se rozhlédnout (zrcátko + rameno).',
        why: 'Plnou čáru nesmíš přejet ani částečně.',
        mistake: 'Přejel jsi trochu plnou čáru a málo se rozhlédl.' },

      { name: '5. května — sjezd „směr Vyšehrad"', lat: 50.0585, lng: 14.4272,
        command: 'Směr Vyšehrad',
        action: 'Vědět, že Vyšehrad = sjezd VPRAVO z 5. května. Včas se zařadit do pravého sjezdového pruhu.',
        why: 'Neznalost polohy cíle = pozdní/žádná reakce.',
        mistake: 'Nevěděl jsi, kde je Vyšehrad → komisař musel opakovat „doprava".' },
    ],
  },

  // -------------------------------------------------------------------------
  // BENZINKOVÉ TRASY (2026-06-06): start = OVĚŘENÉ zkušební centrum komisařů MHMP,
  // odbor dopravně správních agend, NAD VRŠOVSKOU HOROU 88/4, Praha 10-Bohdalec
  // (50.06122, 14.47397). Tam se adepti sejdou, udělají testy a komisař dá pokyny;
  // praktická jízda startuje odtud (doložený případ od ombudsmana: "odjezd z
  // Bohdalce, odbočka směr Eden — rovinka, sjezd z kopce, hlavní"). Komisař zmínil
  // jízdu "na benzinku", ale neznáme KTEROU → projíždíme VŠECHNY pumpy v okolí.
  // Seřazeno podle vzdálenosti od startu (klávesy 4–9 + dropdown). U startu je shluk
  // tří pump (MOL Nad Vršovskou horou ~210 m = stejná ulice, Shell ~290 m, MOL
  // Bohdalec I. ~320 m) — to jsou nejpravděpodobnější. Dvě pumpy směr Eden (Jižní
  // spojka) sedí na ombudsmanův popis. OMV 5.května (~2,2 km) je nejméně pravděpodobná.
  // Souřadnice [ověřeno] (Nominatim/OSM); sled odboček/jednosměrek NENÍ ověřený —
  // to si ověříme jízdou.
  // -------------------------------------------------------------------------
  {
    id: 'b-mol-vrsovska',
    name: 'Benzinka 1 — MOL Nad Vršovskou horou (~210 m, STEJNÁ ulice!)',
    summary:
      'Nejpravděpodobnější: MOL je na stejné ulici jako komisaři, ~210 m západně. Krátká rovná jízda po Nad Vršovskou horou. Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, Nad Vršovskou horou na západ',
        action: 'Klidný rozjezd, zrcátka + blinkr, jeď rovně po Nad Vršovskou horou, pumpa bude vpravo.',
        why: 'Ověřený start zkoušky = budova komisařů MHMP; MOL je na téže ulici.' },
      { name: 'CÍL — MOL Nad Vršovskou horou', lat: 50.06139, lng: 14.47106, // [ověřeno]
        command: 'Zajeď na čerpací stanici (MOL)',
        action: 'Včasný blinkr, zpomal, klidný vjezd na pumpu, rozhled, zastav u stojanu.',
        why: 'Krátká jízda po stejné ulici — soustřeď se na čistý vjezd a rozhled.',
        mistake: 'Hodnotí se včasný blinkr a kontrola zrcátek před vjezdem, ne prudké brzdění.' },
    ],
  },
  {
    id: 'b-shell',
    name: 'Benzinka 2 — Shell Bohdalecká (~290 m)',
    summary:
      'Krátká: od komisařů na Bohdalecké k Shell. Z Nad Vršovskou horou na Bohdaleckou a kousek na jih. Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, Nad Vršovskou horou na západ',
        action: 'Klidný rozjezd, zrcátka + blinkr, po Nad Vršovskou horou směr Bohdalecká.',
        why: 'Ověřený start zkoušky = budova zkušebních komisařů MHMP na Bohdalci.' },
      { name: 'Nad Vršovskou horou → Bohdalecká', lat: 50.06155, lng: 14.47030, // [ověřeno — křižovatka]
        command: 'Na Bohdaleckou, krátce na jih k Shell',
        action: 'Napojení na Bohdaleckou, drž pruh, pozor na chodce, připrav se na vjezd na pumpu vpravo.',
        why: 'Bohdalecká vede přímo k Shell pár desítek metrů.' },
      { name: 'CÍL — Shell Bohdalecká', lat: 50.06036, lng: 14.47015, // [ověřeno]
        command: 'Zajeď na čerpací stanici (Shell)',
        action: 'Včasný blinkr, zpomal, vjezd na pumpu — pozor na vozidla za sebou a chodce u vjezdu, zastav klidně u stojanu.',
        why: 'Vjezd na benzinku z hlavní je klasická zkušební situace — klid, rozhled, plynulost.',
        mistake: 'Tady se hodnotí vjezd: včasný blinkr, kontrola zrcátek, ne prudké brzdění.' },
    ],
  },
  {
    id: 'b-mol-bohdalec',
    name: 'Benzinka 3 — MOL Bohdalec I. (~320 m, na Bohdalecké)',
    summary:
      'Druhá MOL ve shluku u startu: na Bohdalecké hned vedle Shell. Od komisařů na Bohdaleckou a kousek na jih. Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, Nad Vršovskou horou na západ',
        action: 'Klidný rozjezd, po Nad Vršovskou horou směr Bohdalecká.',
        why: 'Ověřený start = budova komisařů MHMP na Bohdalci.' },
      { name: 'Nad Vršovskou horou → Bohdalecká', lat: 50.06155, lng: 14.47030, // [ověřeno — křižovatka]
        command: 'Na Bohdaleckou, na jih',
        action: 'Napojení na Bohdaleckou, drž pruh, pumpa bude kousek na jih vpravo.',
        why: 'MOL Bohdalec I. je na Bohdalecké hned vedle Shell.' },
      { name: 'CÍL — MOL Bohdalec I.', lat: 50.05914, lng: 14.47086, // [ověřeno]
        command: 'Zajeď na čerpací stanici (MOL)',
        action: 'Včasný blinkr, zpomal, klidný vjezd, rozhled, zastav u stojanu.',
        why: 'Vjezd na pumpu z hlavní — klid, rozhled, plynulost.',
        mistake: 'Hodnotí se včasný blinkr a kontrola zrcátek před vjezdem.' },
    ],
  },
  {
    id: 'b-chodovska',
    name: 'Benzinka 4 — OMV Chodovská (~660 m na jih)',
    summary:
      'Od komisařů dolů na Chodovskou k OMV. Trénuje sjezd z Bohdalce a řazení na Chodovské tepně. Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů směr jih (Chodovská)',
        action: 'Klidný rozjezd, sjezd z kopce dolů k Chodovské, kontrola rychlosti.',
        why: 'Ověřený start = budova komisařů MHMP na Bohdalci.' },
      { name: 'Chodovská — horní část', lat: 50.05674, lng: 14.47148, // [ověřeno]
        command: 'Na Chodovskou, sleduj pruhy',
        action: 'Napojení na Chodovskou, čti pruhy a semafory, jeď plynule, připrav se na pumpu vpravo.',
        why: 'Chodovská je širší tepna — orientace a řazení.' },
      { name: 'CÍL — OMV Chodovská', lat: 50.05555, lng: 14.47147, // [ověřeno]
        command: 'Zajeď na čerpací stanici (OMV)',
        action: 'Blinkr, zpomal, klidný vjezd na pumpu, rozhled, zastav u stojanu.',
        why: 'Vjezd na benzinku z tepny — předvídavost a klid.',
        mistake: 'Hodnotí se včasný blinkr a kontrola zrcátek před vjezdem.' },
    ],
  },
  {
    id: 'b-shell-jizni',
    name: 'Benzinka 5 — Shell Jižní spojka (~700 m, směr Eden)',
    summary:
      'Od komisařů na východ po Nad Vršovskou horou a dolů na Jižní spojku k Shell. Sedí na ombudsmanův popis „odbočka směr Eden — rovinka, sjezd z kopce, hlavní". Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, Nad Vršovskou horou na východ',
        action: 'Klidný rozjezd, po Nad Vršovskou horou na východ směr Eden / Jižní spojka.',
        why: 'Ověřený start = budova komisařů MHMP; „směr Eden" sedí na doložený případ.' },
      { name: 'Nad Vršovskou horou → sjezd na Jižní spojku', lat: 50.06154, lng: 14.47660, // [ověřeno — V konec ulice]
        command: 'Sjezd na Jižní spojku, směr Eden',
        action: 'Sjezd z kopce na hlavní (Jižní spojka), kontrola rychlosti, drž pruh.',
        why: 'Rovinka + sjezd z kopce na hlavní — přesně ombudsmanův popis.' },
      { name: 'CÍL — Shell Jižní spojka', lat: 50.05880, lng: 14.48330, // [ověřeno]
        command: 'Zajeď na čerpací stanici (Shell)',
        action: 'Včasný blinkr vpravo, zpomal, vjezd na pumpu z hlavní, rozhled, zastav u stojanu.',
        why: 'Vjezd na pumpu z rychlejší hlavní = včasné zařazení vpravo.',
        mistake: 'Hodnotí se včasné zařazení a klidný vjezd, ne prudké brzdění na poslední chvíli.' },
    ],
  },
  {
    id: 'b-orlen-jizni',
    name: 'Benzinka 6 — Orlen Jižní spojka (~840 m, směr Eden)',
    summary:
      'Jako pětka, jen o kousek dál po Jižní spojce k Orlen. Trénuje sjezd na hlavní a vjezd na pumpu z rychlejší silnice. Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, Nad Vršovskou horou na východ',
        action: 'Klidný rozjezd, po Nad Vršovskou horou na východ směr Eden / Jižní spojka.',
        why: 'Ověřený start = budova komisařů MHMP; „směr Eden" sedí na doložený případ.' },
      { name: 'Nad Vršovskou horou → sjezd na Jižní spojku', lat: 50.06154, lng: 14.47660, // [ověřeno — V konec ulice]
        command: 'Sjezd na Jižní spojku, směr východ',
        action: 'Sjezd z kopce na hlavní, kontrola rychlosti, drž pruh, pumpa bude dál vpravo.',
        why: 'Rovinka + sjezd z kopce na hlavní.' },
      { name: 'CÍL — Orlen Jižní spojka', lat: 50.05928, lng: 14.48515, // [ověřeno]
        command: 'Zajeď na čerpací stanici (Orlen)',
        action: 'Včasný blinkr vpravo, zpomal, vjezd na pumpu z hlavní, rozhled, zastav u stojanu.',
        why: 'Vjezd na pumpu z rychlejší hlavní = včasné zařazení vpravo.',
        mistake: 'Hodnotí se včasné zařazení a klidný vjezd, ne prudké brzdění na poslední chvíli.' },
    ],
  },
  {
    id: 'b-plynarny',
    name: 'Benzinka 7 — U Plynárny (~870 m JZ, dolů k Michli)',
    summary:
      'Od komisařů z kopce po Bohdalecké na jih a na nejbližší benzinku U Plynárny. Trénuje sjezd z Bohdalce do Michle. Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, z kopce na jihozápad',
        action: 'Klidný rozjezd, po Bohdalecké z kopce dolů směr Michle.',
        why: 'Ověřený start = budova komisařů MHMP na Bohdalci.' },
      { name: 'Bohdalecká — z kopce na jih', lat: 50.05870, lng: 14.47005, // [ověřeno — Bohdalecká]
        command: 'Po Bohdalecké dolů, pak vpravo k U Plynárny',
        action: 'Sjezd z kopce, kontrola rychlosti (zóna), odbočení vpravo směr U Plynárny.',
        why: 'Bohdalecká klesá z Bohdalce dolů k Michli.' },
      { name: 'CÍL — benzinka U Plynárny', lat: 50.05580, lng: 14.46270, // [ověřeno]
        command: 'Zajeď na čerpací stanici',
        action: 'Blinkr, zpomal, klidný vjezd, rozhled, zastav u stojanu.',
        why: 'Nejbližší pumpa na michelské straně — soustřeď se na čistý vjezd.',
        mistake: 'I u krátké jízdy se hodnotí blinkr a rozhled při vjezdu.' },
    ],
  },
  {
    id: 'b-5kvetna',
    name: 'Benzinka 8 — OMV 5. května (~2,2 km přes kopec, nejdelší)',
    summary:
      'Nejdelší a nejméně pravděpodobná (start je na opačné straně kopce): od komisařů přes Bohdalec a Michli až na magistrálu 5. května k OMV. Zato trénuje sjezd na hlavní tepnu + vjezd na pumpu (tvoje dnešní slabina). Souřadnice ověřené, sled odboček ověříme jízdou.',
    stops: [
      { name: 'Start — MHMP komisaři · Nad Vršovskou horou 88/4 (Bohdalec)', lat: 50.06122, lng: 14.47397, // [ověřeno — zkušební centrum]
        command: 'Vyjeď od komisařů, z kopce na jihozápad',
        action: 'Klidný rozjezd, po Bohdalecké z kopce dolů směr Michle.',
        why: 'Ověřený start = budova komisařů MHMP na Bohdalci.' },
      { name: 'Bohdalecká — z kopce na jih', lat: 50.05870, lng: 14.47005, // [ověřeno — Bohdalecká]
        command: 'Po Bohdalecké dolů na Michli',
        action: 'Sjezd z kopce, kontrola rychlosti, pokračuj přes Michli směr Michelská.',
        why: 'Přejezd z Bohdalce na michelskou stranu.' },
      { name: 'Michelská — přes Michli', lat: 50.04925, lng: 14.45916, // [ověřeno — Michelská]
        command: 'Po Michelské směr 5. května',
        action: 'Drž hlavní, sleduj směrové značení na magistrálu (5. května).',
        why: 'Michelská propojuje Michli s magistrálou.' },
      { name: 'Napojení na 5. května', lat: 50.05174, lng: 14.44434, // [ověřeno — úsek 5. května, Nusle]
        command: 'Připoj se na 5. května',
        action: 'Připojovací pruh: zrcátko + pohled přes rameno do mrtvého úhlu, plynně, NEpřejížděj plnou čáru.',
        why: 'Připojovací pruh je tvoje slabina ze zkoušky — natrénuj rozhled a plnou čáru.',
        mistake: 'Dnes jsi u připojování přejel plnou a málo se rozhlédl.' },
      { name: 'CÍL — OMV 5. května', lat: 50.05104, lng: 14.44657, // [ověřeno]
        command: 'Zajeď na čerpací stanici (OMV)',
        action: 'Včasný blinkr vpravo, zpomal, vjezd na pumpu — rozhlédnout, zastavit klidně u stojanu.',
        why: 'Vjezd na pumpu z magistrály = řazení vpravo s dostatečným předstihem.',
        mistake: 'Hodnotí se včasné zařazení a klidný vjezd, ne prudké brzdění na poslední chvíli.' },
    ],
  },
]

// Backward compatibility: default active route = Trasa C (most evidence-based).
window.ROUTE = window.ROUTES[0].stops
