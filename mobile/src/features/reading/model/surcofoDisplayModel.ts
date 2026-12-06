export interface SurcofoQuickSummary {
  summaryNl: string;
  exampleSerto: string;
  exampleLat: string;
  exampleNl: string;
}

const LEADING_SECTION_CODE_RE = /^(?:[A-Z]:\s*|\d+\)\s*)/;
const INLINE_GRAMMAR_REF_RE = /\s*\(G\.\d+[a-z]?(?:\s*,\s*G\.\d+[a-z]?)*\)/gi;

/**
 * Strips textbook numbering prefixes (e.g. "A: ", "J: ", "1) ") and inline
 * cross-reference codes (e.g. "(G.5a)") from Surcofo sub-section headings and jump chips.
 */
export function cleanSurcofoHeading(raw: string): string {
  return raw
    .replace(LEADING_SECTION_CODE_RE, "")
    .replace(INLINE_GRAMMAR_REF_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Curated "In het kort" worked-example cards for each of the 12 Surcofo
 * grammar topics (4.1 through 4.12) to ground abstract matrices in a concrete example.
 */
export const SURCOFO_QUICK_SUMMARIES: Record<string, SurcofoQuickSummary> = {
  "4.1": {
    summaryNl:
      "Het bepaald lidwoord past zich aan het geslacht en getal aan: u (mannelijk), i (vrouwelijk) en a + medeklinkerverdubbeling (meervoud).",
    exampleSerto: "ܐܘ ܒܰܝܬܐ / ܐܝ ܩܪܝܬ݂ܐ / ܐܰܒ ܒܳܬܶܐ",
    exampleLat: "u bayto / i qriṯo / ab bote",
    exampleNl: "het huis / het dorp / de huizen",
  },
  "4.2": {
    summaryNl:
      "Voornaamwoorden bestaan zowel los (ono = ik) als vastgehecht aan het einde van een zelfstandig naamwoord of voorzetsel.",
    exampleSerto: "ܐܳܢܐ / ܐܘ ܒܰܝܬܰܝܕ݂ܝ",
    exampleLat: "ono / u baytayḏi",
    exampleNl: "ik / mijn huis",
  },
  "4.3": {
    summaryNl:
      "Pseudo-werkwoorden zoals kët- (hebben/er is) en layt- (niet hebben) gedragen zich als werkwoorden maar worden met achtervoegsels vervoegd.",
    exampleSerto: "ܟܷܬܠܝ ܒܰܝܬܐ ܪܰܒܐ",
    exampleLat: "këtli bayto rabo",
    exampleNl: "ik heb een groot huis",
  },
  "4.4": {
    summaryNl:
      "Regelmatige werkwoorden bouwen al hun vormen rond drie medeklinkers (de wortel) in vaste stammen (I, II en III).",
    exampleSerto: "ܟܳܟܳܬ݂ܰܘ / ܟܬ݂ܝܘܠܶܗ",
    exampleLat: "kokoṯaw / kṯiwle",
    exampleNl: "hij schrijft / hij schreef",
  },
  "4.5": {
    summaryNl:
      "Veelgebruikte werkwoorden zoals gaan, komen en zeggen hebben verkorte of afwijkende stammen die je het best als geheel herkent.",
    exampleSerto: "ܟܳܐܙܙܶܗ / ܐܰܙܙܶܗ",
    exampleLat: "kozze / azze",
    exampleNl: "hij gaat / hij ging",
  },
  "4.6": {
    summaryNl:
      "Wanneer een wortel een zwakke letter (zoals olaf, waw of yud) bevat, veranderen de klinkers bij vervoeging volgens vaste patronen.",
    exampleSerto: "ܟܳܚܳܙܶܐ / ܚܙܶܠܶܗ",
    exampleLat: "koḥoze / ḥzele",
    exampleNl: "hij ziet / hij zag",
  },
  "4.7": {
    summaryNl:
      "Passieve vormen drukken uit dat iets gebeurt met het onderwerp, vaak herkenbaar aan het voorvoegsel m- of een klinkerwissel.",
    exampleSerto: "ܡܷܟܬ݂ܰܘ / ܡܷܩܪܶܐ",
    exampleLat: "mëkṯaw / mëqre",
    exampleNl: "werd geschreven / werd gelezen",
  },
  "4.8": {
    summaryNl:
      "In de verleden tijd geeft een L-achtervoegsel aan wie de handeling uitvoert: -li (ik), -lux (jij m.), -le (hij), -la (zij).",
    exampleSerto: "ܫܡܷܥܠܝ / ܫܡܷܥܠܶܗ",
    exampleLat: "šmëcli / šmëcle",
    exampleNl: "ik hoorde / hij hoorde",
  },
  "4.9": {
    summaryNl:
      "Het lijdend of meewerkend voorwerp wordt vaak direct als achtervoegsel aan het werkwoord vastgeplakt.",
    exampleSerto: "ܚܙܶܠܝܠܶܗ",
    exampleLat: "ḥzelile",
    exampleNl: "ik zag hem",
  },
  "4.10": {
    summaryNl:
      "Tijden worden gevormd met voorvoegsels zoals ko- (tegenwoordige tijd) en gëd- (toekomst), of het achtervoegsel -wa (verleden).",
    exampleSerto: "ܟܳܐܟ݂ܷܠ / ܓܷܕ ܐܳܟ݂ܷܠ / ܟܳܐܟ݂ܷܠܘܰܐ",
    exampleLat: "koxël / gëd oxël / koxëlwa",
    exampleNl: "hij eet / hij zal eten / hij at vroeger",
  },
  "4.11": {
    summaryNl:
      "Telwoorden van 1 tot en met 10 hebben een mannelijke en vrouwelijke vorm; rangtelwoorden geven de volgorde aan (eerste, tweede).",
    exampleSerto: "ܚܰܐ / ܚܕ݂ܐ / ܩܰܡܳܝܐ",
    exampleLat: "ḥa / ḥḏo / qamoyo",
    exampleNl: "een (m.) / een (vr.) / eerste",
  },
  "4.12": {
    summaryNl:
      "De weekdagen, maanden en seizoenen combineren traditionele Syrische namen met alledaagse vormen uit Tur Abdin.",
    exampleSerto: "ܚܰܕ݂ܒܫܰܒܐ / ܪܰܒܝܥܐ",
    exampleLat: "ḥaḏbšabo / rabico",
    exampleNl: "zondag / lente",
  },
};

export function getSurcofoQuickSummary(sourceSection: string): SurcofoQuickSummary | null {
  return SURCOFO_QUICK_SUMMARIES[sourceSection] ?? null;
}
