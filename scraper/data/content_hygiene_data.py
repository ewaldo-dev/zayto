"""
Declarative hygiene fixes for sentences, grammar, culture notes, reading texts, and exercises.

Pure data module: contains no SQLite calls or control flow.
Applied idempotently by processors/content_hygiene.py across plain text and nested JSON fields.
"""

from __future__ import annotations

from typing import NamedTuple


class TextReplacementSpec(NamedTuple):
    table: str
    row_id: str
    columns: tuple[str, ...]
    old: str
    new: str


# Targeted updates to sentences (spacing, trailing commas, and student-friendly standalone quotes)
SENTENCE_FIELD_FIXES: dict[str, dict[str, str]] = {
    "s_u24_2abc31771a": {
        "translation_nl": "bijvoorbeeld: SMS’en, e-mails versturen, videogesprekken voeren, films en foto’s bekijken, naar muziek luisteren en nog meer dingen. Het heeft ook een goede camera en heel veel apps: facebook, Instagram, twitter en ik weet niet wat!",
    },
    "s_u04_2c127e3ea6": {
        "translation_nl": "Het is een Aramese/ Assyrische familie en komt uit Turabdin.",
    },
    "s_u19_dd20cda2cf": {
        "translation_nl": "Barsawmo de jongste broer van Saro leefde in Turabdin tot negentienhonderd vijfennegentig (1995).",
    },
    "s_u10_3ddcbddd62": {
        "translation_nl": "Tweeënveertig euro en vijfennegentig cent (€ 42,95 cent), alstublieft.",
    },
    "s_u23_964c9281db": {
        "translation_nl": "dan moeten wij naar een Aramese/ Assyrische winkel gaan om de boodschappen te doen.",
    },
    "s_u11_2a1a9e9f88": {
        "translation_nl": "Zij scheidt de kledingstukken: broeken, jurken, jassen, hemden, rokken, truien, bloezen, stropdassen enzovoort.",
    },
    "s_u05_358726636d": {
        "translation_nl": "School",
    },
    "s_u24_183d5864a0": {
        "translation_nl": "wacht, ik heb vergeten, het heeft ook Aramese/ Assyrische apps zoals Suryoyo Talk en Surayt voor taal leren.",
    },
    "s_u03_9ef64a6a68": {
        "translation_nl": "Ja, zo, tot ziens!",
    },
    "s_u11_fee5c9269c": {
        "surayt_lat": "Bi ṣërtaṯe koḥozina kmo falqe d jule dan niše w dag gawre.",
        "translation_nl": "Op deze foto zien we een paar mannelijke en vrouwelijke kledingstukken.",
    },
    "s_u13_b0fde46127": {
        "translation_nl": (
            "Een paar weken voor Oudejaarsavond openen speciale winkels voor de verkoop van "
            "vuurwerk. De mensen kunnen alles bestellen wat ze maar willen, echter mogen ze "
            "niets afsteken tot de laatste dag van het oude jaar."
        ),
    },
    "s_u16_709bdee7ca": {
        "surayt_lat": (
            "E, e, šxwa bi cito Suryayto gëd mibarxina. Elo gëd howe ṭawwo d mitawmar "
            "ëšmo mi ṣluṯo bu Holandoyo ste."
        ),
    },
    "s_u19_b0ad07fbcb": {
        "translation_nl": "Maar Barsawmo en zijn vrouw Hana verveelden zich.",
    },
    # Quote normalization: standalone balanced straight quotes for single-sentence quiz cards
    "s_u05_152ea3ef6b": {
        "surayt_lat": 'Komšaylo u Aday: "Ayko yalifat Holandoyo?"',
        "translation_nl": 'Ze vraagt Aday: "Waar heb je Nederlands geleerd?"',
    },
    "s_u05_3120d8f364": {
        "translation_nl": '"Omdat het mijn taal is."',
    },
    "s_u05_36e423f49e": {
        "surayt_lat": (
            'Hiya këmmo: "Cal d këtli ḥawrone Suryoye, këbcono fëhmanne inaqla d howina cam ḥḏoḏe."'
        ),
        "translation_nl": (
            '"Omdat ik Aramese / Assyrische vrienden heb en ik wil ze begrijpen als we samen zijn."'
        ),
    },
    "s_u05_51f8d5216c": {
        "translation_nl": '"Ze zeggen dat leren het tweede licht is."',
    },
    "s_u05_5f014eb82e": {
        "surayt_lat": '"Hat qay këbcat yëlfat Surayt?", komšayal u Aday li Karin.',
        "translation_nl": '"Waarom wil je Surayt leren?" vraagt Aday aan Karin.',
    },
    "s_u05_94ebc1c1dc": {
        "surayt_lat": '"Ono ste xoṯax bad dawre du lišono yalëfno."',
        "translation_nl": '"Ik heb het, net zoals jij, in taalcursussen geleerd."',
    },
    "s_u05_dc03352382": {
        "translation_nl": (
            "Marta is een Aramese / Assyrische student. Aday vraagt haar: "
            '"Waarom wil jij Surayt leren?"'
        ),
    },
    "s_u13_17d644e347": {
        "surayt_lat": (
            '"B šayno w bë šlomo apxu. Gëd mëfṣoḥina ġalabe d ḥozina lxu baynoṯan bu ceḏo."'
        ),
        "translation_nl": (
            '"Jullie zijn welkom. Wij zouden ons verheugen jullie tijdens Kerstmis onder '
            'ons te zien."'
        ),
    },
    "s_u13_85756dbf1f": {
        "surayt_lat": (
            "Deri yawmo u Yacqub u aḥuno du Aday komadcar xabro w komar, "
            '"aḥuno layt këlyono mu maṯyaṯxu."'
        ),
        "translation_nl": (
            "De volgende dag laat Jakob, de broer van Aday, het weten en zegt: "
            '"Broer, er spreekt niets tegen jullie bezoek."'
        ),
    },
    "s_u14_0b8bdef20c": {
        "surayt_lat": '"Bëṯër me dë mcayan ṭawwo, mḥawal lab beṯ krihe." mërla i Šušan.',
        "translation_nl": (
            'Šušan antwoordde: "Nadat hij grondig was onderzocht is hij overgeplaatst naar '
            'het ziekenhuis."'
        ),
    },
    "s_u14_1eb75e6e9f": {
        "surayt_lat": (
            "\"Tamo mir ele: 'kit kefe bak kulyoṯayḏux! Kobac fayšat adlalyo harke d "
            "ḥozina ramḥël mën kiban saymina lux.'\""
        ),
        "translation_nl": (
            '"Je hebt nierstenen. Je moet hier vannacht blijven en morgen gaan we kijken '
            'wat we voor je kunnen doen."'
        ),
    },
    "s_u14_214ab018ae": {
        "surayt_lat": (
            "E hawxa. Bëṯër me falge d yawmo mtawbal lu taxtor. Hiw ele darmone, ḥappoṯe w šërub."
        ),
    },
    "s_u14_26e7ca4982": {
        "surayt_lat": '"Ġalabe ṭawwo," mërla i Saro, "ḥulmono ṭawwo. Fëš bë šlomo."',
        "translation_nl": '"Gelukkig!" zei Saro verheugd. "Beterschap en tot ziens (ga in vrede)!"',
    },
    "s_u14_4ceb840ecf": {
        "surayt_lat": 'I aṯto du barёḥmayḏe këmmo: "Aṯmël mqawmo cal u Abrohëm."',
        "translation_nl": (
            'De vrouw van zijn zwager zegt: "Gisteren brak de ziekte bij Abrohёm uit."'
        ),
    },
    "s_u14_90fc52139e": {
        "surayt_lat": (
            'U Aday mërle, "hano latyo ṭebo mafaṣḥono. Elo bu ḥaylo d Aloho latyo mede yaquro."'
        ),
        "translation_nl": '"Dat is geen blijde boodschap. Er is hopelijk niets aan de hand."',
    },
    "s_u14_d357a2fed0": {
        "surayt_lat": '"Kibi mëjġalno acme?" Mërle u Aday. "E, e."',
        "translation_nl": '"Kan ik hem spreken?" vroeg Aday. "Ja, vanzelfsprekend!"',
    },
    "s_u16_2eba8408d8": {
        "surayt_lat": 'I Maryam mërla: "Këbcono du ṭlobo howe xud i cadayḏan."',
        "translation_nl": '"Ik wil graag dat de verloving volgens onze traditie gaat."',
    },
    "s_u16_fc0410670d": {
        "surayt_lat": 'I Maryam mërla: "Ono ste korëḥmallux w kёbcallux."',
        "translation_nl": '"Ik hou ook van je en wil graag met je trouwen."',
    },
    "s_u17_10405cc606": {
        "surayt_lat": (
            'U Simon mërle: "Gëd gorašno ṣërtoṯe ġäläbe, w me d dacërno gëd maḥkenanxu '
            'kul mede dë ḥzeli w sëmli."'
        ),
        "translation_nl": (
            "\"Ik zal heel veel foto's maken en als ik terug ben, zal ik alles wat ik zag "
            'en deed aan jullie vertellen."'
        ),
    },
    "s_u17_b3f6aa4649": {
        "surayt_lat": "Me Amsterdam gëd fayritu bi ṭayasto msawyo l Omiḏ.",
    },
    "s_u20_ab0620e72e": {
        "surayt_lat": 'Rḥëmla, elo mërla: "Kozaycono howe casqo acli w lo qudrono mdawmono."',
        "translation_nl": (
            'Zij vond het leuk, maar ze zei: "ik ben bang dat het te moeilijk wordt voor mij '
            'en ik genoodzaakt ben om weer te stoppen."'
        ),
    },
    "s_u09_ce6c5862d9": {
        "translation_nl": ("Een jaar heeft vier seizoenen. Elk seizoen bestaat uit drie maanden."),
    },
    "s_u21_32d0081563": {
        "surayt_lat": (
            'Mërralle: "Kolozam qamayto maydat hërge du trafik w du qloco, miḏe d b Almanya '
            'u trafik casqo yo, latyo xud Mëḏyaḏ."'
        ),
        "translation_nl": (
            '"Eerst moet je theorie en rijlessen volgen, omdat het verkeer in Duitsland '
            'ingewikkeld is, het is niet zoals in Midyat."'
        ),
    },
}


# Exact replacements applied recursively to plain text and parsed JSON strings
REFERENCE_TEXT_REPLACEMENTS: tuple[TextReplacementSpec, ...] = (
    # 1. Remaining unbalanced brackets inside JSON columns
    TextReplacementSpec(
        "grammar_sections", "gram_1_10_2", ("blocks_json",), "de verjaardag)", "de verjaardag"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_4_3", ("blocks_json",), "(< ytb (ܝܬܒ", "(< ytb ܝܬܒ)"
    ),
    TextReplacementSpec(
        "reading_texts",
        "read_03",
        ("glossary_json",),
        "het regende net zo hard als wanneer je een waterslang opent)",
        "het regende net zo hard als wanneer je een waterslang opent",
    ),
    # 2. Stray backslash and double exclamation marks
    TextReplacementSpec(
        "lesson_exercises",
        "ex_1_16_4_02",
        ("items_json",),
        "ܟܳܪܳܚܰܡܢܰܟ݂\\ ܟܳܪܷܚܡܰܠܠܘܟ݂؟",
        "ܟܳܪܳܚܰܡܢܰܟ݂ / ܟܳܪܷܚܡܰܠܠܘܟ݂؟",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_4_3", ("blocks_json",), "3e persoon!!)", "3e persoon!)"
    ),
    TextReplacementSpec(
        "lesson_exercises", "ex_2_6_4_04", ("instruction_nl",), "deze tekst!!", "deze tekst!"
    ),
    TextReplacementSpec(
        "lesson_exercises", "ex_2_6_4_05", ("instruction_nl",), "deze tekst!!", "deze tekst!"
    ),
    # 3. Clear Dutch typos
    TextReplacementSpec(
        "grammar_sections", "gram_1_11_2", ("blocks_json",), "heft altijd", "heeft altijd"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_5_3", ("blocks_json",), "Onrelegematige", "Onregelmatige"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_7_3", ("blocks_json",), "3e ersonen", "3e personen"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_8_3",
        ("blocks_json",),
        "Vragend voornaamwoorden",
        "Vragende voornaamwoorden",
    ),
    # 4. Missing spaces after punctuation / inline text boundaries
    TextReplacementSpec(
        "culture_notes", "cult_1_3_4", ("body_nl", "tables_json"), "Šlomo,dat", "Šlomo, dat"
    ),
    TextReplacementSpec(
        "culture_notes", "cult_1_3_4", ("body_nl", "tables_json"), "Šlomo!en", "Šlomo! en"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_1_10_2", ("blocks_json",), "(m.)vader", "(m.) vader"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_1_13_3", ("blocks_json",), "zoalsdomax", "zoals domax"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_1_3", ("blocks_json",), "tijdIn de", "tijd. In de"
    ),
    TextReplacementSpec("grammar_sections", "gram_2_6_3", ("blocks_json",), "loܠܐbij", "lo ܠܐ bij"),
    TextReplacementSpec("grammar_sections", "gram_2_8_3", ("blocks_json",), "metbë", "met bë"),
    TextReplacementSpec(
        "grammar_sections", "gram_1_11_2", ("blocks_json",), "aclayna,aclan", "aclayna, aclan"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_1_11_2", ("blocks_json",), "acmayna,acman", "acmayna, acman"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_1_11_2", ("blocks_json",), "sidayna,sidan", "sidayna, sidan"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_6_3", ("blocks_json",), "komoyadli(A)cam", "komoyadli (A) cam"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_6_3",
        ("blocks_json",),
        "komasalmënne(A)lu",
        "komasalmënne (A) lu",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_6_3", ("blocks_json",), "komaḥtënne(A)baq", "komaḥtënne (A) baq"
    ),
    TextReplacementSpec(
        "lesson_exercises", "ex_1_13_4_05", ("items_json",), "vuurwerk.De", "vuurwerk. De"
    ),
    TextReplacementSpec(
        "lesson_exercises",
        "ex_1_16_4_05",
        ("items_json",),
        "Maryamw Yohannes:",
        "Maryam w Yohannes:",
    ),
    TextReplacementSpec(
        "lesson_exercises", "ex_1_16_4_05", ("items_json",), "Yohannes: E,e,", "Yohannes: E, e,"
    ),
    # 5. gram_2_3_3 profession table comma spacing
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "cawodo,v. cawadto,mv.",
        "cawodo, v. cawadto, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "rašamto,mv.", "rašamto, mv."
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "v.ṭabaxto,mv.", "v. ṭabaxto, mv."
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "ḥadodo,v. ḥadadto,mv.",
        "ḥadodo, v. ḥadadto, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "qaṣobo,v.qaṣabto,mv.",
        "qaṣobo, v. qaṣabto, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "ganono,v. gananto,mv.ganone",
        "ganono, v. gananto, mv. ganone",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "yolufo,v. yolufto,mv.",
        "yolufo, v. yolufto, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "omuro,v.omurto, mv.omure",
        "omuro, v. omurto, mv. omure",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "qoyumo,v.", "qoyumo, v."
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "noṭuro,v. noṭurto,mv.",
        "noṭuro, v. noṭurto, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "taqsiji,v./mv.", "taqsiji, v./mv."
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "posṭäji,v./mv.", "posṭäji, v./mv."
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "osyo,v. osiṯo,mv.",
        "osyo, v. osiṯo, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "sniġro,v.", "sniġro, v."
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "ardixlo,v.", "ardixlo, v."
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_3_3",
        ("blocks_json",),
        "amnoro,v. amnarto,mv.",
        "amnoro, v. amnarto, mv.",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "gëlyunarto,mv.", "gëlyunarto, mv."
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_3_3", ("blocks_json",), "foliṭiqarto,mv.", "foliṭiqarto, mv."
    ),
    # 6. Short German leaks in grammar and exercises
    TextReplacementSpec(
        "grammar_sections",
        "gram_1_8_2",
        ("blocks_json",),
        "Bei intransitiven Verben werden zur Bezeichnung der Personen im Singular und Plural "
        "folgende Suffixe an der Basis damëx-ܕܰܡܷܟ݂ـ / damix- ܕܰܡܝܟ݂ـ toegevoegd:",
        "Bij onovergankelijke werkwoorden worden voor de aanduiding van de personen in "
        "enkelvoud en meervoud de volgende achtervoegsels aan de stam damëx- ܕܰܡܷܟ݂ـ / "
        "damix- ܕܰܡܝܟ݂ـ toegevoegd:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_6_3",
        ("blocks_json",),
        "Wenn das Prädikat des verbale zines uit einem Hilfs- en einem Vollverb besteht, "
        "staat het ontkenningspartikel voor de Hilfsverb:",
        "Wanneer het gezegde van een werkwoordelijke zin uit een hulpwerkwoord en een "
        "zelfstandig werkwoord bestaat, staat het ontkenningswoordje voor het hulpwerkwoord:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_8_3",
        ("blocks_json",),
        "Bij indirecte vraagzinnen, de met einem vragend voornaamwoord (siehe oben) gevormd "
        "worden, kan de Einleitungspartikel be ܒܶܐ wegfallen:",
        "Bij indirecte vraagzinnen die met een vragend voornaamwoord (zie hierboven) worden "
        "gevormd, kan het inleidende woordje be ܒܶܐ worden weggelaten:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_3",
        ("blocks_json",),
        '1) "zijn” (copula: G.4b, G.9c und G.12a)',
        '1) "zijn" (copula: G.4b, G.9c en G.12a)',
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "Abweichend von den in den Tabellen vorgestellten Formen gilt für alle Verb-klassen:",
        "In afwijking van de vormen in de tabellen geldt voor alle werkwoordsklassen:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "1. Bei Antritt der Objektsuffixe an die Präsensbasis (G.22a) der ersten Personen "
        "(1. m./f. Sg.) gibt es neben den üblichen, kontrahierten Formen, auch Langformen, "
        "bei denen die Suffixe direkt an die flektierte Form angehängt werden, ohne dass sich "
        "diese verändert:",
        "1. Wanneer objectsuffixen worden toegevoegd aan de tegenwoordige stam (G.22a) van "
        "de eerste personen (1e m./v. ev.), bestaan er naast de gebruikelijke samengetrokken "
        "vormen ook lange vormen, waarbij de suffixen rechtstreeks aan de vervoegde vorm "
        "worden geplakt zonder dat deze verandert:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "2. Die Objektsuffixe im Singular und 1. Plural an der 2. Pl. der Präsensbasis "
        "guršitu ܓܘܪܫܝܬܘ haben eine Variante mit verdoppeltem /l/, die in den Tabellen nicht "
        "berücksichtigt wird. Eine solche Variante kommt auch im Präteritum für die 2. Pl. "
        "grëšxu ܓܪܷܫܟ݂ܘ und im Imperativ Pl. grašu ܓܪܰܫ݂ܘ vor:",
        "2. De objectsuffixen in het enkelvoud en 1e meervoud bij de 2e mv. van de "
        "tegenwoordige stam guršitu ܓܘܪܫܝܬܘ hebben een variant met verdubbelde /l/, die niet "
        "in de tabellen is opgenomen. Een dergelijke variant komt ook voor in de verleden "
        "tijd bij de 2e mv. grëšxu ܓܪܷܫܟ݂ܘ en in de gebiedende wijs mv. grašu ܓܪܰܫ݂ܘ:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "Im Präteritum der transitiven Verben (grëšle ܓܪܷܫܠܶܗ, grëšlaܓܪܷܫܠܰܗ, usw., siehe "
        "G.8a) ist das direkte Objekt (= dir. Obj.) der Personen 3. m. Sg., 3. f. Sg. und "
        "3. Pl. in die flektierten Formen integriert (G.21a). Das direkte Objekt für alle "
        "anderen Personen wird durch die Anfügung von L\xadSuffixen an die bereits flektierten "
        "Formen des Präteritums ausgedrückt. Diese Suffixe drücken zugleich für alle Peronen "
        "auch das indirekte Objekt aus.",
        "In de verleden tijd van overgankelijke werkwoorden (grëšle ܓܪܷܫܠܶܗ, "
        "grëšla ܓܪܷܫܠܰܗ, enz., zie G.8a) is het lijdend voorwerp van de 3e m. ev., 3e v. ev. "
        "en 3e mv. in de vervoegde vormen opgenomen (G.21a). Het lijdend voorwerp voor alle "
        "andere personen wordt uitgedrukt door L-suffixen aan de reeds vervoegde vormen van "
        "de verleden tijd toe te voegen. Deze suffixen drukken tegelijkertijd voor alle "
        "personen ook het meewerkend voorwerp uit.",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "ko-Präteritum (G.17a)",
        "ko-Verleden tijd (G.17a)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Präteritum (G.8a)",
        "Verleden tijd (G.8a)",
    ),
    TextReplacementSpec(
        "lesson_exercises",
        "ex_1_16_4_05",
        ("items_json",),
        "Maryam und Johannes:",
        "Maryam en Yohannes:",
    ),
    TextReplacementSpec(
        "lesson_exercises",
        "ex_2_6_2_01",
        ("instruction_nl",),
        "1. Lesen und übersetzen Sie diese Einladungskarte.",
        "1. Lees en vertaal deze uitnodigingskaart.",
    ),
    # 7. Exhaustive German/English leaks in Surcofo (4.x), course grammar, and column headers
    TextReplacementSpec(
        "grammar_sections",
        "gram_1_8_2",
        ("blocks_json",),
        "2. Intransitive Verben",
        "2. Onovergankelijke werkwoorden",
    ),
    TextReplacementSpec("grammar_sections", "gram_1_8_2", ("blocks_json",), "er zog", "hij trok"),
    # Order invariant: "sie zogen" must precede "sie zog"
    TextReplacementSpec(
        "grammar_sections", "gram_1_8_2", ("blocks_json",), "sie zogen", "zij trokken"
    ),
    TextReplacementSpec("grammar_sections", "gram_1_8_2", ("blocks_json",), "sie zog", "zij trok"),
    TextReplacementSpec(
        "grammar_sections", "gram_1_8_2", ("blocks_json",), "du (m.) zogst", "jij (m.) trok"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_1_8_2", ("blocks_json",), "ihr zogt", "jullie trokken"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_1_8_2", ("blocks_json",), "du (f.) zogst", "jij (v.) trok"
    ),
    TextReplacementSpec("grammar_sections", "gram_1_8_2", ("blocks_json",), "ich zog", "ik trok"),
    TextReplacementSpec(
        "grammar_sections", "gram_1_8_2", ("blocks_json",), "wir zogen", "wij trokken"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_1_11_2",
        ("blocks_json",),
        "„achter“ und ṭaḥt",
        "„achter“ en ṭaḥt",
    ),
    TextReplacementSpec("grammar_sections", "gram_1_18", ("blocks_json",), "“wollen”", "“willen”"),
    TextReplacementSpec("grammar_sections", "gram_1_18", ("blocks_json",), "“wissen”", "“weten”"),
    TextReplacementSpec(
        "grammar_sections", "gram_1_18", ("blocks_json",), "preterite:", "verleden tijd:"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_1_3",
        ("blocks_json",),
        "(mit L-Suffixen)",
        "(met L-suffixen)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_1_3",
        ("blocks_json",),
        "Nach sieben Jahren worden ze een neues huis hebben/krijgen",
        "Na zeven jaar zullen ze een nieuw huis hebben/krijgen",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_1_3",
        ("blocks_json",),
        "In een paar Tagen worden wij een Sohn hebben/krijgen",
        "Over een paar dagen zullen wij een zoon hebben/krijgen",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_2_3", ("blocks_json",), "regelmäßig", "regelmatig"
    ),
    TextReplacementSpec("grammar_sections", "gram_2_2_3", ("blocks_json",), "das boek", "het boek"),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_4_3",
        ("blocks_json",),
        "„kunnen“ und layb-",
        "„kunnen“ en layb-",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_2_5_3", ("blocks_json",), "Subject →", "Onderwerp →"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_5_3",
        ("blocks_json",),
        "Subject Verleden tijd",
        "Onderwerp Verleden tijd",
    ),
    TextReplacementSpec("grammar_sections", "gram_2_5_3", ("blocks_json",), "Subject", "Onderwerp"),
    TextReplacementSpec(
        "grammar_sections",
        "gram_2_6_3",
        ("blocks_json",),
        "Objectmarkerung",
        "Objectmarkering",
    ),
    TextReplacementSpec("grammar_sections", "gram_2_6_3", ("blocks_json",), "2.f.ev.", "2.vr.ev."),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_2",
        ("summary_nl", "blocks_json"),
        "Wird nur verwendet, wenn das Nomen keine Possessivsuffixe annimmt; sonst entspricht "
        "es dem prädikativ gebrauchten Possessivpronomen im Deutschen (meiner, meine, meines).",
        "Wordt alleen gebruikt wanneer het zelfstandig naamwoord geen bezittelijke "
        "achtervoegsels aanneemt; anders komt het overeen met het predicatief gebruikte "
        "bezittelijk voornaamwoord in het Nederlands (de/het mijne).",
    ),
    TextReplacementSpec("grammar_sections", "gram_4_5", ("blocks_json",), "1. rv.", "1. vr."),
    TextReplacementSpec(
        "grammar_sections", "gram_4_6", ("blocks_json",), "“to do, maken”", "“maken, doen”"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_6",
        ("blocks_json",),
        "Onregelmatig is alleen de preterite van transitieve werkwoorden:",
        "Onregelmatig is alleen de verleden tijd van overgankelijke werkwoorden:",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_4_6", ("blocks_json",), "preterite:", "verleden tijd:"
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_6",
        ("blocks_json",),
        "Onregelmatig is alleen de preteritum.",
        "Onregelmatig is alleen de verleden tijd.",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_6",
        ("blocks_json",),
        "De vrouwelijke vormen van de huidige basis kunnen variëren:",
        "De vrouwelijke vormen van de tegenwoordige stam kunnen variëren:",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_7",
        ("blocks_json",),
        "In stam IIp verbs of this category are regular.",
        "In stam IIp zijn werkwoorden van deze categorie regelmatig.",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_8",
        ("blocks_json",),
        "2) Werkwoorden met /l/ ܠ\u200d als dritten Wurzelkonsonanten",
        "2) Werkwoorden met /l/ ܠ als derde wortelmedeklinker",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "A = Akkusativ / direktes Objekt; D = Dativ / indirektes Objekt",
        "A = accusatief / lijdend voorwerp; D = datief / meewerkend voorwerp",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "1) Objectmarkering in de huidige basis",
        "1) Objectmarkering in de tegenwoordige stam",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_9",
        ("blocks_json",),
        "2) Objectmarkering in de preterite",
        "2) Objectmarkering in de verleden tijd",
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_4_9", ("blocks_json",), "Subjekt →", "Onderwerp →"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_4_9", ("blocks_json",), "SubjeKt →", "Onderwerp →"
    ),
    TextReplacementSpec("grammar_sections", "gram_4_9", ("blocks_json",), "Objekt ↓", "Object ↓"),
    TextReplacementSpec(
        "grammar_sections", "gram_4_9", ("blocks_json",), "Dir. obj. ↓", "Lijd. voorw. ↓"
    ),
    TextReplacementSpec(
        "grammar_sections", "gram_4_9", ("blocks_json",), "3. f. ev.", "3. vr. ev."
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Präsensbasis (G.7a)",
        "Tegenwoordige stam (G.7a)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Präsens (G.7b)",
        "Tegenwoordige tijd (G.7b)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Imperfekt (G.12b)",
        "Onvoltooid verleden tijd (G.12b)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Futur (G.7b)",
        "Toekomende tijd (G.7b)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Konditionalis (G.22b)",
        "Voorwaardelijke wijs (G.22b)",
    ),
    TextReplacementSpec(
        "grammar_sections",
        "gram_4_10",
        ("blocks_json",),
        "Plusquampräteritum (G.12c)",
        "Voltooid verleden tijd (G.12c)",
    ),
    # gram_4_12: Surayt typo + weekdays, months (both tables), seasons in Dutch sentence case
    TextReplacementSpec(
        "grammar_sections", "gram_4_12", ("blocks_json",), "yamwe dë tre", "yawme dë tre"
    ),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Montag", "maandag"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Dienstag", "dinsdag"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Mittwoch", "woensdag"),
    TextReplacementSpec(
        "grammar_sections", "gram_4_12", ("blocks_json",), "Donnerstag", "donderdag"
    ),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Freitag", "vrijdag"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Samstag", "zaterdag"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Sonntag", "zondag"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Januar", "januari"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Februar", "februari"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "März", "maart"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "April", "april"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Mai", "mei"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Juni", "juni"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Juli", "juli"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "August", "augustus"),
    TextReplacementSpec(
        "grammar_sections", "gram_4_12", ("blocks_json",), "September", "september"
    ),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Oktober", "oktober"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "November", "november"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Dezember", "december"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Winter", "winter"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Frühling", "lente"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Sommer", "zomer"),
    TextReplacementSpec("grammar_sections", "gram_4_12", ("blocks_json",), "Herbst", "herfst"),
    # 2. Spelling fixes in reading exercises
    TextReplacementSpec(
        "lesson_exercises", "ex_2_3_2_01", ("items_json",), "zij vervelden", "zij verveelden"
    ),
    TextReplacementSpec(
        "lesson_exercises", "ex_2_3_4_01", ("items_json",), "vervelden Bar", "verveelden Bar"
    ),
    TextReplacementSpec(
        "lesson_exercises", "ex_2_8_4_04", ("items_json",), "Instegram", "Instagram"
    ),
)

# Regex pattern fixing missing space after list-item label in grammar headings (e.g. "a)Het" -> "a) Het")
GRAMMAR_LABEL_SPACING_PATTERN = r"(?m)^([a-z0-9]\))([A-ZÀ-ÿa-z])"
GRAMMAR_LABEL_SPACING_REPL = r"\1 \2"
