"""
Static metadata for Zayto's communicative spiral curriculum (31 lessons across 7 phases).
Separates pure curriculum definitions from database enrichment logic.
"""

from __future__ import annotations

# New spiral lessons inserted alongside the 24 stable textbook lesson IDs
SPIRAL_EXTRA_LESSONS: list[dict[str, object]] = [
    {
        "id": "lesson_03b_voorstellen",
        "slug": "voorstellen-hoe-gaat-het",
        "title_nl": "Voorstellen & Hoe gaat het?",
        "title_surayt_lat": "Aydarbo hat?",
        "title_surayt_serto": "ܐܰܝܕܰܪܒܐ ܗܰܬ؟",
        "location_theme": "Midyat (Mëḏyaḏ)",
        "cefr_level": "A1",
        "order_index": 5,
        "course_part": 1,
        "source_section": "1.3.2",
        "description_nl": "Oefen je eerste volledige zinnen: jezelf voorstellen, vragen hoe het gaat en afscheid nemen.",
    },
    {
        "id": "lesson_04b_familie_zinnen",
        "slug": "over-je-familie-vertellen",
        "title_nl": "Over je Familie Vertellen",
        "title_surayt_lat": "Iqarṯo Suryayto",
        "title_surayt_serto": "ܐܝܩܰܪܬ݂ܐ ܣܘܪܝܰܝܬܐ",
        "location_theme": "Midyat (Mëḏyaḏ)",
        "cefr_level": "A1",
        "order_index": 6,
        "course_part": 1,
        "source_section": "1.4.2",
        "description_nl": "Combineer familiewoorden tot echte zinnen over ouders, broers, zussen, opa en oma.",
    },
    {
        "id": "lesson_10b_aan_tafel",
        "slug": "boodschappen-aan-tafel",
        "title_nl": "Boodschappen & Aan Tafel",
        "title_surayt_lat": "Bu muklo",
        "title_surayt_serto": "ܒܘ ܡܘܟܠܐ",
        "location_theme": "Azax (İdil)",
        "cefr_level": "A1",
        "order_index": 7,
        "course_part": 1,
        "source_section": "1.10.2",
        "description_nl": "Bestellen, boodschappen doen en gastvrij aan tafel praten.",
    },
    {
        "id": "lesson_03c_kennismaken",
        "slug": "op-straat-kennismaken",
        "title_nl": "Op Straat & Kennismaken",
        "title_surayt_lat": "Bi šuqo",
        "title_surayt_serto": "ܒܝ ܫܘܩܐ",
        "location_theme": "Midyat (Mëḏyaḏ)",
        "cefr_level": "A1",
        "order_index": 9,
        "course_part": 1,
        "source_section": "1.3.6",
        "description_nl": "Uitbreiding op begroetingen: waar iemand woont, werkt en vandaan komt.",
    },
    {
        "id": "lesson_04c_familie_verdieping",
        "slug": "familie-in-de-diaspora",
        "title_nl": "Familie in de Diaspora",
        "title_surayt_lat": "Iqarṯo w asiruṯo",
        "title_surayt_serto": "ܐܝܩܰܪܬ݂ܐ ܘܐܰܣܝܪܘܬ݂ܐ",
        "location_theme": "Diaspora",
        "cefr_level": "A1",
        "order_index": 10,
        "course_part": 1,
        "source_section": "1.4.6",
        "description_nl": "Uitgebreide familiewoordenschat, contact houden en praten over herkomst.",
    },
    {
        "id": "lesson_06b_wonen",
        "slug": "bouwen-en-wonen",
        "title_nl": "Bouwen & Wonen",
        "title_surayt_lat": "Tëcmiro du bayto",
        "title_surayt_serto": "ܬܷܥܡܝܪܐ ܕܘ ܒܰܝܬܐ",
        "location_theme": "Mardin (Marde)",
        "cefr_level": "A1",
        "order_index": 11,
        "course_part": 1,
        "source_section": "1.6.6",
        "description_nl": "Verdieping over wonen, verbouwen, kamers en de buurt.",
    },
    {
        "id": "lesson_10c_keuken",
        "slug": "koken-en-ingredienten",
        "title_nl": "Koken & Ingrediënten",
        "title_surayt_lat": "Bi maṭbax",
        "title_surayt_serto": "ܒܝ ܡܰܛܒܰܟ݂",
        "location_theme": "Azax (İdil)",
        "cefr_level": "A2",
        "order_index": 12,
        "course_part": 1,
        "source_section": "1.10.6",
        "description_nl": "Uitgebreide woordenschat voor koken, ingrediënten en gerechten.",
    },
]

# Complete 31-lesson order_index map (preserving all 24 existing lesson IDs)
SPIRAL_LESSON_ORDER: dict[str, tuple[int, str, str]] = {
    # Phase 1 (Display Fase 2): Eerste Gesprekken (~20-24 single-word core items each)
    "lesson_03_slomo": (
        1,
        "Hallo & Bedankt",
        "Start direct met de belangrijkste losse begroetings- en beleefdheidswoorden.",
    ),
    "lesson_04_iqartho": (
        2,
        "Ouders, Oom & Opa",
        "Leer de belangrijkste familiewoorden voor ouders, broers, zussen, ooms, tantes, opa en oma.",
    ),
    "lesson_10_muklo": (
        3,
        "Water, Brood & Gastvrijheid",
        "De basiswoorden voor eten, drinken en gasten ontvangen (inclusief water en brood).",
    ),
    "lesson_06_bayto": (
        4,
        "In en om het Huis",
        "Alledaagse woorden voor kamers, spullen en het leven thuis.",
    ),
    # Phase 2 (Display Fase 3): Eerste Zinnen & Praatjes
    "lesson_03b_voorstellen": (
        5,
        "Voorstellen & Hoe gaat het?",
        "Oefen je eerste volledige zinnen: jezelf voorstellen, vragen hoe het gaat en afscheid nemen.",
    ),
    "lesson_04b_familie_zinnen": (
        6,
        "Over je Familie Vertellen",
        "Combineer familiewoorden tot echte zinnen over ouders, broers, zussen, opa en oma.",
    ),
    "lesson_10b_aan_tafel": (
        7,
        "Boodschappen & Aan Tafel",
        "Bestellen, boodschappen doen en gastvrij aan tafel praten.",
    ),
    "lesson_08_zabno": (
        8,
        "Tijd & Afspreken",
        "Klokkijken, dagdelen benoemen en eenvoudig met familie afspreken.",
    ),
    # Phase 3 (Display Fase 4): Dagelijks Leven & Uitbreiding
    "lesson_03c_kennismaken": (
        9,
        "Op Straat & Kennismaken",
        "Uitbreiding op begroetingen: waar iemand woont, werkt en vandaan komt.",
    ),
    "lesson_04c_familie_verdieping": (
        10,
        "Familie in de Diaspora",
        "Uitgebreide familiewoordenschat, contact houden en praten over herkomst.",
    ),
    "lesson_06b_wonen": (
        11,
        "Bouwen & Wonen",
        "Verdieping over wonen, verbouwen, kamers en de buurt.",
    ),
    "lesson_10c_keuken": (
        12,
        "Koken & Ingrediënten",
        "Uitgebreide woordenschat voor koken, ingrediënten en gerechten.",
    ),
    "lesson_14_su-taxtor": (
        13,
        "Bellen & Gezondheid",
        "Familie opbellen, vragen hoe iemand zich voelt en praten over gezondheid.",
    ),
    "lesson_07_suqo": (
        14,
        "Het Lichaam",
        "Lichaamsdelen benoemen en aangeven waar iets pijn doet.",
    ),
    # Phase 4 (Display Fase 5): Cultuur & Dorpsleven
    "lesson_05_madrasto": (15, "School & Leren", "Vertellen over school, studie, lessen en leren."),
    "lesson_09_surgodo": (
        16,
        "Kalender & Seizoenen",
        "Dagen van de week, maanden, verjaardagen en seizoenen.",
    ),
    "lesson_11_jule-w-gawne": (
        17,
        "Kleding & Kleuren",
        "Kleding kopen, kleuren benoemen en complimenten geven.",
    ),
    "lesson_12_mazracto": (
        18,
        "Op Bezoek op het Dorp",
        "Gasten ontvangen, dieren en het leven op het platteland.",
    ),
    "lesson_13_cedo-zcuro": (
        19,
        "Feestdagen & Kerstmis",
        "Kerst, nieuwjaar en familiefeesten vieren in de diaspora.",
    ),
    # Phase 5 (Display Fase 6): Rijke Gesprekken & Schriftverdieping
    "lesson_15_spor": (
        20,
        "Sport & Vrije Tijd",
        "Praten over voetbal, hobby's en wat je in het weekend doet.",
    ),
    "lesson_16_tlobo-w-gworo": (
        21,
        "Liefde & Huwelijk",
        "Felicitaties, verloving, bruiloft en tradities.",
    ),
    "lesson_01_olafbeth-1": (
        22,
        "Bijzondere Klanken",
        "Verdieping in bijzondere klanken, begadkefat-varianten en klassieke uitspraakwoorden.",
    ),
    "lesson_02_olafbeth-2": (
        23,
        "Leenwoorden & Uitspraak",
        "Verdieping in leenwoorden, klinkernuances en extra uitspraakvoorbeelden.",
    ),
    # Phase 6 (Display Fase 7): Tur Abdin & Diaspora (B1)
    "lesson_17_mazlo-l-turabdin": (
        24,
        "Reis naar Tur Abdin",
        "Reizen en familiebezoek in Tur Abdin.",
    ),
    "lesson_18_muzogo-w-maye": (25, "Klimaat & Water", "Het weer, klimaat en natuur."),
    "lesson_19_me-turabdin-l-berlin": (
        26,
        "Van Tur Abdin naar Berlijn",
        "Geschiedenis en verhalen uit de diaspora.",
    ),
    "lesson_20_yulfono": (27, "Studie & Opleiding", "Hoger onderwijs, beroep en toekomst."),
    # Phase 7 (Display Fase 8): Vloeiend Spreken (B2)
    "lesson_21_sohdutho-du-qloco": (28, "Rijbewijs & Verkeer", "Onderweg, rijden en verkeer."),
    "lesson_22_zabno-xalyo": (29, "Vrije Tijd II", "Uitgebreid praten over vrije tijd en cultuur."),
    "lesson_23_muklo-w-mastyo": (30, "Eten & Drinken II", "Uitgebreide keuken en recepten."),
    "lesson_24_mutoyo": (31, "Communicatie", "Media, telefoongesprekken en moderne communicatie."),
}

# Construction/bureaucracy terms in H6 that belong in 'Bouwen & Wonen' (lesson_06b_wonen)
H6_CONSTRUCTION_SEARCH_KEYS: frozenset[str] = frozenset(
    {
        "arsitakt",
        "baladiye",
        "biton",
        "boya",
        "camer",
        "cawode ne",
        "d macamri",
        "fsoso lu tecmiro",
        "sawtote",
    }
)

# Spiral split specs: (parent_lesson_id, [(target_lesson_id, max_count_or_None, prefer_phrases)])
SPIRAL_SPLIT_GROUPS: list[tuple[str, list[tuple[str, int | None, bool]]]] = [
    (
        "lesson_03_slomo",
        [
            ("lesson_03_slomo", 20, False),
            ("lesson_03b_voorstellen", 25, True),
            ("lesson_03c_kennismaken", None, False),
        ],
    ),
    (
        "lesson_04_iqartho",
        [
            ("lesson_04_iqartho", 24, False),
            ("lesson_04b_familie_zinnen", 28, True),
            ("lesson_04c_familie_verdieping", None, False),
        ],
    ),
    (
        "lesson_10_muklo",
        [
            ("lesson_10_muklo", 24, False),
            ("lesson_10b_aan_tafel", 30, False),
            ("lesson_10c_keuken", None, False),
        ],
    ),
    (
        "lesson_06_bayto",
        [
            ("lesson_06_bayto", 24, False),
            ("lesson_06b_wonen", None, False),
        ],
    ),
]
