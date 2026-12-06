/**
 * Learner-facing Dutch glossary for Surayt linguistic terms appearing in
 * Qeryono grammar exercises. Supports tappable term chips in GroupedGrammarCard.
 */
export interface GrammarTermDefinition {
  key: string;
  suraytLat: string;
  suraytSerto: string;
  labelNl: string;
  explanationNl: string;
  exampleNl: string;
}

const GRAMMAR_TERM_GLOSSARY: Record<string, GrammarTermDefinition> = {
  serso: {
    key: "serso",
    suraytLat: "šëršo",
    suraytSerto: "ܫܷܪܫܐ",
    labelNl: "Wortel",
    explanationNl:
      "De drie (soms vier) basismedeklinkers waaruit verwante werkwoorden en naamwoorden in het Surayt worden gevormd.",
    exampleNl:
      "Uit de wortel k-ṯ-w ontstaan kokoṯaw (hij schrijft), kṯowo (boek) en kaṯowo (schrijver).",
  },
  kaylo: {
    key: "kaylo",
    suraytLat: "kaylo",
    suraytSerto: "ܟܰܝܠܐ",
    labelNl: "Stamvorm",
    explanationNl:
      "Het vervoegingspatroon van een werkwoord: stam I (basisbetekenis), stam II (intensief of overgankelijk) en stam III (causatief, iets laten doen).",
    exampleNl: "Stam I: yolaf (leren) tegenover stam III: molaf (onderwijzen).",
  },
  zabno_d_ucdo: {
    key: "zabno_d_ucdo",
    suraytLat: "zabno d ucdo",
    suraytSerto: "ܙܰܒܢܐ ܕܐܘܥܕܐ",
    labelNl: "Tegenwoordige tijd",
    explanationNl:
      "De tegenwoordige tijd, meestal herkenbaar aan het voorvoegsel 'ko-' of 'kë-' voor de werkwoordsstam.",
    exampleNl: "komaḥke (hij spreekt), koqorina (wij lezen).",
  },
  zabno_d_safec: {
    key: "zabno_d_safec",
    suraytLat: "zabno d šafëc",
    suraytSerto: "ܙܰܒܢܐ ܕܫܰܦܷܥ",
    labelNl: "Verleden tijd",
    explanationNl:
      "De verleden tijd zonder 'ko-'. Met '-wa' (zabno d šafëcwa) wordt een gewoonte of voltooid verleden tijd uitgedrukt.",
    exampleNl: "mërle (hij zei), ëḏciwayna (wij wisten destijds).",
  },
  farsufo: {
    key: "farsufo",
    suraytLat: "farṣufo",
    suraytSerto: "ܦܰܪܨܘܦܐ",
    labelNl: "Persoon",
    explanationNl:
      "De grammaticale persoon: 1e persoon (ik/wij), 2e persoon (jij/jullie) of 3e persoon (hij/zij).",
    exampleNl: "ono (1e ev.), aḥna (1e mv.), hiye / hiya (3e ev.), hënne (3e mv.).",
  },
  hdonoyo: {
    key: "hdonoyo",
    suraytLat: "ḥḏonoyo",
    suraytSerto: "ܚܕ݂ܳܢܳܝܐ",
    labelNl: "Enkelvoud",
    explanationNl:
      "De enkelvoudsvorm van een naamwoord, bijvoeglijk naamwoord of werkwoord (lidwoord 'u' voor mannelijk, 'i' voor vrouwelijk).",
    exampleNl: "u zago (de haan), i cayno (het oog).",
  },
  sagiyonoyo: {
    key: "sagiyonoyo",
    suraytLat: "sagiyonoyo",
    suraytSerto: "ܣܰܓܝـܝܳܢܳܝܐ",
    labelNl: "Meervoud",
    explanationNl:
      "De meervoudsvorm (meestal lidwoord 'a-' met assimilatie en uitgang '-e' of '-oṯe').",
    exampleNl: "az zage (de hanen), ac caynoṯe (de ogen).",
  },
  gawronoyo: {
    key: "gawronoyo",
    suraytLat: "gawronoyo",
    suraytSerto: "ܓܰܘܪܳܢܳܝܐ",
    labelNl: "Mannelijk",
    explanationNl: "De mannelijke vorm van een naamwoord, bijvoeglijk naamwoord of werkwoord.",
    exampleNl: "u rucyo (de herder), yatiwo (zittend, m.).",
  },
  attonoyo: {
    key: "attonoyo",
    suraytLat: "aṯtonoyo",
    suraytSerto: "ܐܰܬ݂ܬܳܢܳܝܐ",
    labelNl: "Vrouwelijk",
    explanationNl:
      "De vrouwelijke vorm (lišono d aṯto), vaak herkenbaar aan '-to', '-ayto' of '-ono'.",
    exampleNl: "i aṯto (de vrouw), yatëwto (zittend, vr.).",
  },
  esoro_di_mrimonuto: {
    key: "esoro_di_mrimonuto",
    suraytLat: "esoro di mrimonuṯo",
    suraytSerto: "ܐܶܣܳܪܐ ܕܝ ܡܪܝܡܳܢܘܬ݂ܐ",
    labelNl: "Ontkenning",
    explanationNl:
      "Het ontkennende woord 'lo' (niet), dat voor een klinker vaak versmelt tot 'l-'.",
    exampleNl: "lo + ëzze wordt lëzze (hij ging niet); lo + hule wordt lule (hij gaf niet).",
  },
  esoro: {
    key: "esoro",
    suraytLat: "esoro",
    suraytSerto: "ܐܶܣܳܪܐ",
    labelNl: "Voegwoord / voorzetsel",
    explanationNl:
      "Een verbindingswoord zoals 'd-' (van, dat, om te), 'w' (en), 'cal' (over) of 'b' (in).",
    exampleNl: "syomo du ḥamro (het maken van de wijn).",
  },
  dalqubloyo: {
    key: "dalqubloyo",
    suraytLat: "dalqubloyo",
    suraytSerto: "ܕܰܠܩܘܒܠܳܝܐ",
    labelNl: "Tegengestelde",
    explanationNl: "Een woord of zin met precies de omgekeerde betekenis (antoniem).",
    exampleNl:
      "komo (zwart) tegenover ḥeworo (wit); kibe (hij kan) tegenover laybe (hij kan niet).",
  },
  dumyoyo: {
    key: "dumyoyo",
    suraytLat: "dumyoyo",
    suraytSerto: "ܕܘܡܝܳـܝܐ",
    labelNl: "Synoniem",
    explanationNl: "Een ander Surayt-woord met dezelfde of bijna dezelfde betekenis.",
    exampleNl: "disa en naqla ḥreto (opnieuw); cayla en iqarṯo (familie).",
  },
  esmo_meltoyo: {
    key: "esmo_meltoyo",
    suraytLat: "ëšmo mëlṯoyo",
    suraytSerto: "ܐܷܫܡܐ ܡܷܠܬ݂ܳܝܐ",
    labelNl: "Verbaal naamwoord",
    explanationNl:
      "Een zelfstandig naamwoord dat rechtstreeks van een werkwoord is afgeleid en de handeling zelf benoemt.",
    exampleNl:
      "Van kosoyam (maken) komt syomo (het maken); van košote (drinken) komt štoyo (het drinken).",
  },
  fuqdono: {
    key: "fuqdono",
    suraytLat: "fuqdono",
    suraytSerto: "ܦܘܩܕܳܢܐ",
    labelNl: "Gebiedende wijs",
    explanationNl:
      "De bevelvorm van een werkwoord om iemand aan te sporen iets te doen (enkelvoud en meervoud op '-u' of '-aw').",
    exampleNl: "ḥur (kijk!), ḥuru (kijk, jullie!); dcar (keer terug!).",
  },
  hosusoyo: {
    key: "hosusoyo",
    suraytLat: "ḥošušoyo",
    suraytSerto: "ܚܳܫܘܫܳܝܐ",
    labelNl: "Passief / lijdend",
    explanationNl:
      "De lijdende vorm van een werkwoord, waarbij het onderwerp de handeling ondergaat.",
    exampleNl: "komëkṯaw (het wordt geschreven), kṯiw (het werd geschreven).",
  },
  cobudo: {
    key: "cobudo",
    suraytLat: "cobuḏo",
    suraytSerto: "ܥܳܒܘܕ݂ܐ",
    labelNl: "Actief / handelend",
    explanationNl:
      "De bedrijvende vorm van een werkwoord, waarbij het onderwerp de handeling zelf uitvoert.",
    exampleNl: "kokoṯaw (hij schrijft), komadcar (hij geeft terug).",
  },
};

export function getGrammarTermDefinition(key: string): GrammarTermDefinition | null {
  return GRAMMAR_TERM_GLOSSARY[key] ?? null;
}
