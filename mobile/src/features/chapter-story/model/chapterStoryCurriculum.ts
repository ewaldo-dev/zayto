import type { LearningPathDefinition } from "../../../engine/learningPathDefinition";
import { getLearningPath } from "../../../engine/learningPathMeta";

export interface StoryComprehensionQuestion {
  id: string;
  promptNl: string;
  correctOptionNl: string;
  distractorsNl: readonly [string, string, string];
  explanationNl: string;
}

export interface ChapterStoryDefinition {
  id: string;
  sourceSection: string;
  familyLessonPrefix: string;
  /** The chapter that opens the story. It comes from the learning path, not from the content. */
  afterLessonId: string;
  titleNl: string;
  titleSuraytLat: string;
  titleSuraytSerto: string;
  contextIntroNl: string;
  questions: readonly [StoryComprehensionQuestion, StoryComprehensionQuestion];
}

/**
 * Anti-spoiler invariant: each story's single-sentence `contextIntroNl` activates
 * the learner's top-down schema (who, general situation) and must never reveal or
 * hint at the answer to either of its two comprehension questions.
 */
const STORY_CONTENTS: readonly Omit<ChapterStoryDefinition, "afterLessonId">[] = [
  {
    id: "story_04_iqartho",
    sourceSection: "1.4.1",
    familyLessonPrefix: "lesson_04",
    titleNl: "De familie Be Marawge",
    titleSuraytLat: "Iqarṯo",
    titleSuraytSerto: "ܐܝܩܰܪܬ݂ܐ",
    contextIntroNl:
      "Je maakt kennis met Saro, Aday en hun gezin Be Marawge, die vanuit Tur Abdin naar Nederland kwamen en nauw contact houden met familie.",
    questions: [
      {
        id: "q_04_1",
        promptNl: "Welk werk doen Aday en Saro in Nederland?",
        correctOptionNl: "Aday is leraar op school en Saro werkt in een kledingwinkel",
        distractorsNl: [
          "Aday werkt bij de gemeente en Saro is arts in het ziekenhuis",
          "Aday is architect in Amsterdam en Saro werkt op een school",
          "Aday runt een juwelierszaak en Saro werkt op een kantoor",
        ],
        explanationNl:
          "In het verhaal staat dat Aday als leraar op school werkt en Saro in een kledingwinkel in de stad.",
      },
      {
        id: "q_04_2",
        promptNl: "Hoe houden ze contact met hun familie in Tur Abdin?",
        correctOptionNl: "Ze bellen regelmatig en bezoeken elkaar elk jaar of om de twee jaar",
        distractorsNl: [
          "Ze schrijven elke maand brieven maar reizen er niet meer heen",
          "De familie uit Tur Abdin is intussen helemaal naar Nederland verhuisd",
          "Alleen de ouders bellen elkaar tijdens feestdagen",
        ],
        explanationNl:
          "Ze bellen van tijd tot tijd, de kinderen spreken met neven en nichten en ze bezoeken elkaar elk jaar of om de twee jaar.",
      },
    ],
  },
  {
    id: "story_06_bayto",
    sourceSection: "1.6.1",
    familyLessonPrefix: "lesson_06",
    titleNl: "Een eigen huis bouwen",
    titleSuraytLat: "Bayto",
    titleSuraytSerto: "ܒܰܝܬܐ",
    contextIntroNl:
      "Saro en Aday maken plannen om zelf een eigen huis te laten bouwen en regelen alle stappen voor de bouw.",
    questions: [
      {
        id: "q_06_1",
        promptNl: "Waarom besluiten Saro en Aday om een huis te bouwen?",
        correctOptionNl: "Omdat de huur van hun huis te hoog is",
        distractorsNl: [
          "Omdat ze voor hun werk naar Berlijn willen verhuizen",
          "Omdat hun oude huis door een storm beschadigd raakte",
          "Omdat hun kinderen naar een andere stad gaan verhuizen",
        ],
        explanationNl:
          "De huur van hun huis is hoog, waardoor ze besluiten een perceel te zoeken en zelf een huis te bouwen.",
      },
      {
        id: "q_06_2",
        promptNl: "Waarom duurde het even voordat ze een bouwbedrijf vonden?",
        correctOptionNl: "Omdat ze met veel bedrijven spraken en onderhandelden",
        distractorsNl: [
          "Omdat de gemeente hun bouwvergunning eerst afwees",
          "Omdat de architect de plattegrond nog moest afmaken",
          "Omdat er geen stenen en ramen op voorraad waren",
        ],
        explanationNl:
          "De gemeente gaf binnen een maand vergunning, maar ze spraken en onderhandelden met veel bouwbedrijven voordat ze er een kozen.",
      },
    ],
  },
  {
    id: "story_13_cedo-zcuro",
    sourceSection: "1.13.1",
    familyLessonPrefix: "lesson_13",
    titleNl: "Kerstmis in Zweden",
    titleSuraytLat: "Ceḏo zcuro bu Swed",
    titleSuraytSerto: "ܥܶܕ݂ܐ ܙܥܘܪܐ ܒܘ ܣܘܶܕܐ",
    contextIntroNl:
      "Het gezin Be Marawge vliegt met Kerstmis naar Aday's broer Jakob in Zweden om samen het feest te vieren.",
    questions: [
      {
        id: "q_13_1",
        promptNl: "Wat deed de familie op Kerstdag voordat de cadeaus werden verdeeld?",
        correctOptionNl: "Ze gingen naar de kerk en aten samen de kerststoofpot marga",
        distractorsNl: [
          "Ze maakten een boottocht door het centrum van Stockholm",
          "Ze gingen eerst naar het vliegveld om familie op te halen",
          "Ze kochten op de markt nog snel nieuwe winterkleding",
        ],
        explanationNl:
          "Op Kerstdag gingen ze mooi gekleed naar de kerk, keerden naar huis terug, aten marga en verdeelden daarna de cadeaus.",
      },
      {
        id: "q_13_2",
        promptNl: "Wanneer vloog de familie Be Marawge terug naar Nederland?",
        correctOptionNl: "Na Nieuwjaar",
        distractorsNl: [
          "Op de avond van eerste kerstdag",
          "Twee dagen na Kerstmis",
          "Pas aan het einde van januari",
        ],
        explanationNl:
          "De familie bleef tot Nieuwjaar in Zweden en vloog na Nieuwjaar terug naar Nederland.",
      },
    ],
  },
  {
    id: "story_15_spor",
    sourceSection: "1.15.1",
    familyLessonPrefix: "lesson_15",
    titleNl: "Sport en beweging",
    titleSuraytLat: "Spor",
    titleSuraytSerto: "ܣܦ݁ܳܪ",
    contextIntroNl: "Gabriyel denkt erover na om een sport te kiezen die goed bij hem past.",
    questions: [
      {
        id: "q_15_1",
        promptNl: "Waarom wil Gabriyel graag gaan sporten?",
        correctOptionNl: "Om bij te komen van de inspanningen en zorgen van zijn studie",
        distractorsNl: [
          "Omdat zijn arts hem heeft gezegd meer te zwemmen",
          "Omdat hij professioneel sporter op de Olympische Spelen wil worden",
          "Omdat een sportclub verplicht is aan de universiteit",
        ],
        explanationNl:
          "Gabriyel is erg betrokken bij zijn studie en wil van tijd tot tijd sporten om bij te komen van de inspanningen en zorgen.",
      },
      {
        id: "q_15_2",
        promptNl: "Waar schrijft Gabriyel zich uiteindelijk in?",
        correctOptionNl: "Bij de Aramese/Assyrische voetbalvereniging",
        distractorsNl: [
          "Bij een zwemvereniging in Amsterdam",
          "Bij een judoclub van de universiteit",
          "Bij een wielervereniging buiten de stad",
        ],
        explanationNl:
          "Aan het einde van het verhaal schrijft Gabriyel zich in bij de voetbalvereniging van de Arameeërs/Assyriërs.",
      },
    ],
  },
  {
    id: "story_07_suqo",
    sourceSection: "1.7.1",
    familyLessonPrefix: "lesson_07",
    titleNl: "Het menselijk lichaam",
    titleSuraytLat: "Gušmo",
    titleSuraytSerto: "ܓܘܫܡܐ",
    contextIntroNl:
      "Dit verhaal legt uit hoe de delen van het lichaam, het skelet, de huid en de vijf zintuigen samenwerken.",
    questions: [
      {
        id: "q_07_1",
        promptNl: "Waarmee wordt de huid in het verhaal vergeleken?",
        correctOptionNl: "Met een jas die het lichaam beschermt tegen ziekten",
        distractorsNl: [
          "Met een dak dat de spieren op hun plaats houdt",
          "Met een spiegel die laat zien hoe je je voelt",
          "Met een brug tussen de handen en de voeten",
        ],
        explanationNl:
          "In het verhaal staat dat de huid een soort jas voor het lichaam is en beschermt tegen ziekten.",
      },
      {
        id: "q_07_2",
        promptNl: "Welke functie hebben de botten volgens de tekst?",
        correctOptionNl: "Ze vormen het skelet, verstevigen de spieren en beschermen organen",
        distractorsNl: [
          "Ze sturen de vijf zintuigen aan vanuit het hoofd",
          "Ze zorgen ervoor dat je kunt ruiken en proeven",
          "Ze vervangen de huid wanneer iemand ziek wordt",
        ],
        explanationNl:
          "Het skelet bestaat uit botten, verstevigt de spieren en beschermt de binnenste organen tegen een botsing.",
      },
    ],
  },
  {
    id: "story_05_madrasto",
    sourceSection: "1.5.1",
    familyLessonPrefix: "lesson_05",
    titleNl: "Aday op school",
    titleSuraytLat: "Madrašto",
    titleSuraytSerto: "ܡܰܕܪܰܫܬܐ",
    contextIntroNl:
      "Aday leert eerst Nederlands, wordt daarna leraar Surayt en praat in de klas met studenten Karin en Marta over waarom zij Surayt leren.",
    questions: [
      {
        id: "q_05_1",
        promptNl: "Waarom wil de Nederlandse studente Karin Surayt leren?",
        correctOptionNl: "Omdat ze Aramese/Assyrische vrienden heeft en hen wil begrijpen",
        distractorsNl: [
          "Omdat ze binnenkort voor haar werk naar Tur Abdin verhuist",
          "Omdat Surayt een verplicht vak is op haar opleiding",
          "Omdat ze zelf lerares wil worden op dezelfde school",
        ],
        explanationNl:
          "Karin vertelt aan Aday dat ze Aramese/Assyrische vrienden heeft en hen wil begrijpen wanneer ze samen zijn.",
      },
      {
        id: "q_05_2",
        promptNl: "Wat zegt Marta over haar eigen motivatie om Surayt te leren?",
        correctOptionNl:
          "Het is haar taal, een deel van haar identiteit en leren is het tweede licht",
        distractorsNl: [
          "Ze wil alleen Nederlands oefenen met haar klasgenoten",
          "Ze leert de taal alleen voor haar examen dit jaar",
          "Ze wil vooral een reisprogramma naar Midyat lezen",
        ],
        explanationNl:
          "Marta zegt dat Surayt haar taal en een deel van haar identiteit is, en sluit af met dat leren het tweede licht is.",
      },
    ],
  },
  {
    id: "story_11_jule-w-gawne",
    sourceSection: "1.11.1",
    familyLessonPrefix: "lesson_11",
    titleNl: "Kleding en kleuren in Saro's winkel",
    titleSuraytLat: "Jule w Gawne",
    titleSuraytSerto: "ܔܘܠܶܐ ܘ ܓܰܘܢܶܐ",
    contextIntroNl:
      "Saro is manager van een kledingzaak en ordent alle kleding, kleuren en accessoires zorgvuldig voor haar klanten.",
    questions: [
      {
        id: "q_11_1",
        promptNl: "Hoe deelt Saro de kleding in de winkel in?",
        correctOptionNl: "Eerst op afdeling en kledingstuk, daarna op kleur",
        distractorsNl: [
          "Op prijs van goedkoop naar duur in een lange rij",
          "Op alfabetische volgorde van de merknaam",
          "Alleen op seizoen zonder aparte afdelingen",
        ],
        explanationNl:
          "Saro maakt aparte afdelingen voor mannen, vrouwen, kinderen en jeugd, scheidt de kledingstukken en ordent ze daarna op kleur.",
      },
      {
        id: "q_11_2",
        promptNl: "Waar legt Saro kleine artikelen zoals sokken, mutsen en oorbellen neer?",
        correctOptionNl: "In mandjes op de tafels",
        distractorsNl: [
          "Op hoge planken achter de kassa",
          "In gesloten dozen in het magazijn",
          "Aan kapstokken bij de ingang",
        ],
        explanationNl:
          "Kleinere dingen zoals sokken, mutsen, ondergoed en sieraden zet ze netjes in de mandjes op de tafels.",
      },
    ],
  },
  {
    id: "story_16_tlobo-w-gworo",
    sourceSection: "1.16.1",
    familyLessonPrefix: "lesson_16",
    titleNl: "De verloving van Maryam en Yohannes",
    titleSuraytLat: "Ṭlobo w Gworo",
    titleSuraytSerto: "ܛܠܳܒܐ ܘܓܘܳܪܐ",
    contextIntroNl:
      "Maryam en Yohannes leren elkaar kennen en besluiten zich met beide families volgens traditie te verloven.",
    questions: [
      {
        id: "q_16_1",
        promptNl: "Waar leerden Maryam en Yohannes elkaar kennen?",
        correctOptionNl: "Tijdens de pauze op de Universiteit van Amsterdam",
        distractorsNl: [
          "Op een verjaardagsfeest bij de familie Be Marawge",
          "In de kledingwinkel waar Saro manager is",
          "Tijdens een groepsreis naar Tur Abdin",
        ],
        explanationNl:
          "Maryam studeert rechten aan de Universiteit van Amsterdam en ontmoet Yohannes daar in de pauze bij een kop koffie.",
      },
      {
        id: "q_16_2",
        promptNl: "Wat nam Yohannes mee op de dag van de verloving?",
        correctOptionNl: "Een verlovingskruis, een bos bloemen en zoetigheden",
        distractorsNl: [
          "Een nieuw horloge, boeken en een uitnodiging",
          "Een gouden ring en een kerststoofpot",
          "Een fotoalbum en kaartjes voor het vliegtuig",
        ],
        explanationNl:
          "Yohannes kocht een verlovingskruis met bloemen en zoetigheden, en deed het kruis na het koffiedrinken bij Maryam om.",
      },
    ],
  },
  {
    id: "story_17_mazlo-l-turabdin",
    sourceSection: "2.1.1",
    familyLessonPrefix: "lesson_17",
    titleNl: "Simon reist naar Tur Abdin",
    titleSuraytLat: "Lhiqoye ne l Ṭurcabdin",
    titleSuraytSerto: "ܠܗܝܩܳܝܶܐ ܢܶܐ ܠܛܘܪܥܰܒܕܝܢ",
    contextIntroNl:
      "De achttienjarige Simon hoort over een groepsreis naar Tur Abdin en wil er graag bij zijn.",
    questions: [
      {
        id: "q_17_1",
        promptNl: "Hoe hoorde Simon over de reis naar Tur Abdin?",
        correctOptionNl: "Hij las een brief op de deur van de Aramese/Assyrische vereniging",
        distractorsNl: [
          "Zijn oom uit Berlijn belde hem om het te vertellen",
          "Hij zag een advertentie op de universiteit van Groningen",
          "Zijn ouders verrasten hem tijdens Kerstmis met tickets",
        ],
        explanationNl:
          "Op de deur van de vereniging hing een brief met de reisaankondiging naar Tur Abdin die zijn aandacht trok.",
      },
      {
        id: "q_17_2",
        promptNl: "Via welke route reist de groep volgens het programma?",
        correctOptionNl:
          "Met het vliegtuig van Amsterdam naar Diyarbakir en per auto langs klooster Zafaran",
        distractorsNl: [
          "Met de trein vanuit Berlijn rechtstreeks naar Midyat",
          "Met de auto vanuit Nederland door heel Europa",
          "Met het vliegtuig via Stockholm naar een strandplaats",
        ],
        explanationNl:
          "De groep vliegt vanuit Amsterdam naar Diyarbakir en reist per auto langs het klooster Zafaran verder naar Tur Abdin.",
      },
    ],
  },
  {
    id: "story_19_me-turabdin-l-berlin",
    sourceSection: "2.3.1",
    familyLessonPrefix: "lesson_19",
    titleNl: "Barsawmo van Tur Abdin naar Berlijn",
    titleSuraytLat: "U Barṣawmo u Awrupa",
    titleSuraytSerto: "ܐܘ ܒܰܪܨܰܘܡܐ ܘ ܐܰܘܪܘܦ݁ܰܐ",
    contextIntroNl:
      "Saro's broer Barsawmo verhuist met zijn gezin naar Duitsland en bouwt daar een nieuw bestaan op.",
    questions: [
      {
        id: "q_19_1",
        promptNl: "Waarom kozen Barsawmo en zijn vrouw voor Berlijn?",
        correctOptionNl: "Omdat ze daar veel familieleden en kennissen hadden",
        distractorsNl: [
          "Omdat Barsawmo daar al een vaste baan had gekregen",
          "Omdat zijn kinderen daar op de universiteit studeerden",
          "Omdat ze daar al een eigen huis bezaten",
        ],
        explanationNl:
          "In Berlijn hadden ze veel familieleden en kennissen, die hen na aankomst ook hielpen tot ze een huis konden huren.",
      },
      {
        id: "q_19_2",
        promptNl: "Hoe lukte het Barsawmo en Hana om hun juwelierszaak te openen?",
        correctOptionNl: "Hun familieleden leenden hen royaal geld",
        distractorsNl: [
          "Ze kregen een gratis winkelpand van de gemeente",
          "Ze verkochten eerst hun nieuwe auto in Berlijn",
          "Barsawmo werkte eerst vijf jaar bij een bouwbedrijf",
        ],
        explanationNl:
          "Ze vroegen familieleden om hulp, leenden geld, openden een kleine juwelierszaak en betaalden de schulden later terug uit de winst.",
      },
    ],
  },
  {
    id: "story_20_yulfono",
    sourceSection: "2.4.1",
    familyLessonPrefix: "lesson_20",
    titleNl: "Marta kiest een nieuwe studie",
    titleSuraytLat: "I Marta w i qrayto",
    titleSuraytSerto: "ܐܝ ܡܰܪܬܰܐ ܘ ܐܝ ܩܪܰܝܬܐ",
    contextIntroNl:
      "Na een lastige start met rechten bezoekt Marta open dagen bij verschillende universiteiten totdat ze de studie vindt die echt bij haar past.",
    questions: [
      {
        id: "q_20_1",
        promptNl: "Waarom stopte Marta met haar studie rechten in Groningen?",
        correctOptionNl:
          "Omdat ze de studie niet leuk vond en er met gemengde gevoelens aan was begonnen",
        distractorsNl: [
          "Omdat ze geen kamer kon vinden in de buurt van Groningen",
          "Omdat haar cijfers op de middelbare school te laag waren",
          "Omdat ze onverwacht werd ingeloot voor geneeskunde",
        ],
        explanationNl:
          "Marta wilde eigenlijk dokter worden, begon met gemengde gevoelens aan rechten en stopte na enkele maanden omdat ze het niet leuk vond.",
      },
      {
        id: "q_20_2",
        promptNl: "Welke studie gaat Marta uiteindelijk volgen en waar?",
        correctOptionNl: "Engelse taal en literatuur aan de Universiteit Leiden",
        distractorsNl: [
          "Psychologie aan de Vrije Universiteit in Amsterdam",
          "Pedagogiek aan de universiteit van Enschede",
          "Geneeskunde aan de universiteit van Groningen",
        ],
        explanationNl:
          "Uiteindelijk schreef Marta zich in bij de Universiteit Leiden voor Engelse taal en literatuur om later docent Engels te worden.",
      },
    ],
  },
  {
    id: "story_21_sohdutho-du-qloco",
    sourceSection: "2.5.1",
    familyLessonPrefix: "lesson_21",
    titleNl: "Barsawmo haalt zijn rijbewijs in Duitsland",
    titleSuraytLat: "U qloco b Almanya",
    titleSuraytSerto: "ܐܘ ܩܠܳܥܐ ܒܐܰܠܡܰܐܢܝܰܐ",
    contextIntroNl:
      "Omdat zijn rijbewijs uit Tur Abdin niet wordt erkend in Berlijn, volgt Barsawmo rijlessen, koopt een gebruikte auto en maakt een ongeluk mee.",
    questions: [
      {
        id: "q_21_1",
        promptNl: "Waarom koos het gezin eerst voor een gebruikte auto?",
        correctOptionNl:
          "Omdat ze net de winkel hadden geopend en nog geen nieuwe auto konden kopen",
        distractorsNl: [
          "Omdat nieuwe auto's een jaar levertijd hadden in Berlijn",
          "Omdat Barsawmo zijn rijbewijs alleen voor kleine auto's gold",
          "Omdat ze de auto alleen voor een zomervakantie nodig hadden",
        ],
        explanationNl:
          "Ze hadden net hun winkel geopend en besloten daarom een gebruikte auto te kopen totdat de zaak beter liep.",
      },
      {
        id: "q_21_2",
        promptNl: "Hoe liep het auto-ongeluk van Barsawmo af?",
        correctOptionNl: "De tegenpartij bleek schuldig en de verzekering betaalde de schade",
        distractorsNl: [
          "Barsawmo verloor zijn rijbewijs en moest opnieuw examen doen",
          "De politie stelde vast dat beide bestuurders fout zaten",
          "Barsawmo moest de hele reparatie zelf betalen",
        ],
        explanationNl:
          "De politie onderzocht het ongeluk, wees de tegenpartij als schuldige aan en de verzekering vergoedde de schadekosten.",
      },
    ],
  },
];

const storiesByPath = new WeakMap<LearningPathDefinition, readonly ChapterStoryDefinition[]>();

/** The stories of the current learning path, in story order. Same objects for the same path. */
export function getChapterStories(): readonly ChapterStoryDefinition[] {
  const path = getLearningPath();
  let stories = storiesByPath.get(path);
  if (!stories) {
    stories = STORY_CONTENTS.flatMap((content) => {
      const afterLessonId = path.storyPlacements[content.id];
      return afterLessonId ? [{ ...content, afterLessonId }] : [];
    });
    storiesByPath.set(path, stories);
  }
  return stories;
}

/** For tests. App code calls `getChapterStories()`, because this list never changes path. */
export const CHAPTER_STORIES = getChapterStories();
