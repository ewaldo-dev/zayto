"""
Curated Dutch instructions, semantic exercise types, grammar term keys,
worked-example explanations, and verified answer keys for all Qeryono
grammar and structured exercises across read_01 through read_10.

All user-facing Dutch text strictly obeys repository style rules:
- Zero emojis
- Zero middle dots (U+00B7)
- Zero em dashes (U+2014)
"""

from __future__ import annotations

from typing import Any

# Background notes attached to specific (exercise_id, row_index) open questions
# where the original workbook asked learners to search the internet.
BACKGROUND_NOTES: dict[tuple[str, int], str] = {
    ("ex_3_7_2_07", 3): (
        "Arkaḥ (Turks: Üçköy) is een historisch Suryoyo-dorp in Tur Abdin "
        "(provincie Mardin, zuidoost-Turkije), vlak bij het klooster Mor Malke. "
        "Van oudsher woonden er Syrisch-orthodoxe families die leefden van landbouw "
        "en veeteelt; een groot deel van de gemeenschap woont vandaag in de diaspora "
        "in Europa, onder meer in Nederland, Duitsland en Zweden."
    ),
    ("ex_3_9_2_07", 4): (
        "Voorbeelden van hedendaagse Suryoyo-media: tijdschriften zoals Qolo, "
        "Suroyo TV en Suryoyo Sat (televisie), online radiozenders, websites zoals "
        "Beth Mardutho en het Surayt-Aramees Online Project, en actieve groepen op "
        "sociale media."
    ),
}

# Semantic enrichment specs keyed by exercise_id for all structured Section B
# exercises across read_01..read_10.
# Each spec defines:
#   exercise_kind: "grammar_rows" | "sentence_transform" | "text_rewrite" | "fill_in_blank" | "open_question"
#   task_label_nl: short Dutch badge label
#   instruction_nl: clear Dutch instruction
#   grammar_terms: list of term keys matching mobile grammarTermGlossary.ts
#   merge_following_ids: optional list of subsequent exercise IDs to merge into this card
#   example: optional dict { prompt_lat, prompt_serto, answer_lat, answer_serto, answer_fields, explanation_nl }
#   items: list of structured sub-items, each with:
#       prompt_lat, prompt_serto, question_nl (optional),
#       answer_nl (optional), answer_lat (optional), answer_serto (optional),
#       answer_fields (optional list of {label_nl, latin, serto, note_nl})
GRAMMAR_EXERCISE_SPECS: dict[str, dict[str, Any]] = {
    # =========================================================================
    # read_01 (3.1): Het verhaal van de grootmoeder en de vos
    # =========================================================================
    "ex_3_1_2_05": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Enkelvoud vormen",
        "instruction_nl": "4. Wat is het enkelvoud van deze woorden?",
        "grammar_terms": ["hdonoyo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "az zage",
            "prompt_serto": "ܐܰܙ ܙܰܓܶܐ",
            "answer_lat": "u zago",
            "answer_serto": "ܐܘ ܙܰܓܐ",
            "explanation_nl": "Het meervoudslidwoord 'az' wordt 'u' (mannelijk) of 'i' (vrouwelijk) en de uitgang '-e' verandert naar '-o'.",
        },
        "items": [
            {
                "prompt_lat": "ac caynoṯe",
                "prompt_serto": "ܐܰܥ ܥܰܝܢܳܬ݂ܶܐ",
                "answer_fields": [{"label_nl": "Enkelvoud", "latin": "i cayno", "serto": "ܐܝ ܥܰܝܢܐ", "note_nl": "het oog / de bron (vr.)"}],
            },
            {
                "prompt_lat": "ab bece",
                "prompt_serto": "ܐܰܒ ܒܶܥܶܐ",
                "answer_fields": [{"label_nl": "Enkelvoud", "latin": "i bëcto", "serto": "ܐܝ ܒܷܥܬܐ", "note_nl": "het ei (vr.)"}],
            },
            {
                "prompt_lat": "an arcoṯe",
                "prompt_serto": "ܐܰܢ ܐܰܪܥܳܬ݂ܶܐ",
                "answer_fields": [{"label_nl": "Enkelvoud", "latin": "i arco", "serto": "ܐܝ ܐܰܪܥܐ", "note_nl": "het land / de grond (vr.)"}],
            },
            {
                "prompt_lat": "aṭ ṭarfe",
                "prompt_serto": "ܐܰܛ ܛܰܪܦܶܐ",
                "answer_fields": [{"label_nl": "Enkelvoud", "latin": "u ṭarfo", "serto": "ܐܘ ܛܰܪܦܐ", "note_nl": "het blad (m.)"}],
            },
        ],
    },
    "ex_3_1_2_06": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Verleden tijd",
        "instruction_nl": "5. Zet de volgende zinnen in de verleden tijd (mannelijk en vrouwelijk):",
        "grammar_terms": ["zabno_d_safec", "gawronoyo", "attonoyo"],
        "example": {
            "prompt_lat": "hiye komaḥke w komar",
            "prompt_serto": "ܗܝـܝܶܐ ܟܳܡܰܚܟܶܐ ܘܟܳܐܡܰܪ",
            "answer_lat": "hiye maḥkele w mërle",
            "answer_serto": "ܗܝـܝܶܐ ܡܰܚܟܶܠܶܗ ܘܡܷܪܠܶܗ",
            "explanation_nl": "Het tegenwoordige-tijdsprefix 'ko-' valt weg en het werkwoord krijgt de verleden-tijdsvorm (bijv. maḥkele / mërle).",
        },
        "items": [
            {
                "prompt_lat": "ono gëd howeno moro lu ḥalwo",
                "prompt_serto": "ܐܳܢܐ ܓܷܕ ܗܳܘܶܢܐ ܡܳܪܐ ܠܘ ܚܰܠܘܐ",
                "question_nl": "Ik zal op de melk passen.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "ono hawino moro lu ḥalwo", "serto": "ܐܳܢܐ ܗܰܘܝܢܐ ܡܳܪܐ ܠܘ ܚܰܠܘܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "ono hawiono moro lu ḥalwo", "serto": "ܐܳܢܐ ܗܰܘܝܳܢܐ ܡܳܪܐ ܠܘ ܚܰܠܘܐ"},
                ],
            },
            {
                "prompt_lat": "kobe u nargo li dawmo",
                "prompt_serto": "ܟܳܐܒܶܐ ܐܘ ܢܰܪܓܐ ܠܝ ܕܰܘܡܐ",
                "question_nl": "Hij geeft de bijl aan de boom.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "hule u nargo li dawmo", "serto": "ܗܘܠܶܗ ܐܘ ܢܰܪܓܐ ܠܝ ܕܰܘܡܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "hula u nargo li dawmo", "serto": "ܗܘܠܰܗ ܐܘ ܢܰܪܓܐ ܠܝ ܕܰܘܡܐ"},
                ],
            },
            {
                "prompt_lat": "lo kobac soḥe",
                "prompt_serto": "ܠܐ ܟܳܐܒܰܥ ܣܳܚܶܐ",
                "question_nl": "Hij wil niet zwemmen.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "lo abëc d soḥe", "serto": "ܠܐ ܐܰܒܷܥ ܕܣܳܚܶܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "lo abico d sëḥyo", "serto": "ܠܐ ܐܰܒܝܥܐ ܕܣܷܚܝܐ"},
                ],
            },
        ],
    },

    # =========================================================================
    # read_02 (3.2): Het einde van de leugen
    # =========================================================================
    "ex_3_2_2_02": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Meervoud vormen",
        "instruction_nl": "1. Wat is het meervoud van deze zelfstandige naamwoorden?",
        "grammar_terms": ["sagiyonoyo", "hdonoyo"],
        "example": {
            "prompt_lat": "u rucyo",
            "prompt_serto": "ܐܘ ܪܘܥܝܐ",
            "answer_lat": "ar rucye",
            "answer_serto": "ܐܰܪ ܪܘܥܝܶܐ",
            "explanation_nl": "Het enkelvoudslidwoord 'u' of 'i' wordt meervoud 'a-' (met assimilatie aan de eerste medeklinker) en het woord eindigt meestal op '-e' of '-oṯe'.",
        },
        "items": [
            {"prompt_lat": "i šato", "prompt_serto": "ܐܝ ܫܰܬܐ", "answer_fields": [{"label_nl": "Meervoud", "latin": "an ëšne", "serto": "ܐܰܢ ܐܷܫܢܶܐ", "note_nl": "de jaren (onregelmatig)"}]},
            {"prompt_lat": "u karmo", "prompt_serto": "ܐܘ ܟܰܪܡܐ", "answer_fields": [{"label_nl": "Meervoud", "latin": "ak karme", "serto": "ܐܰܟ ܟܰܪܡܶܐ", "note_nl": "de wijngaarden"}]},
            {"prompt_lat": "i aṯto", "prompt_serto": "ܐܝ ܐܰܬ݂ܬܐ", "answer_fields": [{"label_nl": "Meervoud", "latin": "an nëše", "serto": "ܐܰܢ ܢܷܫܶܐ", "note_nl": "de vrouwen (onregelmatig)"}]},
            {"prompt_lat": "u qaṭco", "prompt_serto": "ܐܘ ܩܰܛܥܐ", "answer_fields": [{"label_nl": "Meervoud", "latin": "aq qaṭce", "serto": "ܐܰܩ ܩܰܛܥܶܐ", "note_nl": "de kuddes"}]},
            {"prompt_lat": "i qriṯo", "prompt_serto": "ܐܝ ܩܪܝܬ݂ܐ", "answer_fields": [{"label_nl": "Meervoud", "latin": "aq qërwawoṯe", "serto": "ܐܰܩ ܩܷܪܘܰܘܳܬ݂ܶܐ", "note_nl": "de dorpen"}]},
            {"prompt_lat": "u bayto", "prompt_serto": "ܐܘ ܒܰܝܬܐ", "answer_fields": [{"label_nl": "Meervoud", "latin": "ab bote", "serto": "ܐܰܒ ܒܳܬܶܐ", "note_nl": "de huizen"}]},
        ],
    },
    "ex_3_2_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Bijvoeglijke vormen",
        "instruction_nl": "2. Geef het vrouwelijk enkelvoud en het meervoud van deze woorden:",
        "grammar_terms": ["attonoyo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "nuxroyo",
            "prompt_serto": "ܢܘܟ݂ܪܳܝܐ",
            "answer_fields": [
                {"label_nl": "Vrouwelijk enkelvoud", "latin": "nuxrayto", "serto": "ܢܘܟ݂ܪܰܝܬܐ"},
                {"label_nl": "Meervoud", "latin": "nuxroye", "serto": "ܢܘܟ݂ܪܳܝܶܐ"},
            ],
            "explanation_nl": "Bijvoeglijke naamwoorden op '-oyo' krijgen vrouwelijk '-ayto' en meervoud '-oye'; vormen op '-iwo' krijgen '-ëwto' en '-iwe'.",
        },
        "items": [
            {"prompt_lat": "Kafroyo", "prompt_serto": "ܟܰܦܪܳܝܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Kafrayto", "serto": "ܟܰܦܪܰܝܬܐ"}, {"label_nl": "Meervoud", "latin": "Kafroye", "serto": "ܟܰܦܪܳܝܶܐ"}]},
            {"prompt_lat": "qariwo", "prompt_serto": "ܩܰܪܝܘܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "qarëwto", "serto": "ܩܰܪܷܘܬܐ"}, {"label_nl": "Meervoud", "latin": "qariwe", "serto": "ܩܰܪܝܘܶܐ"}]},
            {"prompt_lat": "celoyo", "prompt_serto": "ܥܶܠܳܝܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "celayto", "serto": "ܥܶܠܰܝܬܐ"}, {"label_nl": "Meervoud", "latin": "celoye", "serto": "ܥܶܠܳܝܶܐ"}]},
            {"prompt_lat": "yatiwo", "prompt_serto": "ܝܰܬܝܘܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "yatëwto", "serto": "ܝܰܬܷܘܬܐ"}, {"label_nl": "Meervoud", "latin": "yatiwe", "serto": "ܝܰܬܝܘܶܐ"}]},
        ],
    },
    "ex_3_2_2_04": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Werkwoord afleiden",
        "instruction_nl": "3. Wat doen deze mensen? Geef het bijbehorende werkwoord in de tegenwoordige tijd meervoud:",
        "grammar_terms": ["zabno_d_ucdo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "ar rahoṭe",
            "prompt_serto": "ܐܰܪ ܪܰܗܳܛܶܐ",
            "answer_lat": "koruhṭi",
            "answer_serto": "ܟܳܪܘܗܛܝ",
            "explanation_nl": "Van het zelfstandig naamwoord voor de uitvoerder (de renners) leid je het werkwoord met 'ko-...-i' af (zij rennen).",
        },
        "items": [
            {"prompt_lat": "aš šaġole", "prompt_serto": "ܐܰܫ ܫܰܓ݂ܳܠܶܐ", "question_nl": "de werkers", "answer_fields": [{"label_nl": "Werkwoord", "latin": "košuġli", "serto": "ܟܳܫܘܓ݂ܠܝ", "note_nl": "zij werken"}]},
            {"prompt_lat": "ak kaṯowe", "prompt_serto": "ܐܰܟ ܟܰܬ݂ܳܘܶܐ", "question_nl": "de schrijvers", "answer_fields": [{"label_nl": "Werkwoord", "latin": "kokëṯwi", "serto": "ܟܳܟܷܬ݂ܘܝ", "note_nl": "zij schrijven"}]},
            {"prompt_lat": "aq qaroye", "prompt_serto": "ܐܰܩ ܩܰܪܳܝܶܐ", "question_nl": "de lezers", "answer_fields": [{"label_nl": "Werkwoord", "latin": "koqorën", "serto": "ܟܳܩܳܪܷܢ", "note_nl": "zij lezen"}]},
            {"prompt_lat": "am mëštacyone", "prompt_serto": "ܐܰܡ ܡܷܫܬܰܥܝܳܢܶܐ", "question_nl": "de spelers", "answer_fields": [{"label_nl": "Werkwoord", "latin": "komëštacën", "serto": "ܟܳܡܷܫܬܰܥܷܢ", "note_nl": "zij spelen"}]},
        ],
    },
    "ex_3_2_2_05": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Zinsomzetting",
        "instruction_nl": "4. Zet deze meervoudszinnen om naar mannelijk en vrouwelijk enkelvoud:",
        "grammar_terms": ["hdonoyo", "gawronoyo", "attonoyo"],
        "example": {
            "prompt_lat": "a) lo mërre mede w daciri lab bote",
            "prompt_serto": "ܐ: ܠܐ ܡܷܪܪܶܗ ܡܶܕܶܐ ܘܕܰܥܝܪܝ ܠܰܒ ܒܳܬܶܐ",
            "answer_fields": [
                {"label_nl": "Mannelijk enkelvoud", "latin": "lo mërle mede w dacër lu bayto", "serto": "ܠܐ ܡܷܪܠܶܗ ܡܶܕܶܐ ܘܕܰܥܷܪ ܠܘ ܒܰܝܬܐ"},
                {"label_nl": "Vrouwelijk enkelvoud", "latin": "lo mërla mede w daciro lu bayto", "serto": "ܠܐ ܡܷܪܠܰܗ ܡܶܕܶܐ ܘܕܰܥܝܪܐ ܠܘ ܒܰܝܬܐ"},
            ],
            "explanation_nl": "De meervoudsuitgang '-re' en '-i' verandert naar '-le' / '-ër' (mannelijk) en '-la' / '-iro' (vrouwelijk).",
        },
        "items": [
            {
                "prompt_lat": "b) xaliṣi mene",
                "prompt_serto": "ܒ: ܟ݂ܰܠܝܨܝ ܡܶܢܶܗ",
                "question_nl": "Zij raakten van hem verlost.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "xalëṣ mene", "serto": "ܟ݂ܰܠܷܨ ܡܶܢܶܗ"},
                    {"label_nl": "Vrouwelijk", "latin": "xaliṣo mene", "serto": "ܟ݂ܰܠܝܨܐ ܡܶܢܶܗ"},
                ],
            },
            {
                "prompt_lat": "c) mëftakarre disa dugle komdagal",
                "prompt_serto": "ܓ: ܡܷܦܬܰܟܰܪܪܶܗ ܕܝܣܰܐ ܕܘܓܠܶܐ ܟܳܡܕܰܓܰܠ",
                "question_nl": "Zij dachten dat hij weer leugens vertelde.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "mëftakarle disa dugle komdagal", "serto": "ܡܷܦܬܰܟܰܪܠܶܗ ܕܝܣܰܐ ܕܘܓܠܶܐ ܟܳܡܕܰܓܰܠ"},
                    {"label_nl": "Vrouwelijk", "latin": "mëftakarla disa dugle komdagal", "serto": "ܡܷܦܬܰܟܰܪܠܰܗ ܕܝܣܰܐ ܕܘܓܠܶܐ ܟܳܡܕܰܓܰܠ"},
                ],
            },
            {
                "prompt_lat": "d) ḥzalle d kale yatiwo",
                "prompt_serto": "ܕ: ܚܙܰܠܠܶܗ ܕܟܰܠܶܗ ܝܰܬܝܘܐ",
                "question_nl": "Zij zagen dat hij daar zat.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "ḥzele d kale yatiwo", "serto": "ܚܙܶܠܶܗ ܕܟܰܠܶܗ ܝܰܬܝܘܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "ḥzela d kale yatiwo", "serto": "ܚܙܶܠܰܗ ܕܟܰܠܶܗ ܝܰܬܝܘܐ"},
                ],
            },
            {
                "prompt_lat": "e) mëtyaqanne d kowe d u dewo oṯe lac ceze",
                "prompt_serto": "ܗ: ܡܷܬܝܰܩܰܢܢܶܗ ܕܟܳܘܶܐ ܕܐܘ ܕܶܘܳܐ ܐܳܬ݂ܶܐ ܠܰܥ ܥܶܙܶܐ",
                "question_nl": "Zij waren ervan overtuigd dat de wolf bij de geiten kon komen.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "mëtyaqanle d kowe d u dewo oṯe lac ceze", "serto": "ܡܷܬܝܰܩܰܢܠܶܗ ܕܟܳܘܶܐ ܕܐܘ ܕܶܘܳܐ ܐܳܬ݂ܶܐ ܠܰܥ ܥܶܙܶܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "mëtyaqanla d kowe d u dewo oṯe lac ceze", "serto": "ܡܷܬܝܰܩܰܢܠܰܗ ܕܟܳܘܶܐ ܕܐܘ ܕܶܘܳܐ ܐܳܬ݂ܶܐ ܠܰܥ ܥܶܙܶܐ"},
                ],
            },
            {
                "prompt_lat": "f) komidamri cal ad dugle du rucyo",
                "prompt_serto": "ܘ: ܟܳܡܝܕܰܡܪܝ ܥܰܠ ܐܰܕ ܕܘܓܠܶܐ ܕܘ ܪܘܥܝܐ",
                "question_nl": "Zij verbazen zich over de leugens van de herder.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "komidamar cal ad dugle du rucyo", "serto": "ܟܳܡܝܕܰܡܰܪ ܥܰܠ ܐܰܕ ܕܘܓܠܶܐ ܕܘ ܪܘܥܝܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "komidamro cal ad dugle du rucyo", "serto": "ܟܳܡܝܕܰܡܪܐ ܥܰܠ ܐܰܕ ܕܘܓܠܶܐ ܕܘ ܪܘܥܝܐ"},
                ],
            },
        ],
    },
    "ex_3_2_2_06": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Synoniemen",
        "instruction_nl": "5. Geef synoniemen of verwante woorden voor deze begrippen:",
        "grammar_terms": ["dumyoyo"],
        "example": {
            "prompt_lat": "disa",
            "prompt_serto": "ܕܝܣܰܐ",
            "answer_lat": "naqla ḥreto",
            "answer_serto": "ܢܰܩܠܰܐ ܚܪܶܬܐ",
            "explanation_nl": "Beide uitdrukkingen betekenen 'opnieuw' of 'nog een keer'.",
        },
        "items": [
            {"prompt_lat": "bälädiye", "prompt_serto": "ܒܱܠܱܕܝـܝܶܐ", "answer_fields": [{"label_nl": "Synoniem", "latin": "beṯ mdabronuṯo / mërko", "serto": "ܒܶܝܬ݂ ܡܕܰܒܪܳܢܘܬ݂ܐ", "note_nl": "gemeente / dorpsbestuur"}]},
            {"prompt_lat": "iḏa", "prompt_serto": "ܐܝܕ݂ܰܐ", "answer_fields": [{"label_nl": "Synoniem", "latin": "en", "serto": "ܐܶܢ", "note_nl": "als / indien"}]},
            {"prompt_lat": "qay", "prompt_serto": "ܩܰܝ", "answer_fields": [{"label_nl": "Synoniem", "latin": "l mën", "serto": "ܠܡܷܢ", "note_nl": "waarom"}]},
            {"prompt_lat": "cewono", "prompt_serto": "ܥܶܘܳܢܐ", "answer_fields": [{"label_nl": "Synoniem", "latin": "cudrono / hawara", "serto": "ܥܘܕܪܳܢܐ", "note_nl": "hulp"}]},
            {"prompt_lat": "cayla", "prompt_serto": "ܥܰܝܠܰܐ", "answer_fields": [{"label_nl": "Synoniem", "latin": "iqarṯo", "serto": "ܐܝܩܰܪܬ݂ܐ", "note_nl": "gezin / familie"}]},
        ],
    },

    # =========================================================================
    # read_03 (3.3): De verdeling (Paluta)
    # =========================================================================
    "ex_3_3_2_02": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Zinnen maken",
        "instruction_nl": "1. Maak een korte zin met elk van deze woorden uit het verhaal:",
        "grammar_terms": [],
        "example": {
            "prompt_lat": "bahro",
            "prompt_serto": "ܒܰܗܪܐ",
            "answer_lat": "Maqëṯle i šroġo w hawi bahro.",
            "answer_serto": "ܡܰܩܷܬ݂ܠܶܗ ܐܝ ܫܪܳܓ݂ܐ ܘܗܰܘܝ ܒܰܗܪܐ.",
            "explanation_nl": "Gebruik het woord in een duidelijke contextzin (hier: 'Hij stak de lamp aan en het werd licht').",
        },
        "items": [
            {"prompt_lat": "čaye", "prompt_serto": "ܫ̰ܰܝܶܐ", "question_nl": "thee", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "I emo mlela u stëkan du qašo čaye.", "serto": "ܐܝ ܐܶܡܐ ܡܠܶܠܰܗ ܐܘ ܣܬܷܟܰܐܢ ܕܘ ܩܰܫܐ ܫ̰ܰܝܶܐ."}]},
            {"prompt_lat": "ṭlawḥe", "prompt_serto": "ܛܠܰܘܚܶܐ", "question_nl": "linzen", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "Bu ṣawmo kombašlën ṭlawḥe cam baṣle.", "serto": "ܒܘ ܨܰܘܡܐ ܟܳܡܒܰܫܠܷܢ ܛܠܰܘܚܶܐ ܥܰܡ ܒܰܨܠܶܐ."}]},
            {"prompt_lat": "paluta", "prompt_serto": "ܦ݁ܰܠܘܬܰܐ", "question_nl": "gezamenlijke hulpdag", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "Bi paluta an noše di qriṯo komcawni lë ḥḏoḏe.", "serto": "ܒܝ ܦ݁ܰܠܘܬܰܐ ܐܰܢ ܢܳܫܶܐ ܕܝ ܩܪܝܬ݂ܐ ܟܳܡܥܰܘܢܝ ܠܷܚܕ݂ܳܕ݂ܶܐ."}]},
            {"prompt_lat": "aṯoye", "prompt_serto": "ܐܰܬ݂ܳܝܶܐ", "question_nl": "gasten / bezoekers", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "Aṯi aṯoye lu baytayḏan b ramšo.", "serto": "ܐܰܬ݂ܝ ܐܰܬ݂ܳܝܶܐ ܠܘ ܒܰܝܬܰܝܕ݂ܰܢ ܒܪܰܡܫܐ."}]},
        ],
    },
    "ex_3_3_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Enkelvoud vormen",
        "instruction_nl": "2. Geef het mannelijk en vrouwelijk enkelvoud van deze bijvoeglijke naamwoorden:",
        "grammar_terms": ["hdonoyo", "gawronoyo", "attonoyo"],
        "example": {
            "prompt_lat": "sowe",
            "prompt_serto": "ܣܳܘܶܐ",
            "answer_fields": [
                {"label_nl": "Mannelijk enkelvoud", "latin": "sowo", "serto": "ܣܳܘܐ"},
                {"label_nl": "Vrouwelijk enkelvoud", "latin": "sawto", "serto": "ܣܰܘܬܐ"},
            ],
            "explanation_nl": "De meervoudsuitgang '-e' verandert naar '-o' (mannelijk) en '-to' / '-ëwto' / '-ayto' (vrouwelijk).",
        },
        "items": [
            {"prompt_lat": "yatiwe", "prompt_serto": "ܝܰܬܝܘܶܐ", "answer_fields": [{"label_nl": "Mannelijk", "latin": "yatiwo", "serto": "ܝܰܬܝܘܐ"}, {"label_nl": "Vrouwelijk", "latin": "yatëwto", "serto": "ܝܰܬܷܘܬܐ"}]},
            {"prompt_lat": "qamoye", "prompt_serto": "ܩܰܡܳܝܶܐ", "answer_fields": [{"label_nl": "Mannelijk", "latin": "qamoyo", "serto": "ܩܰܡܳܝܐ"}, {"label_nl": "Vrouwelijk", "latin": "qamayto", "serto": "ܩܰܡܰܝܬܐ"}]},
            {"prompt_lat": "šmayone", "prompt_serto": "ܫܡܰܝܳܢܶܐ", "answer_fields": [{"label_nl": "Mannelijk", "latin": "šmayono", "serto": "ܫܡܰܝܳܢܐ"}, {"label_nl": "Vrouwelijk", "latin": "šmayoniṯo", "serto": "ܫܡܰܝܳܢܝܬ݂ܐ"}]},
            {"prompt_lat": "aṯoye", "prompt_serto": "ܐܰܬ݂ܳܝܶܐ", "answer_fields": [{"label_nl": "Mannelijk", "latin": "aṯoyo", "serto": "ܐܰܬ݂ܳܝܐ"}, {"label_nl": "Vrouwelijk", "latin": "aṯayto", "serto": "ܐܰܬ݂ܰܝܬܐ"}]},
        ],
    },
    "ex_3_3_2_04": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Verbale naamwoorden",
        "instruction_nl": "3. Welke zelfstandige of verbale naamwoorden horen bij deze werkwoorden?",
        "grammar_terms": ["esmo_meltoyo"],
        "example": {
            "prompt_lat": "nošaq, nëšqo",
            "prompt_serto": "ܢܳܫܰܩ، ܢܷܫܩܐ",
            "answer_lat": "nšaqto / nšoqo",
            "answer_serto": "ܢܫܰܩܬܐ / ܢܫܳܩܐ",
            "explanation_nl": "Van elk werkwoord kan een verbaal naamwoord (de handeling zelf, zoals 'het kussen') worden gevormd.",
        },
        "items": [
            {"prompt_lat": "oṯe, ëṯyo", "prompt_serto": "ܐܳܬ݂ܶܐ، ܐܷܬ݂ܝܐ", "question_nl": "komen", "answer_fields": [{"label_nl": "Verbaal naamwoord", "latin": "ëṯyo / meṯoyo", "serto": "ܐܷܬ݂ܝܐ / ܡܶܬ݂ܳܝܐ", "note_nl": "de komst"}]},
            {"prompt_lat": "mšayal, mšaylo", "prompt_serto": "ܡܫܰܝܰܠ، ܡܫܰܝܠܐ", "question_nl": "vragen", "answer_fields": [{"label_nl": "Verbaal naamwoord", "latin": "šwolo / mšaylo", "serto": "ܫܘܳܠܐ / ܡܫܰܝܠܐ", "note_nl": "de vraag"}]},
            {"prompt_lat": "mkamal, mkamlo", "prompt_serto": "ܡܟܰܡܰܠ، ܡܟܰܡܠܐ", "question_nl": "voltooien", "answer_fields": [{"label_nl": "Verbaal naamwoord", "latin": "mkamlo / šulomo", "serto": "ܡܟܰܡܠܐ", "note_nl": "de voltooiing"}]},
            {"prompt_lat": "maxlaṣ, maxalṣo", "prompt_serto": "ܡܰܟ݂ܠܰܨ، ܡܰܟ݂ܰܠܨܐ", "question_nl": "redden / afronden", "answer_fields": [{"label_nl": "Verbaal naamwoord", "latin": "maxalṣo / xloṣo", "serto": "ܡܰܟ݂ܰܠܨܐ / ܟ݂ܠܳܨܐ", "note_nl": "de redding"}]},
            {"prompt_lat": "madcar, madacro", "prompt_serto": "ܡܰܕܥܰܪ، ܡܰܕܰܥܪܐ", "question_nl": "teruggeven / antwoorden", "answer_fields": [{"label_nl": "Verbaal naamwoord", "latin": "madacro / ducoro", "serto": "ܡܰܕܰܥܪܐ / ܕܘܥܳܪܐ", "note_nl": "het teruggeven"}]},
        ],
    },
    "ex_3_3_2_05": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Geslacht en meervoud",
        "instruction_nl": "4. Bepaal of het woord mannelijk ('u') of vrouwelijk ('i') is en geef het meervoud:",
        "grammar_terms": ["gawronoyo", "attonoyo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "xer",
            "prompt_serto": "ܟ݂ܶܝܪ",
            "answer_fields": [
                {"label_nl": "Geslacht + lidwoord", "latin": "u xer (mannelijk)", "serto": "ܐܘ ܟ݂ܶܝܪ"},
                {"label_nl": "Meervoud", "latin": "ax xere", "serto": "ܐܰܟ݂ ܟ݂ܶܝܪܶܐ"},
            ],
            "explanation_nl": "In het Surayt krijgt elk mannelijk enkelvoud het lidwoord 'u' en vrouwelijk enkelvoud het lidwoord 'i'.",
        },
        "items": [
            {"prompt_lat": "qëdaḥ", "prompt_serto": "ܩܷܕܰܚ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "u qëdaḥ (m.)", "serto": "ܐܘ ܩܷܕܰܚ"}, {"label_nl": "Meervoud", "latin": "aq qëdaḥe", "serto": "ܐܰܩ ܩܷܕܰܚܶܐ"}]},
            {"prompt_lat": "arco", "prompt_serto": "ܐܰܪܥܐ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "i arco (vr.)", "serto": "ܐܝ ܐܰܪܥܐ"}, {"label_nl": "Meervoud", "latin": "an arcoṯe", "serto": "ܐܰܢ ܐܰܪܥܳܬ݂ܶܐ"}]},
            {"prompt_lat": "qašo", "prompt_serto": "ܩܰܫܐ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "u qašo (m.)", "serto": "ܐܘ ܩܰܫܐ"}, {"label_nl": "Meervoud", "latin": "aq qaše", "serto": "ܐܰܩ ܩܰܫܶܐ"}]},
            {"prompt_lat": "paluta", "prompt_serto": "ܦ݁ܰܠܘܬܰܐ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "i paluta (vr.)", "serto": "ܐܝ ܦ݁ܰܠܘܬܰܐ"}, {"label_nl": "Meervoud", "latin": "ap palutat", "serto": "ܐܰܦ݁ ܦ݁ܰܠܘܬܰܐܬ"}]},
            {"prompt_lat": "šroġo", "prompt_serto": "ܫܪܳܓ݂ܐ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "i šroġo (vr.)", "serto": "ܐܝ ܫܪܳܓ݂ܐ"}, {"label_nl": "Meervoud", "latin": "aš šroġe", "serto": "ܐܰܫ ܫܪܳܓ݂ܶܐ"}]},
        ],
    },
    "ex_3_3_2_06": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Synoniemen",
        "instruction_nl": "5. Geef een synoniem (Surayt-equivalent) voor deze woorden en uitdrukkingen:",
        "grammar_terms": ["dumyoyo"],
        "example": {
            "prompt_lat": "jëddo",
            "prompt_serto": "ܔܷܕܕܐ",
            "answer_lat": "qaššo / sowo",
            "answer_serto": "ܩܰܫܫܐ / ܣܳܘܐ",
            "explanation_nl": "Veel leenwoorden uit het gesproken Surayt hebben een klassiek Syrisch synoniem.",
        },
        "items": [
            {"prompt_lat": "šaxṣat", "prompt_serto": "ܫܰܟ݂ܨܰܬ", "answer_fields": [{"label_nl": "Synoniem", "latin": "farṣufe / noše", "serto": "ܦܰܪܨܘܦܶܐ / ܢܳܫܶܐ", "note_nl": "personen"}]},
            {"prompt_lat": "zlam", "prompt_serto": "ܙܠܰܐܡ", "answer_fields": [{"label_nl": "Synoniem", "latin": "gawro", "serto": "ܓܰܘܪܐ", "note_nl": "man"}]},
            {"prompt_lat": "mäzäle", "prompt_serto": "ܡܱܙܱܠܶܐ", "answer_fields": [{"label_nl": "Synoniem", "latin": "qelayto", "serto": "ܩܶܠܰܝܬܐ", "note_nl": "kamer"}]},
            {"prompt_lat": "comar baytux", "prompt_serto": "ܥܳܡܰܪ ܒܰܝܬܘܟ݂", "answer_fields": [{"label_nl": "Betekenis / synoniem", "latin": "tawdi ġäläbe", "serto": "ܬܰܘܕܝ ܓ݂ܱܠܱܒܶܐ", "note_nl": "hartelijk dank (letterlijk: moge je huis bloeien)"}]},
            {"prompt_lat": "kalla", "prompt_serto": "ܟܰܠܠܰܐ", "answer_fields": [{"label_nl": "Synoniem", "latin": "qayëm", "serto": "ܩܰܝܷܡ", "note_nl": "daar is zij / zij staat daar"}]},
        ],
    },

    # =========================================================================
    # read_04 (3.4): Suryoyo wijn
    # =========================================================================
    "ex_3_4_2_02": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Bijvoeglijke vormen",
        "instruction_nl": "1. Geef het vrouwelijk enkelvoud en het meervoud van deze bijvoeglijke naamwoorden:",
        "grammar_terms": ["hdonoyo", "attonoyo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "ḥeworo",
            "prompt_serto": "ܚܶܘܳܪܐ",
            "answer_fields": [
                {"label_nl": "Vrouwelijk enkelvoud", "latin": "ḥewarto", "serto": "ܚܶܘܰܪܬܐ"},
                {"label_nl": "Meervoud", "latin": "ḥewore", "serto": "ܚܶܘܳܪܶܐ"},
            ],
            "explanation_nl": "De mannelijke uitgang '-o' verandert naar '-to' (vrouwelijk) en '-e' (meervoud).",
        },
        "items": [
            {"prompt_lat": "mšamho", "prompt_serto": "ܡܫܰܡܗܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "mšamëhto", "serto": "ܡܫܰܡܷܗܬܐ"}, {"label_nl": "Meervoud", "latin": "mšamhe", "serto": "ܡܫܰܡܗܶܐ"}]},
            {"prompt_lat": "zoyudo", "prompt_serto": "ܙܳܝܘܕܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "zoyudto", "serto": "ܙܳܝܘܕܬܐ"}, {"label_nl": "Meervoud", "latin": "zoyude", "serto": "ܙܳܝܘܕܶܐ"}]},
            {"prompt_lat": "basimo", "prompt_serto": "ܒܰܣܝܡܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "basëmto", "serto": "ܒܰܣܷܡܬܐ"}, {"label_nl": "Meervoud", "latin": "basime", "serto": "ܒܰܣܝܡܶܐ"}]},
            {"prompt_lat": "komo", "prompt_serto": "ܟܳܡܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "kamto", "serto": "ܟܰܡܬܐ"}, {"label_nl": "Meervoud", "latin": "kome", "serto": "ܟܳܡܶܐ"}]},
            {"prompt_lat": "ṭawwo", "prompt_serto": "ܛܰܘܘܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "ṭawto", "serto": "ܛܰܘܬܐ"}, {"label_nl": "Meervoud", "latin": "ṭawwe", "serto": "ܛܰܘܘܶܐ"}]},
            {"prompt_lat": "catiqo", "prompt_serto": "ܥܰܬܝܩܐ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "catëqto", "serto": "ܥܰܬܷܩܬܐ"}, {"label_nl": "Meervoud", "latin": "catiqe", "serto": "ܥܰܬܝܩܶܐ"}]},
        ],
    },
    "ex_3_4_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Wortel en stamvorm",
        "instruction_nl": "2. Bepaal de wortel (šëršo) en de stamvorm (kaylo) van deze werkwoorden uit het verhaal:",
        "grammar_terms": ["serso", "kaylo"],
        "example": {
            "prompt_lat": "mnaqiwayna",
            "prompt_serto": "ܡܢܰܩܝܘܰܝܢܰܐ",
            "answer_fields": [
                {"label_nl": "Wortel (šëršo)", "latin": "nqy", "serto": "ܢܩܝ"},
                {"label_nl": "Stamvorm (kaylo)", "latin": "II", "serto": "II"},
            ],
            "explanation_nl": "Verwijder voor- en achtervoegsels ('m-', '-wayna') om de drie wortelmedeklinkers te vinden; het voorvoegsel 'm-' met 'a' wijst op stam II (Pa'el).",
        },
        "items": [
            {"prompt_lat": "pëčqiwaynanne", "prompt_serto": "ܦܷ݁ܫ̰ܩܝܘܰܝܢܰܢܢܶܗ", "answer_fields": [{"label_nl": "Wortel", "latin": "pčq", "serto": "ܦ݁ܫ̰ܩ"}, {"label_nl": "Stamvorm", "latin": "I", "serto": "I"}]},
            {"prompt_lat": "misëmwa", "prompt_serto": "ܡܝܣܷܡܘܰܐ", "answer_fields": [{"label_nl": "Wortel", "latin": "sym", "serto": "ܣܝܡ"}, {"label_nl": "Stamvorm", "latin": "I passief (Im)", "serto": "I ܚܳܫܘܫܳܝܐ"}]},
            {"prompt_lat": "molaffallan", "prompt_serto": "ܡܳܠܰܦܦܰܠܠܰܢ", "answer_fields": [{"label_nl": "Wortel", "latin": "ylp", "serto": "ܝܠܦ"}, {"label_nl": "Stamvorm", "latin": "III", "serto": "III"}]},
            {"prompt_lat": "cuṣriwaynanne", "prompt_serto": "ܥܘܨܪܝܘܰܝܢܰܢܢܶܗ", "answer_fields": [{"label_nl": "Wortel", "latin": "cṣr", "serto": "ܥܨܪ"}, {"label_nl": "Stamvorm", "latin": "I", "serto": "I"}]},
            {"prompt_lat": "malimiwayna", "prompt_serto": "ܡܰܠܝܡܝܘܰܝܢܰܐ", "answer_fields": [{"label_nl": "Wortel", "latin": "lym", "serto": "ܠܝܡ"}, {"label_nl": "Stamvorm", "latin": "III", "serto": "III"}]},
            {"prompt_lat": "makiwiwayna", "prompt_serto": "ܡܰܟܝܘܝܘܰܝܢܰܐ", "answer_fields": [{"label_nl": "Wortel", "latin": "kyw", "serto": "ܟܝܘ"}, {"label_nl": "Stamvorm", "latin": "III", "serto": "III"}]},
            {"prompt_lat": "maḥtiwayna", "prompt_serto": "ܡܰܚܬܝܘܰܝܢܰܐ", "answer_fields": [{"label_nl": "Wortel", "latin": "nḥt", "serto": "ܢܚܬ"}, {"label_nl": "Stamvorm", "latin": "III", "serto": "III"}]},
            {"prompt_lat": "ṭoriwaynanne", "prompt_serto": "ܛܳܪܝܘܰܝܢܰܢܢܶܗ", "answer_fields": [{"label_nl": "Wortel", "latin": "ṭry", "serto": "ܛܪܝ"}, {"label_nl": "Stamvorm", "latin": "I", "serto": "I"}]},
        ],
    },
    "ex_3_4_2_04": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Stam I vs. Stam III",
        "instruction_nl": "3. Maak twee voorbeeldzinnen die het verschil tonen tussen 'leren' (stam I) en 'onderwijzen' (stam III):",
        "grammar_terms": ["kaylo"],
        "items": [
            {
                "prompt_lat": "a) yolaf, yëlfo (leren)",
                "prompt_serto": "ܐ: ܝܳܠܰܦ، ܝܷܠܦܐ",
                "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U nacimo koyolaf lišono Surayt.", "serto": "ܐܘ ܢܰܥܝܡܐ ܟܳܝܳܠܰܦ ܠܝܫܳܢܐ ܣܘܪܰܝܬ.", "note_nl": "De jongen leert Surayt."}],
            },
            {
                "prompt_lat": "b) molaf, mëlfo (onderwijzen)",
                "prompt_serto": "ܒ: ܡܳܠܰܦ، ܡܷܠܦܐ",
                "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U malfono komolaf lay yolufe.", "serto": "ܐܘ ܡܰܠܦܳܢܐ ܟܳܡܳܠܰܦ ܠܰܝ ܝܳܠܘܦܶܐ.", "note_nl": "De leraar onderwijst de leerlingen."}],
            },
        ],
    },
    "ex_3_4_2_05": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Stamvorm en verbaal naamwoord",
        "instruction_nl": "4. Geef de stamvorm (kaylo) en het verbaal naamwoord (ëšmo mëlṯoyo) van deze werkwoorden:",
        "grammar_terms": ["kaylo", "esmo_meltoyo"],
        "example": {
            "prompt_lat": "kosaymi",
            "prompt_serto": "ܟܳܣܰܝܡܝ",
            "answer_lat": "sym I: syomo",
            "answer_serto": "ܣܝܡ I: ܣܝܳܡܐ",
            "explanation_nl": "Stam I-werkwoorden vormen hun verbaal naamwoord volgens het patroon C1C2oC3o (zoals syomo, het maken).",
        },
        "items": [
            {"prompt_lat": "košotele", "prompt_serto": "ܟܳܫܳܬܶܠܶܗ", "answer_fields": [{"label_nl": "Stam + naamwoord", "latin": "šty I: štoyo", "serto": "ܫܬܝ I: ܫܬܳܝܐ", "note_nl": "het drinken"}]},
            {"prompt_lat": "qorafwa", "prompt_serto": "ܩܳܪܰܦܘܰܐ", "answer_fields": [{"label_nl": "Stam + naamwoord", "latin": "qrp I: qrofo", "serto": "ܩܪܦ I: ܩܪܳܦܐ", "note_nl": "het afschuimen / scheppen"}]},
            {"prompt_lat": "mṣafewa", "prompt_serto": "ܡܨܰܦܶܘܰܐ", "answer_fields": [{"label_nl": "Stam + naamwoord", "latin": "ṣpy II: mṣafyo / ṣfoyo", "serto": "ܨܦܝ II: ܡܨܰܦܝܐ", "note_nl": "het filteren / zuiveren"}]},
            {"prompt_lat": "mnaqiwayna", "prompt_serto": "ܡܢܰܩܝܘܰܝܢܰܐ", "answer_fields": [{"label_nl": "Stam + naamwoord", "latin": "nqy II: mnaqyo / nqoyo", "serto": "ܢܩܝ II: ܡܢܰܩܝܐ", "note_nl": "het schoonmaken / uitzoeken"}]},
            {"prompt_lat": "komaltmina", "prompt_serto": "ܟܳܡܰܠܬܡܝܢܰܐ", "answer_fields": [{"label_nl": "Stam + naamwoord", "latin": "lym IIIp: maltmo", "serto": "ܠܝܡ IIIp: ܡܰܠܬܡܐ", "note_nl": "het verzamelen"}]},
            {"prompt_lat": "komabërmo", "prompt_serto": "ܟܳܡܰܒܷܪܡܐ", "answer_fields": [{"label_nl": "Stam + naamwoord", "latin": "brm III: mabarmo", "serto": "ܒܪܡ III: ܡܰܒܰܪܡܐ", "note_nl": "het omdraaien / laten veranderen"}]},
        ],
    },
    "ex_3_4_2_06": {
        "exercise_kind": "open_question",
        "task_label_nl": "Zoeken in de tekst",
        "instruction_nl": "5. Zoek vijf bezittelijke verbindingen (tusire moroye, met 'd-') in het verhaal, zoals in het voorbeeld:",
        "grammar_terms": ["esoro"],
        "example": {
            "prompt_lat": "syomo du ḥamro",
            "prompt_serto": "ܣܝܳܡܐ ܕܘ ܚܰܡܪܐ",
            "explanation_nl": "Het maken van de wijn: twee naamwoorden verbonden door 'du' (van de).",
        },
        "items": [
            {
                "prompt_lat": "Zoek 5 verbindingen met 'd-' / 'du' / 'di' / 'da-' in het verhaal",
                "prompt_serto": "ܟܪܰܟ݂ ܥܰܠ ܚܰܡܫܐ ܬܘܣܝܪܶܐ ܡܳܪܳܝܶܐ ܒܝ ܟܬ݂ܰܘܬܰܬ݂ܶܐ",
                "answer_nl": "Voorbeelden uit het verhaal: u maxtabzabno du ḥamro (de geschiedenis van de wijn), aq qërwawoṯe d Ṭurcabdin (de dorpen van Tur Abdin), ac cënwe du karmo (de druiven van de wijngaard), u ṭacmo du ḥamro (de smaak van de wijn), u štoyo du ḥamro (het drinken van de wijn).",
            },
        ],
    },

    # =========================================================================
    # read_05 (3.5): Weefgetouw en sociale media
    # =========================================================================
    "ex_3_5_2_02": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Werkwoord-analyse",
        "instruction_nl": "1. Ontleed deze werkwoorden (wortel, stamvorm, tijd, persoon en suffix) en maak een korte voorbeeldzin:",
        "grammar_terms": ["serso", "kaylo", "zabno_d_ucdo", "farsufo"],
        "merge_following_ids": ["ex_3_5_2_03", "ex_3_5_2_04", "ex_3_5_2_05"],
        "example": {
            "prompt_lat": "komaḥwele",
            "prompt_serto": "ܟܳܡܰܚܘܶܠܶܗ",
            "answer_fields": [
                {"label_nl": "Wortel (šëršo)", "latin": "ḥwy", "serto": "ܚܘܝ"},
                {"label_nl": "Stamvorm (kaylo)", "latin": "III", "serto": "III"},
                {"label_nl": "Tijd (zabno)", "latin": "zabno d ucdo (tegenwoordige tijd)", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                {"label_nl": "Persoon (farṣufo)", "latin": "hiye (3e pers. m. ev.)", "serto": "ܗܝـܝܶܐ"},
                {"label_nl": "Met suffix (cam)", "latin": "objectssuffix -le (hem)", "serto": "ܢܰܩܝܦܐ ܚܳܫܘܫܳܝܐ -ܠܶܗ"},
            ],
            "explanation_nl": "Ontleed het werkwoord stap voor stap: vind eerst de 3 wortelmedeklinkers, daarna stam, tijd en persoonsuitgang.",
        },
        "items": [
            {
                "prompt_lat": "lëḏciwaynanne",
                "prompt_serto": "ܠܐܷܕ݂ܥܝܘܰܝܢܰܢܢܶܗ",
                "question_nl": "Wij kenden hen niet.",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "yḏc", "serto": "ܝܕ݂ܥ"},
                    {"label_nl": "Stamvorm", "latin": "I", "serto": "I"},
                    {"label_nl": "Tijd", "latin": "zabno d šafëcwa (verleden tijd met -wa)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥܘܰܐ"},
                    {"label_nl": "Persoon", "latin": "aḥna (1e pers. mv.) + ontkenning lo-", "serto": "ܐܰܚܢܰܐ"},
                    {"label_nl": "Suffix", "latin": "-ne (hen, 3e pers. mv.)", "serto": "-ܢܶܗ"},
                ],
            },
            {
                "prompt_lat": "komitawmarre",
                "prompt_serto": "ܟܳܡܝܬܰܘܡܰܪܪܶܗ",
                "question_nl": "Er wordt tegen hen gezegd / zij worden genoemd.",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "ʾmr", "serto": "ܐܡܪ"},
                    {"label_nl": "Stamvorm", "latin": "I passief (Im)", "serto": "I ܚܳܫܘܫܳܝܐ"},
                    {"label_nl": "Tijd", "latin": "zabno d ucdo (tegenwoordige tijd)", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                    {"label_nl": "Persoon", "latin": "3e pers. m. ev. (onpersoonlijk)", "serto": "ܦܰܪܨܘܦܐ ܬܠܝܬ݂ܳܝܐ"},
                    {"label_nl": "Suffix", "latin": "-le / -re (tegen hen)", "serto": "-ܪܶܗ"},
                ],
            },
            {
                "prompt_lat": "hulelan",
                "prompt_serto": "ܗܘܠܶܠܰܢ",
                "question_nl": "Hij gaf ons.",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "yhb", "serto": "ܝܗܒ"},
                    {"label_nl": "Stamvorm", "latin": "I", "serto": "I"},
                    {"label_nl": "Tijd", "latin": "zabno d šafëc (verleden tijd)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"},
                    {"label_nl": "Persoon", "latin": "hiye (3e pers. m. ev.)", "serto": "ܗܝـܝܶܐ"},
                    {"label_nl": "Suffix", "latin": "-lan (aan ons, 1e pers. mv.)", "serto": "-ܠܰܢ"},
                ],
            },
        ],
    },
    "ex_3_5_2_06": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Tegenstellingen",
        "instruction_nl": "2. Geef het tegengestelde woord (dalqubloyo) uit het verhaal voor deze begrippen:",
        "grammar_terms": ["dalqubloyo"],
        "example": {
            "prompt_lat": "komo (zwart)",
            "prompt_serto": "ܟܳܡܐ",
            "answer_lat": "ḥeworo (wit)",
            "answer_serto": "ܚܶܘܳܪܐ",
            "explanation_nl": "Koppel elk woord aan zijn directe tegenhanger uit het verhaal.",
        },
        "items": [
            {"prompt_lat": "rabo (groot)", "prompt_serto": "ܪܰܒܐ", "answer_fields": [{"label_nl": "Tegengestelde", "latin": "zcuro", "serto": "ܙܥܘܪܐ", "note_nl": "klein"}]},
            {"prompt_lat": "msimone (positief)", "prompt_serto": "ܡܣܝܡܳܢܶܐ", "answer_fields": [{"label_nl": "Tegengestelde", "latin": "mrimone", "serto": "ܡܪܝܡܳܢܶܐ", "note_nl": "negatief"}]},
            {"prompt_lat": "ḥarbe (slecht)", "prompt_serto": "ܚܰܪܒܶܐ", "answer_fields": [{"label_nl": "Tegengestelde", "latin": "ṭawwe", "serto": "ܛܰܘܘܶܐ", "note_nl": "goed"}]},
            {"prompt_lat": "duglo (leugen)", "prompt_serto": "ܕܘܓܠܐ", "answer_fields": [{"label_nl": "Tegengestelde", "latin": "šrolo", "serto": "ܫܪܳܠܐ", "note_nl": "waarheid"}]},
            {"prompt_lat": "triṣo (juist)", "prompt_serto": "ܬܪܝܨܐ", "answer_fields": [{"label_nl": "Tegengestelde", "latin": "fawdo", "serto": "ܦܰܘܕܐ", "note_nl": "fout"}]},
        ],
    },
    "ex_3_5_2_07": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Zinnen in verleden tijd",
        "instruction_nl": "3. Maak zinnen in de verleden tijd (met '-wa') met deze woordparen:",
        "grammar_terms": ["zabno_d_safec"],
        "example": {
            "prompt_lat": "yotaw / motaw (zitten / neerzetten)",
            "prompt_serto": "ܝܳܬܰܘ / ܡܳܬܰܘ",
            "answer_lat": "I emo aṯyowa su osyo cam i barṯayḏa. Yatiwowa bi qelayto du nṭoro w motawwayla i barṯayḏa sida.",
            "answer_serto": "ܐܝ ܐܶܡܐ ܐܰܬ݂ܝܳܘܰܐ ܣܘ ܐܳܣܝܐ ܥܰܡ ܐܝ ܒܰܪܬ݂ܰܝܕ݂ܰܗ. ܝܰܬܝܘܳܘܰܐ ܒܝ ܩܶܠܰܝܬܐ ܕܘ ܢܛܳܪܐ ܘܡܳܬܰܘܘܰܝܠܰܗ ܐܝ ܒܰܪܬ݂ܰܝܕ݂ܰܗ ܣܝܕܰܗ.",
            "explanation_nl": "Gebruik beide verwante woorden in een korte situatie in de verleden tijd met '-wa'.",
        },
        "items": [
            {"prompt_lat": "cojaz / macjaz", "prompt_serto": "ܥܳܔܰܙ / ܡܰܥܔܰܙ", "question_nl": "zich ergeren / irriteren", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U abro cojazwa mi qale w lo macjazwa l aḥunone.", "serto": "ܐܘ ܐܰܒܪܐ ܥܳܔܰܙܘܰܐ ܡܝ ܩܰܠܶܐ ܘܠܐ ܡܰܥܔܰܙܘܰܐ ܠܐܰܚܘܢܳܢܶܐ."}]},
            {"prompt_lat": "ḥawro / ḥwarṯo", "prompt_serto": "ܚܰܘܪܐ / ܚܘܰܪܬ݂ܐ", "question_nl": "vriend / vriendin", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U ḥawro w i ḥwarṯo komaḥkënwa cam ḥḏoḏe bu nawlo.", "serto": "ܐܘ ܚܰܘܪܐ ܘܐܝ ܚܘܰܪܬ݂ܐ ܟܳܡܰܚܟܷܢܘܰܐ ܥܰܡ ܚܕ݂ܳܕ݂ܶܐ ܒܘ ܢܰܘܠܐ."}]},
            {"prompt_lat": "qale / ṣucre", "prompt_serto": "ܩܰܠܶܐ / ܨܘܥܪܶܐ", "question_nl": "ruzie / beledigingen", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "Bu nawlo hawiwa qale w ṣucre bayn an noše.", "serto": "ܒܘ ܢܰܘܠܐ ܗܰܘܝܘܰܐ ܩܰܠܶܐ ܘܨܘܥܪܶܐ ܒܰܝܢ ܐܰܢ ܢܳܫܶܐ."}]},
        ],
    },
    "ex_3_5_2_08": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Ontkennend maken",
        "instruction_nl": "4. Zet deze zinnen om in hun tegengestelde (ontkennend of juist bevestigend):",
        "grammar_terms": ["dalqubloyo", "esoro_di_mrimonuto"],
        "example": {
            "prompt_lat": "a) Aḥ ḥaye du zabnano hawën fšiṭe.",
            "prompt_serto": "ܐ: ܐܰܚ ܚܰـܝܶܐ ܕܘ ܙܰܒܢܰܢܐ ܗܰܘܷܢ ܦܫܝܛܶܐ.",
            "answer_lat": "Aḥ ḥaye du zabnano lawën (lo hawën) fšiṭe.",
            "answer_serto": "ܐܰܚ ܚܰـܝܶܐ ܕܘ ܙܰܒܢܰܢܐ ܠܰܘܷܢ (ܠܐ ܗܰܘܷܢ) ܦܫܝܛܶܐ.",
            "explanation_nl": "Plaats 'lo' voor het werkwoord (of trek het samen, zoals 'lo hawën' -> 'lawën', 'kiban' -> 'layban', 'layt' -> 'kit').",
        },
        "items": [
            {"prompt_lat": "b) Cal u darbo du nawlo kiban moṭina lë ḥḏoḏe.", "prompt_serto": "ܒ: ܥܰܠ ܐܘ ܕܰܪܒܐ ܕܘ ܢܰܘܠܐ ܟܝܒܰܢ ܡܳܛܝܢܰܐ ܠܷܚܕ݂ܳܕ݂ܶܐ.", "answer_fields": [{"label_nl": "Ontkennend", "latin": "Cal u darbo du nawlo layban moṭina lë ḥḏoḏe.", "serto": "ܥܰܠ ܐܘ ܕܰܪܒܐ ܕܘ ܢܰܘܠܐ ܠܰܝܒܰܢ ܡܳܛܝܢܰܐ ܠܷܚܕ݂ܳܕ݂ܶܐ."}]},
            {"prompt_lat": "c) Bu täläfon këppe ḥozën kul ṭebo d koṯe bu nawlo.", "prompt_serto": "ܓ: ܒܘ ܬܱܠܱܦܳܢ ܟܷܦ݁ܦ݁ܶܗ ܚܳܙܷܢ ܟܘܠ ܛܶܒܐ ܕܟܳܐܬ݂ܶܐ ܒܘ ܢܰܘܠܐ.", "answer_fields": [{"label_nl": "Ontkennend", "latin": "Bu täläfon laybe ḥozën kul ṭebo d koṯe bu nawlo.", "serto": "ܒܘ ܬܱܠܱܦܳܢ ܠܰܝܒܶܗ ܚܳܙܷܢ ܟܘܠ ܛܶܒܐ ܕܟܳܐܬ݂ܶܐ ܒܘ ܢܰܘܠܐ."}]},
            {"prompt_lat": "d) An noše kocayši raḥuqe me ḥḏoḏe w disa këtte asiruṯo cam ḥḏoḏe.", "prompt_serto": "ܕ: ܐܰܢ ܢܳܫܶܐ ܟܳܥܰܝܫܝ ܪܰܚܘܩܶܐ ܡܶܐ ܚܕ݂ܳܕ݂ܶܐ ܘܕܝܣܰܐ ܟܷܬܬܶܗ ܐܰܣܝܪܘܬ݂ܐ ܥܰܡ ܚܕ݂ܳܕ݂ܶܐ.", "answer_fields": [{"label_nl": "Ontkennend", "latin": "An noše lo kocayši raḥuqe me ḥḏoḏe w laytte asiruṯo cam ḥḏoḏe.", "serto": "ܐܰܢ ܢܳܫܶܐ ܠܐ ܟܳܥܰܝܫܝ ܪܰܚܘܩܶܐ ܡܶܐ ܚܕ݂ܳܕ݂ܶܐ ܘܠܰܝܬܬܶܗ ܐܰܣܝܪܘܬ݂ܐ ܥܰܡ ܚܕ݂ܳܕ݂ܶܐ."}]},
            {"prompt_lat": "e) Tḥumo lu yulfono bu nawlo layt.", "prompt_serto": "ܗ: ܬܚܘܡܐ ܠܘ ܝܘܠܦܳܢܐ ܒܘ ܢܰܘܠܐ ܠܰܝܬ.", "answer_fields": [{"label_nl": "Bevestigend", "latin": "Tḥumo lu yulfono bu nawlo kit.", "serto": "ܬܚܘܡܐ ܠܘ ܝܘܠܦܳܢܐ ܒܘ ܢܰܘܠܐ ܟܝܬ."}]},
            {"prompt_lat": "f) Aṭ ṭebe d komëfrosi bu nawlo kul naqla triṣe ne.", "prompt_serto": "ܘ: ܐܰܛ ܛܶܒܶܐ ܕܟܳܡܷܦܪܳܣܝ ܒܘ ܢܰܘܠܐ ܟܘܠ ܢܰܩܠܰܐ ܬܪܝܨܶܐ ܢܶܐ.", "answer_fields": [{"label_nl": "Ontkennend", "latin": "Aṭ ṭebe d komëfrosi bu nawlo lo kul naqla triṣe ne (latne triṣe).", "serto": "ܐܰܛ ܛܶܒܶܐ ܕܟܳܡܷܦܪܳܣܝ ܒܘ ܢܰܘܠܐ ܠܰܬܢܶܐ ܬܪܝܨܶܐ."}]},
        ],
    },

    # =========================================================================
    # read_06 (3.6): Terugkeer uit Amerika na de Sayfo
    # =========================================================================
    "ex_3_6_2_02": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Verleden tijd",
        "instruction_nl": "1. Zet deze zinnen om naar de verleden tijd (zabno d šafëc):",
        "grammar_terms": ["zabno_d_safec"],
        "items": [
            {"prompt_lat": "a) koṯe noše l harke w këzzën kofayti l Amerika", "prompt_serto": "ܐ: ܟܳܐܬ݂ܶܐ ܢܳܫܶܐ ܠܗܰܪܟܶܐ ܘܟܷܐܙܙܷܢ ܟܳܦܰܝܬܝ ܠܐܰܡܶܪܝܟܰܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "aṯi noše l harke w azzën fayiti l Amerika", "serto": "ܐܰܬ݂ܝ ܢܳܫܶܐ ܠܗܰܪܟܶܐ ܘܐܰܙܙܷܢ ܦܰܝـܝܬܝ ܠܐܰܡܶܪܝܟܰܐ"}]},
            {"prompt_lat": "b) aḥna ste qay lo këzzano", "prompt_serto": "ܒ: ܐܰܚܢܰܐ ܣܬܶܐ ܩܰܝ ܠܐ ܟܷܐܙܙܰܢܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "aḥna ste qay lo azzan", "serto": "ܐܰܚܢܰܐ ܣܬܶܐ ܩܰܝ ܠܐ ܐܰܙܙܰܢ"}]},
            {"prompt_lat": "c) gëd cawdina šato", "prompt_serto": "ܓ: ܓܷܕ ܥܰܘܕܝܢܰܐ ܫܰܬܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "cawidan šato", "serto": "ܥܰܘܝܕܰܢ ܫܰܬܐ"}]},
            {"prompt_lat": "d) gëd quṭli aḥna ste", "prompt_serto": "ܕ: ܓܷܕ ܩܘܛܠܝ ܐܰܚܢܰܐ ܣܬܶܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "qṭille aḥna ste", "serto": "ܩܛܝܠܠܶܗ ܐܰܚܢܰܐ ܣܬܶܐ"}]},
            {"prompt_lat": "e) I kaččëke lo komarfinala, hani kmo ëšne kosayminala b more", "prompt_serto": "ܗ: ܐܝ ܟܰܫ̰ܫ̰ܷܟܶܐ ܠܐ ܟܳܡܰܪܦܝܢܰܠܰܗ، ܗܰܢܝ ܟܡܳܐ ܐܷܫܢܶܐ ܟܳܣܰܝܡܝܢܰܠܰܗ ܒܡܳܪܶܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "I kaččëke lo marfalan, hani kmo ëšne sëmlanla b more", "serto": "ܐܝ ܟܰܫ̰ܫ̰ܷܟܶܐ ܠܐ ܡܰܪܦܰܠܰܢ، ܗܰܢܝ ܟܡܳܐ ܐܷܫܢܶܐ ܣܷܡܠܰܢܠܰܗ ܒܡܳܪܶܐ"}]},
        ],
    },
    "ex_3_6_2_03": {
        "exercise_kind": "open_question",
        "task_label_nl": "Stam I vs. Stam III",
        "instruction_nl": "2. Wat is het betekenisverschil tussen stam I (grondvorm) en stam III (causatief), zoals bij yotaw en motaw?",
        "grammar_terms": ["kaylo"],
        "items": [
            {
                "prompt_lat": "yotaw (stam I) vs. motaw (stam III)",
                "prompt_serto": "ܝܳܬܰܘ / ܡܳܬܰܘ",
                "answer_nl": "Stam I drukt de basisactie uit (yotaw = zelf gaan zitten). Stam III (met voorvoegsel 'm-') is causatief en drukt uit dat je iemand of iets anders die actie laat doen (motaw = iemand neerzetten of een plaats geven).",
            },
        ],
    },
    "ex_3_6_2_04": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Bezittelijke vormen",
        "instruction_nl": "3. Herschrijf deze zelfstandige naamwoorden met bezittelijk voornaamwoord (diḏ-) in losse vorm:",
        "grammar_terms": [],
        "example": {
            "prompt_lat": "u ḥaṯnayḏan",
            "prompt_serto": "ܐܘ ܚܰܬ݂ܢܰܝܕ݂ܰܢ",
            "answer_lat": "u ḥaṯno diḏan (onze schoonzoon)",
            "answer_serto": "ܐܘ ܚܰܬ݂ܢܐ ܕܝܕ݂ܰܢ",
            "explanation_nl": "Het aangehechte suffix '-ayḏan' kan worden losgekoppeld naar de zelfstandige bezitsvorm 'diḏan'.",
        },
        "items": [
            {"prompt_lat": "i kaččëkayḏe", "prompt_serto": "ܐܝ ܟܰܫ̰ܫ̰ܷܟܰܝܕ݂ܶܗ", "answer_fields": [{"label_nl": "Losse bezitsvorm", "latin": "i kaččëke diḏe", "serto": "ܐܝ ܟܰܫ̰ܫ̰ܷܟܶܐ ܕܝܕ݂ܶܗ", "note_nl": "zijn meisje / dochter"}]},
            {"prompt_lat": "an nošayḏi", "prompt_serto": "ܐܰܢ ܢܳܫܰܝܕ݂ܝ", "answer_fields": [{"label_nl": "Losse bezitsvorm", "latin": "an noše diḏi", "serto": "ܐܰܢ ܢܳܫܶܐ ܕܝܕ݂ܝ", "note_nl": "mijn familieleden / mensen"}]},
            {"prompt_lat": "aḥ ḥawronayḏe", "prompt_serto": "ܐܰܚ ܚܰܘܪܳܢܰܝܕ݂ܶܗ", "answer_fields": [{"label_nl": "Losse bezitsvorm", "latin": "aḥ ḥawrone diḏe", "serto": "ܐܰܚ ܚܰܘܪܳܢܶܐ ܕܝܕ݂ܶܗ", "note_nl": "zijn vrienden"}]},
            {"prompt_lat": "ac caylayḏan", "prompt_serto": "ܐܰܥ ܥܰܝܠܰܝܕ݂ܰܢ", "answer_fields": [{"label_nl": "Losse bezitsvorm", "latin": "ac cayla diḏan", "serto": "ܐܰܥ ܥܰܝܠܰܐ ܕܝܕ݂ܰܢ", "note_nl": "ons gezin"}]},
            {"prompt_lat": "i aṯtayḏux", "prompt_serto": "ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܘܟ݂", "answer_fields": [{"label_nl": "Losse bezitsvorm", "latin": "i aṯto diḏux", "serto": "ܐܝ ܐܰܬ݂ܬܐ ܕܝܕ݂ܘܟ݂", "note_nl": "jouw vrouw"}]},
        ],
    },
    "ex_3_6_2_05": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Toekomst naar verleden",
        "instruction_nl": "4. Zet deze toekomende werkwoordsvormen ('gëd ...') om naar de verleden tijd en bekijk een voorbeeldzin:",
        "grammar_terms": ["zabno_d_safec"],
        "example": {
            "prompt_lat": "a) gëd mamṭinala",
            "prompt_serto": "ܐ: ܓܷܕ ܡܰܡܛܝܢܰܠܰܗ",
            "answer_lat": "mamṭyolan: mamṭyolan lu bayto",
            "answer_serto": "ܡܰܡܛܝܳܠܰܢ: ܡܰܡܛܝܳܠܰܢ ܠܘ ܒܰܝܬܐ",
            "explanation_nl": "Het toekomende-tijdspartikel 'gëd' valt weg en het werkwoord krijgt de voltooide verleden-tijdsvorm met L-suffix.",
        },
        "items": [
            {"prompt_lat": "b) gëd mqafina", "prompt_serto": "ܒ: ܓܷܕ ܡܩܰܦܝܢܰܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "mqafelan", "serto": "ܡܩܰܦܶܠܰܢ", "note_nl": "wij verzamelden"}]},
            {"prompt_lat": "c) gëd mëblinale", "prompt_serto": "ܓ: ܓܷܕ ܡܷܒܠܝܢܰܠܶܗ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "mubëllanle", "serto": "ܡܘܒܷܠܠܰܢܠܶܗ", "note_nl": "wij brachten hem"}]},
            {"prompt_lat": "d) gëd obalxu", "prompt_serto": "ܕ: ܓܷܕ ܐܳܒܰܠܟ݂ܘ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "hulelxu", "serto": "ܗܘܠܶܠܟ݂ܘ", "note_nl": "hij gaf jullie"}]},
            {"prompt_lat": "e) gëd ṭorinanne", "prompt_serto": "ܗ: ܓܷܕ ܛܳܪܝܢܰܢܢܶܗ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "ṭrelanne", "serto": "ܛܪܶܠܰܢܢܶܗ", "note_nl": "wij lieten hen achter"}]},
            {"prompt_lat": "f) gëd mcaynilan", "prompt_serto": "ܘ: ܓܷܕ ܡܥܰܝܢܝܠܰܢ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "mcayanne lan", "serto": "ܡܥܰܝܰܢܢܶܗ ܠܰܢ", "note_nl": "zij hielpen ons"}]},
        ],
    },
    "ex_3_6_2_06": {
        "exercise_kind": "open_question",
        "task_label_nl": "Voegwoord 'd-' herkennen",
        "instruction_nl": "5. Herken de verschillende betekenissen van het partikel 'd-' in het verhaal (zoals 'dat', 'om te', 'die/welke', 'van'):",
        "grammar_terms": ["esoro"],
        "items": [
            {
                "prompt_lat": "Voorbeelden van 'd-' in het verhaal",
                "prompt_serto": "ܐܘ ܐܶܣܳܪܐ /ܕ/ ܒܣܘܟܳܠܶܐ ܡܫܰܚܷܠܦܶܐ",
                "answer_nl": "1) Bezit ('van'): u ḥaṯno d Urhoy. 2) Doel ('om te'): azzën d šoġli. 3) Bijzin ('dat'): šamic d u camo qṭil. 4) Betrekkelijk ('die/dat'): an noše d fayëš. 5) Tijdsbepaling ('toen'): inaqla d maṭi.",
            },
        ],
    },

    # =========================================================================
    # read_07 (3.7): Twee jongens uit Arkaḥ
    # =========================================================================
    "ex_3_7_2_02": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Vrouwelijke vorm",
        "instruction_nl": "1. Zet de volgende ik-zinnen om van de mannelijke vorm naar de vrouwelijke vorm (lišono d aṯto):",
        "grammar_terms": ["attonoyo", "gawronoyo"],
        "example": {
            "prompt_lat": "a) Kul d koḥozeno u abro d cammi komarnole",
            "prompt_serto": "ܐ: ܟܘܠ ܕܟܳܚܳܙܶܢܐ ܐܘ ܐܰܒܪܐ ܕܥܰܡܡܝ ܟܳܐܡܰܪܢܳܠܶܗ",
            "answer_lat": "Kul d koḥëzyono u abro d cammi këmmalle",
            "answer_serto": "ܟܘܠ ܕܟܳܚܷܙܝܳܢܐ ܐܘ ܐܰܒܪܐ ܕܥܰܡܡܝ ܟܷܐܡܰܠܠܶܗ",
            "explanation_nl": "De mannelijke 1e persoon enkelvoud ('-eno' / '-no') verandert bij een vrouwelijke spreker naar '-ono' / '-yono' (bijv. koḥozeno -> koḥëzyono).",
        },
        "items": [
            {
                "prompt_lat": "b) Yatiwo wayno bu ṭelolo di dawmo du baluṭo",
                "prompt_serto": "ܒ: ܝܰܬܝܘܐ ܘܰܝܢܐ ܒܘ ܛܶܠܳܠܐ ܕܝ ܕܰܘܡܐ ܒܘ ܒܰܠܘܛܐ",
                "question_nl": "Ik zat in de schaduw van de eikenboom.",
                "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Yatëwto wayno bu ṭelolo di dawmo du baluṭo", "serto": "ܝܰܬܷܘܬܐ ܘܰܝܢܐ ܒܘ ܛܶܠܳܠܐ ܕܝ ܕܰܘܡܐ ܕܘ ܒܰܠܘܛܐ"}],
            },
            {
                "prompt_lat": "c) Mi zucṯo bdeli d marcalno",
                "prompt_serto": "ܓ: ܡܝ ܙܘܥܬ݂ܐ ܒܕܶܠܝ ܕܡܰܪܥܰܠܢܐ",
                "question_nl": "Van angst begon ik te beven.",
                "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Mi zucṯo bdeli d maraclono", "serto": "ܡܝ ܙܘܥܬ݂ܐ ܒܕܶܠܝ ܕܡܰܪܰܥܠܳܢܐ"}],
            },
            {
                "prompt_lat": "d) Ono laḏëcno mën samno tamo",
                "prompt_serto": "ܕ: ܐܳܢܐ ܠܐܰܕ݂ܷܥܢܐ ܡܷܢ ܣܰܡܢܐ ܬܰܡܐ",
                "question_nl": "Ik wist niet wat ik daar moest doen.",
                "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Ono laḏcono mën saymono tamo", "serto": "ܐܳܢܐ ܠܐܰܕ݂ܥܳܢܐ ܡܷܢ ܣܰܝܡܳܢܐ ܬܰܡܐ"}],
            },
            {
                "prompt_lat": "e) Qayëmno d moḥeno l Šamcën",
                "prompt_serto": "ܗ: ܩܰܝܷܡܢܐ ܕܡܳܚܶܢܐ ܠܫܰܡܥܷܢ",
                "question_nl": "Ik sta op om Šamcën te slaan.",
                "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Qaymono d mëḥyono l Šamcën", "serto": "ܩܰܝܡܳܢܐ ܕܡܷܚܝܳܢܐ ܠܫܰܡܥܷܢ"}],
            },
            {
                "prompt_lat": "f) Abëcno d qoyamno elo lo qadërno",
                "prompt_serto": "ܘ: ܐܰܒܷܥܢܐ ܕܩܳܝܰܡܢܐ ܐܶܠܐ ܠܐ ܩܰܕܷܪܢܐ",
                "question_nl": "Ik wilde opstaan, maar ik kon niet.",
                "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Abicono d qaymono elo lo qadrono", "serto": "ܐܰܒܝܥܳܢܐ ܕܩܰܝܡܳܢܐ ܐܶܠܐ ܠܐ ܩܰܕܪܳܢܐ"}],
            },
        ],
    },
    "ex_3_7_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Grammatica-analyse",
        "instruction_nl": "2. De wortel /mḥy/ (slaan) komt vaak voor in het verhaal. Ontleed elke vorm grammaticaal:",
        "grammar_terms": ["serso", "zabno_d_ucdo", "zabno_d_safec", "farsufo"],
        "example": {
            "prompt_lat": "a) komoḥele",
            "prompt_serto": "ܐ: ܟܳܡܳܚܶܠܶܗ",
            "answer_fields": [
                {"label_nl": "Tijd", "latin": "zabno d ucdo (tegenwoordige tijd)", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                {"label_nl": "Persoon", "latin": "3e pers. m. ev. + objectssuffix 3e pers. m. ev. (-le)", "serto": "ܦܰܪܨܘܦܐ ܬܠܝܬ݂ܳܝܐ ܚܕ݂ܳܢܳܝܐ ܓܰܘܪܳܢܳܝܐ"},
            ],
            "explanation_nl": "Kijk naar het prefix ('ko-'), de stamvorm ('moḥe' of 'mḥe'), de tijdsmaker ('-wa') en het persoonsachtervoegsel.",
        },
        "items": [
            {"prompt_lat": "b) mḥeli iḏi b...", "prompt_serto": "ܒ: ܡܚܶܠܝ ܐܝܕ݂ܝ ܒ", "answer_fields": [{"label_nl": "Analyse", "latin": "verleden tijd (zabno d šafëc), 1e pers. ev. (-li)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ، ܦܰܪܨܘܦܐ ܩܰܡܳܝܐ", "note_nl": "ik sloeg / tikte met mijn hand op"}]},
            {"prompt_lat": "c) mḥewayle ġäläbe", "prompt_serto": "ܓ: ܡܚܶܘܰܝܠܶܗ ܓ݂ܱܠܱܒܶܐ", "answer_fields": [{"label_nl": "Analyse", "latin": "voltooid verleden tijd (zabno d šafëcwa), 3e pers. m. ev. (-wayle)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥܘܰܐ، ܦܰܪܨܘܦܐ ܬܠܝܬ݂ܳܝܐ", "note_nl": "hij had hard geslagen"}]},
            {"prompt_lat": "d) u zlam dë mḥeleli", "prompt_serto": "ܕ: ܐܘ ܙܠܰܐܡ ܕܷܡܚܶܠܶܠܝ", "answer_fields": [{"label_nl": "Analyse", "latin": "verleden tijd (zabno d šafëc), 3e pers. m. ev. (-le) + objectssuffix 1e pers. ev. (-li)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ + ܢܰܩܝܦܐ ܚܳܫܘܫܳܝܐ", "note_nl": "de man die mij sloeg"}]},
            {"prompt_lat": "e) bdele d moḥe", "prompt_serto": "ܗ: ܒܕܶܠܶܗ ܕܡܳܚܶܐ", "answer_fields": [{"label_nl": "Analyse", "latin": "conjunctief / onvoltooid (na 'd-'), 3e pers. m. ev.", "serto": "ܕ + ܡܳܚܶܐ", "note_nl": "hij begon te slaan"}]},
            {"prompt_lat": "f) qayëmno d moḥeno", "prompt_serto": "ܘ: ܩܰܝܷܡܢܐ ܕܡܳܚܶܢܐ", "answer_fields": [{"label_nl": "Analyse", "latin": "conjunctief / onvoltooid (na 'd-'), 1e pers. m. ev. (-no)", "serto": "ܕ + ܡܳܚܶܢܐ", "note_nl": "ik sta op om te slaan"}]},
            {"prompt_lat": "g) moḥewayli", "prompt_serto": "ܙ: ܡܳܚܶܘܰܝܠܝ", "answer_fields": [{"label_nl": "Analyse", "latin": "onvoltooid verleden tijd (met -wa), 3e pers. m. ev. + objectssuffix 1e pers. ev. (-li)", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ + -ܠܝ", "note_nl": "hij sloeg mij steeds"}]},
        ],
    },
    "ex_3_7_2_04": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Ontkenning splitsen",
        "instruction_nl": "3. Splits de samengevoegde ontkenning ('l-') van het werkwoord en geef de wortel (šëršo):",
        "grammar_terms": ["esoro_di_mrimonuto", "serso"],
        "example": {
            "prompt_lat": "lëzze",
            "prompt_serto": "ܠܐܷܙܙܶܗ",
            "answer_fields": [
                {"label_nl": "Gesplitst", "latin": "lo ëzze", "serto": "ܠܐ ܐܷܙܙܶܗ"},
                {"label_nl": "Wortel (šëršo)", "latin": "ʾzy / ʾzl", "serto": "ܐܙܝ / ܐܙܠ"},
            ],
            "explanation_nl": "Wanneer 'lo' (niet) voor een klinker staat, versmelt het tot 'l-' (zoals lo + ëzze -> lëzze).",
        },
        "items": [
            {"prompt_lat": "lëdciwayna", "prompt_serto": "ܠܐܷܕ݂ܥܝܘܰܝܢܰܐ", "answer_fields": [{"label_nl": "Gesplitst", "latin": "lo ëḏciwayna", "serto": "ܠܐ ܐܷܕ݂ܥܝܘܰܝܢܰܐ"}, {"label_nl": "Wortel", "latin": "yḏc", "serto": "ܝܕ݂ܥ"}]},
            {"prompt_lat": "lawina", "prompt_serto": "ܠܰܘܝܢܰܐ", "answer_fields": [{"label_nl": "Gesplitst", "latin": "lo hawina", "serto": "ܠܐ ܗܰܘܝܢܰܐ"}, {"label_nl": "Wortel", "latin": "hwy", "serto": "ܗܘܝ"}]},
            {"prompt_lat": "lëmmitu", "prompt_serto": "ܠܐܷܡܡܝܬܘ", "answer_fields": [{"label_nl": "Gesplitst", "latin": "lo ëmmitu", "serto": "ܠܐ ܐܷܡܡܝܬܘ"}, {"label_nl": "Wortel", "latin": "ʾmr", "serto": "ܐܡܪ"}]},
            {"prompt_lat": "lule", "prompt_serto": "ܠܘܠܶܗ", "answer_fields": [{"label_nl": "Gesplitst", "latin": "lo hule", "serto": "ܠܐ ܗܘܠܶܗ"}, {"label_nl": "Wortel", "latin": "yhb", "serto": "ܝܗܒ"}]},
            {"prompt_lat": "laṯënwa", "prompt_serto": "ܠܰܐܬ݂ܷܢܘܰܐ", "answer_fields": [{"label_nl": "Gesplitst", "latin": "lo aṯënwa", "serto": "ܠܐ ܐܰܬ݂ܷܢܘܰܐ"}, {"label_nl": "Wortel", "latin": "ʾty", "serto": "ܐܬܝ"}]},
        ],
    },
    "ex_3_7_2_05": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Werkwoordstijden",
        "instruction_nl": "4. Zet deze werkwoorden (met '-wa') om naar de verleden tijd (šafëc) en de tegenwoordige tijd (ucdo):",
        "grammar_terms": ["zabno_d_safec", "zabno_d_ucdo"],
        "example": {
            "prompt_lat": "ëḏciwayna",
            "prompt_serto": "ܐܷܕ݂ܥܝܘܰܝܢܰܐ",
            "answer_fields": [
                {"label_nl": "Verleden tijd (šafëc)", "latin": "aḏicina", "serto": "ܐܰܕ݂ܝܥܝܢܰܐ"},
                {"label_nl": "Tegenwoordige tijd (ucdo)", "latin": "këḏcina", "serto": "ܟܷܐܕ݂ܥܝܢܰܐ"},
            ],
            "explanation_nl": "Laat '-wa' weg om terug te keren naar de gewone verleden tijd, en voeg 'ko-' / 'kë-' toe voor de tegenwoordige tijd.",
        },
        "items": [
            {"prompt_lat": "zayciwayna", "prompt_serto": "ܙܰܝܥܝܘܰܝܢܰܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "zayicina", "serto": "ܙܰܝـܝܥܝܢܰܐ"}, {"label_nl": "Tegenwoordige tijd", "latin": "kozaycina", "serto": "ܟܳܙܰܝܥܝܢܰܐ"}]},
            {"prompt_lat": "qoyamwayno", "prompt_serto": "ܩܳܝܰܡܘܰܝܢܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "qayëmno", "serto": "ܩܰܝܷܡܢܐ"}, {"label_nl": "Tegenwoordige tijd", "latin": "koqoyamno", "serto": "ܟܳܩܳܝܰܡܢܐ"}]},
            {"prompt_lat": "maḥatwayno", "prompt_serto": "ܡܰܚܰܬܘܰܝܢܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "maḥatli", "serto": "ܡܰܚܰܬܠܝ"}, {"label_nl": "Tegenwoordige tijd", "latin": "komaḥatno", "serto": "ܟܳܡܰܚܰܬܢܐ"}]},
            {"prompt_lat": "ḥonaqwayne", "prompt_serto": "ܚܳܢܰܩܘܰܝܢܶܗ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "ḥnaqle", "serto": "ܚܢܰܩܠܶܗ"}, {"label_nl": "Tegenwoordige tijd", "latin": "koḥonaqle", "serto": "ܟܳܚܳܢܰܩܠܶܗ"}]},
            {"prompt_lat": "cajëzwayno", "prompt_serto": "ܥܰܔܷܙܘܰܝܢܐ", "answer_fields": [{"label_nl": "Verleden tijd", "latin": "cajëzno", "serto": "ܥܰܔܷܙܢܐ"}, {"label_nl": "Tegenwoordige tijd", "latin": "kocajëzno", "serto": "ܟܳܥܰܔܷܙܢܐ"}]},
        ],
    },
    "ex_3_7_2_06": {
        "exercise_kind": "text_rewrite",
        "task_label_nl": "Tekstherschrijving",
        "instruction_nl": "5. Zet elke zin uit dit fragment om van 'wij' (aḥna) naar 'zij' (hënne):",
        "grammar_terms": ["farsufo", "sagiyonoyo"],
        "items": [
            {
                "prompt_lat": "Aḥna bu zabnawo clayme d arbacsar w ḥamšacsar ëšne wayna w lëḏciwayna d kit qonuno mede ste d komakle ḥa mu mazlo du ṭuro d Badëbbe bay yawmanëk.",
                "prompt_serto": "ܐܰܚܢܰܐ ܒܘ ܙܰܒܢܰܘܐ ܥܠܰܝܡܶܐ ܕܐܰܪܒܰܥܣܰܪ ܘܚܰܡܫܰܥܣܰܪ ܐܷܫܢܶܐ ܘܰܝܢܰܐ ܘܠܐܷܕ݂ܥܝܘܰܝܢܰܐ ܕܟܝܬ ܗܰܘܟ݂ܰܐ ܩܳܢܘܢܐ ܡܶܕܶܐ ܣܬܶܐ ܕܟܳܡܰܟܠܶܐ ܚܰܐ ܡܘ ܡܰܙܠܐ ܕܘ ܛܘܪܐ ܕܒܰܕܷܒܒܶܐ ܒܰܝ ܝܰܘܡܰܢܷܟ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hënne)", "latin": "Hënne bu zabnawo clayme d arbacsar w ḥamšacsar ëšne wayne w lëḏciwayne d kit qonuno mede ste d komakle ḥa mu mazlo du ṭuro d Badëbbe bay yawmanëk.", "serto": "ܗܷܢܢܶܗ ܒܘ ܙܰܒܢܰܘܐ ܥܠܰܝܡܶܐ ܕܐܰܪܒܰܥܣܰܪ ܘܚܰܡܫܰܥܣܰܪ ܐܷܫܢܶܐ ܘܰܝܢܶܗ ܘܠܐܷܕ݂ܥܝܘܰܝܢܶܗ ܕܟܝܬ ܩܳܢܘܢܐ ܡܶܕܶܐ ܣܬܶܐ ܕܟܳܡܰܟܠܶܐ ܚܰܐ ܡܘ ܡܰܙܠܐ ܕܘ ܛܘܪܐ ܕܒܰܕܷܒܒܶܐ ܒܰܝ ܝܰܘܡܰܢܷܟ."}],
            },
            {
                "prompt_lat": "Aḥna yatiwe bu šalwo w komarcina u säwalayḏan, ḥzelan qariwo elan qotikat sxire du muklo mḥalqe tamo.",
                "prompt_serto": "ܐܰܚܢܰܐ ܝܰܬܝܘܶܐ ܒܘ ܫܰܠܘܐ ܘܟܳܡܰܪܥܝܢܰܐ ܐܘ ܣܱܘܰܠܰܝܕ݂ܰܢ، ܚܙܶܠܰܢ ܩܰܪܝܘܐ ܐܶܠܰܢ ܩܳܬܝܟܰܬ ܣܟ݂ܝܪܶܐ ܕܘ ܡܘܟܠܐ ܡܚܰܠܩܶܐ ܬܰܡܐ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hënne)", "latin": "Hënne yatiwe bu šalwo w komarcën u säwalayye, ḥzalle qariwo alayye qotikat sxire du muklo mḥalqe tamo.", "serto": "ܗܷܢܢܶܗ ܝܰܬܝܘܶܐ ܒܘ ܫܰܠܘܐ ܘܟܳܡܰܪܥܷܢ ܐܘ ܣܱܘܰܠܰܝـܝܶܗ، ܚܙܰܠܠܶܗ ܩܰܪܝܘܐ ܐܰܠܰܝـܝܶܗ ܩܳܬܝܟܰܬ ܣܟ݂ܝܪܶܐ ܕܘ ܡܘܟܠܐ ܡܚܰܠܩܶܐ ܬܰܡܐ."}],
            },
            {
                "prompt_lat": "Azzan gabayye w ḥërlan d kalën kulle sxire, w ḥaṯe ne. Cal d azzawayna lu maktab ëḏciwayna d qorina w këṯwina.",
                "prompt_serto": "ܐܰܙܙܰܢܐ ܓܰܒܰܝـܝܶܗ ܘܚܷܪܠܰܢ ܕܟܰܠܷܢ ܟܘܠܠܶܗ ܣܟ݂ܝܪܶܐ ܘܚܰܬ݂ܶܐ ܢܶܐ. ܥܰܠ ܕܐܰܙܙܰܘܰܝܢܰܐ ܠܘ ܡܰܟܬܰܒ ܐܷܕ݂ܥܝܘܰܝܢܰܐ ܕܩܳܪܝܢܰܐ ܘܟܷܬ݂ܘܝܢܰܐ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hënne)", "latin": "Azzën gabayye w ḥërre d kalën kulle sxire, w ḥaṯe ne. Cal d azzawayne lu maktab ëḏciwayne d qorën w këṯwi.", "serto": "ܐܰܙܙܷܢ ܓܰܒܰܝـܝܶܗ ܘܚܷܪܪܶܗ ܕܟܰܠܷܢ ܟܘܠܠܶܗ ܣܟ݂ܝܪܶܐ ܘܚܰܬ݂ܶܐ ܢܶܐ. ܥܰܠ ܕܐܰܙܙܰܘܰܝܢܶܗ ܠܘ ܡܰܟܬܰܒ ܐܷܕ݂ܥܝܘܰܝܢܶܗ ܕܩܳܪܷܢ ܘܟܷܬ݂ܘܝ."}],
            },
            {
                "prompt_lat": "Ḥërlan cal i kṯawto d këtyo aclayye w aḏicina d kiban uxlinanne. Mlelan at turayḏan manne w xilan u mede d fayëš.",
                "prompt_serto": "ܚܷܪܠܰܢ ܥܰܠ ܐܝ ܟܬ݂ܰܘܬܐ ܕܟܷܬܝܐ ܐܰܥܠܰܝـܝܶܗ ܘܐܰܕ݂ܝܥܝܢܰܐ ܕܟܝܒܰܢ ܐܘܟ݂ܠܝܢܰܢܢܶܗ. ܡܠܶܠܰܢ ܐܰܬ ܬܘܪܰܝܕ݂ܰܢ ܡܰܢܢܶܗ ܘܟ݂ܝܠܰܢ ܐܘ ܡܶܕܶܐ ܕܦܰܝܷܫ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hënne)", "latin": "Ḥërre cal i kṯawto d këtyo aclayye w aḏici d kibbe uxlinne. Mlelle at turayye manne w xille u mede d fayëš.", "serto": "ܚܷܪܪܶܗ ܥܰܠ ܐܝ ܟܬ݂ܰܘܬܐ ܕܟܷܬܝܐ ܐܰܥܠܰܝـܝܶܗ ܘܐܰܕ݂ܝܥܝ ܕܟܝܒܒܶܗ ܐܘܟ݂ܠܝܢܢܶܗ. ܡܠܶܠܠܶܗ ܐܰܬ ܬܘܪܰܝـܝܶܗ ܡܰܢܢܶܗ ܘܟ݂ܝܠܠܶܗ ܐܘ ܡܶܕܶܐ ܕܦܰܝܷܫ."}],
            },
        ],
    },

    # =========================================================================
    # read_08 (3.8): Kloosters in Tur Abdin
    # =========================================================================
    "ex_3_8_2_02": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Gebiedende wijs",
        "instruction_nl": "1. Geef de gebiedende wijs (fuqdono) in enkelvoud en meervoud van deze werkwoorden:",
        "grammar_terms": ["fuqdono", "hdonoyo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "koḥayro (zij kijkt)",
            "prompt_serto": "ܟܳܚܰܝܪܐ",
            "answer_fields": [
                {"label_nl": "Enkelvoud", "latin": "ḥur!", "serto": "ܚܘܪ"},
                {"label_nl": "Meervoud", "latin": "ḥuru!", "serto": "ܚܘܪܘ"},
            ],
            "explanation_nl": "De gebiedende wijs meervoud eindigt meestal op '-u' (of '-aw' bij zwakke werkwoorden).",
        },
        "items": [
            {"prompt_lat": "aṯi", "prompt_serto": "ܐܰܬ݂ܝ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "tux / tax", "serto": "ܬܘܟ݂ / ܬܰܟ݂"}, {"label_nl": "Meervoud", "latin": "tuxu", "serto": "ܬܘܟ݂ܘ"}]},
            {"prompt_lat": "ḥzalle", "prompt_serto": "ܚܙܰܠܠܶܗ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "ḥzay", "serto": "ܚܙܰܝ"}, {"label_nl": "Meervoud", "latin": "ḥzaw", "serto": "ܚܙܰܘ"}]},
            {"prompt_lat": "daciri", "prompt_serto": "ܕܰܥܝܪܝ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "dcar", "serto": "ܕܥܰܪ"}, {"label_nl": "Meervoud", "latin": "dcaru", "serto": "ܕܥܰܪܘ"}]},
            {"prompt_lat": "mšabaḥle", "prompt_serto": "ܡܫܰܒܰܚܠܶܗ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "mšabaḥ", "serto": "ܡܫܰܒܰܚ"}, {"label_nl": "Meervoud", "latin": "mšabḥu", "serto": "ܡܫܰܒܚܘ"}]},
            {"prompt_lat": "komakarxënne", "prompt_serto": "ܟܳܡܰܟܰܪܟ݂ܷܢܢܶܗ", "answer_fields": [{"label_nl": "Enkelvoud", "latin": "makrax", "serto": "ܡܰܟܪܰܟ݂"}, {"label_nl": "Meervoud", "latin": "makarxu", "serto": "ܡܰܟܰܪܟ݂ܘ"}]},
            {"prompt_lat": "komitawmarla", "prompt_serto": "ܟܳܡܝܬܰܘܡܰܪܠܰܗ", "answer_fields": [{"label_nl": "Enkelvoud (actief)", "latin": "ëmar", "serto": "ܐܷܡܰܪ"}, {"label_nl": "Meervoud (actief)", "latin": "ëmaru", "serto": "ܐܷܡܰܪܘ"}]},
            {"prompt_lat": "komiḏoco", "prompt_serto": "ܟܳܡܝܕ݂ܳܥܐ", "answer_fields": [{"label_nl": "Enkelvoud (actief)", "latin": "ëḏac", "serto": "ܐܷܕ݂ܰܥ"}, {"label_nl": "Meervoud (actief)", "latin": "ëḏacu", "serto": "ܐܷܕ݂ܰܥܘ"}]},
        ],
    },
    "ex_3_8_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Verwante werkwoorden",
        "instruction_nl": "2. Geef het werkwoord dat dezelfde wortel (šëršo) deelt met elk bijvoeglijk naamwoord:",
        "grammar_terms": ["serso"],
        "example": {
            "prompt_lat": "catiqe (oud)",
            "prompt_serto": "ܥܰܬܝܩܶܐ",
            "answer_lat": "cotaq / catëq (oud worden, wortel ctq)",
            "answer_serto": "ܥܳܬܰܩ / ܥܰܬܷܩ",
            "explanation_nl": "Haal de drie wortelmedeklinkers uit het bijvoeglijk naamwoord om het bijbehorende stam I-werkwoord te vinden.",
        },
        "items": [
            {"prompt_lat": "šafërto (mooi)", "prompt_serto": "ܫܰܦܷܪܬܐ", "answer_fields": [{"label_nl": "Werkwoord + wortel", "latin": "šofar / šafër (špr)", "serto": "ܫܳܦܰܪ / ܫܰܦܷܪ", "note_nl": "mooi zijn / behagen"}]},
            {"prompt_lat": "raḥuqto (ver)", "prompt_serto": "ܪܰܚܘܩܬܐ", "answer_fields": [{"label_nl": "Werkwoord + wortel", "latin": "roḥaq / raḥëq (rḥq)", "serto": "ܪܳܚܰܩ / ܪܰܚܷܩ", "note_nl": "zich verwijderen"}]},
            {"prompt_lat": "frëšṯo (bijzonder)", "prompt_serto": "ܦܪܷܫܬ݂ܐ", "answer_fields": [{"label_nl": "Werkwoord + wortel", "latin": "foraš / frëšle (prš)", "serto": "ܦܳܪܰܫ / ܦܪܷܫܠܶܗ", "note_nl": "onderscheiden / scheiden"}]},
            {"prompt_lat": "xliṯo (leeg)", "prompt_serto": "ܟ݂ܠܝܬ݂ܐ", "answer_fields": [{"label_nl": "Werkwoord + wortel", "latin": "xole / xali (xly)", "serto": "ܟ݂ܳܠܶܐ / ܟ݂ܰܠܝ", "note_nl": "leeg worden"}]},
            {"prompt_lat": "sxërto (gesloten)", "prompt_serto": "ܣܟ݂ܷܪܬܐ", "answer_fields": [{"label_nl": "Werkwoord + wortel", "latin": "soxar / sxërle (sxr)", "serto": "ܣܳܟ݂ܰܪ / ܣܟ݂ܷܪܠܶܗ", "note_nl": "sluiten"}]},
        ],
    },
    "ex_3_8_2_04": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Werkwoord-analyse",
        "instruction_nl": "3. Ontleed deze werkwoorden uit het verhaal (wortel, stamvorm, tijd, persoon en suffix):",
        "grammar_terms": ["serso", "kaylo", "zabno_d_ucdo", "farsufo"],
        "merge_following_ids": ["ex_3_8_2_05", "ex_3_8_2_06", "ex_3_8_2_07"],
        "example": {
            "prompt_lat": "a) komakarxënne",
            "prompt_serto": "ܐ: ܟܳܡܰܟܰܪܟ݂ܷܢܢܶܗ",
            "answer_fields": [
                {"label_nl": "Wortel (šëršo)", "latin": "krx", "serto": "ܟܪܟ݂"},
                {"label_nl": "Stamvorm (kaylo)", "latin": "III", "serto": "III"},
                {"label_nl": "Tijd", "latin": "zabno d ucdo (tegenwoordige tijd)", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                {"label_nl": "Persoon + suffix", "latin": "hënne + objectssuffix -ne (hen)", "serto": "ܗܷܢܢܶܗ + -ܢܶܗ"},
            ],
            "explanation_nl": "Voorbeeldzin: Hënne komakarxi as socure bi dayro (Zij leiden de bezoekers rond in het klooster).",
        },
        "items": [
            {
                "prompt_lat": "b) kobënne",
                "prompt_serto": "ܒ: ܟܳܐܒܷܢܢܶܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "yhb", "serto": "ܝܗܒ"},
                    {"label_nl": "Stamvorm", "latin": "I", "serto": "I"},
                    {"label_nl": "Tijd", "latin": "zabno d ucdo (tegenwoordige tijd)", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                    {"label_nl": "Persoon + suffix", "latin": "hënne + -ne (zij geven hen)", "serto": "ܗܷܢܢܶܗ + -ܢܶܗ"},
                ],
            },
            {
                "prompt_lat": "c) komitawmarla",
                "prompt_serto": "ܓ: ܟܳܡܝܬܰܘܡܰܪܠܰܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "ʾmr", "serto": "ܐܡܪ"},
                    {"label_nl": "Stamvorm", "latin": "I passief (Im)", "serto": "I ܚܳܫܘܫܳܝܐ"},
                    {"label_nl": "Tijd", "latin": "zabno d ucdo (tegenwoordige tijd)", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                    {"label_nl": "Persoon + suffix", "latin": "onpersoonlijk + -la (zij wordt genoemd)", "serto": "-ܠܰܗ"},
                ],
            },
            {
                "prompt_lat": "d) macamralle",
                "prompt_serto": "ܕ: ܡܰܥܰܡܪܰܠܠܶܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "cmr", "serto": "ܥܡܪ"},
                    {"label_nl": "Stamvorm", "latin": "III", "serto": "III"},
                    {"label_nl": "Tijd", "latin": "zabno d šafëc (verleden tijd)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"},
                    {"label_nl": "Persoon + suffix", "latin": "hënne (zij hebben haar opgebouwd)", "serto": "ܗܷܢܢܶܗ"},
                ],
            },
        ],
    },
    "ex_3_8_2_08": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Zinnen in toekomst",
        "instruction_nl": "4. Maak zinnen in de toekomende tijd ('gëd ...') met deze woordparen over de kloosters:",
        "grammar_terms": [],
        "example": {
            "prompt_lat": "faṭëryarxuṯo / faṭëryarxo (patriarchaat / patriarch)",
            "prompt_serto": "ܦܰܛܷܪܝܰܪܟ݂ܘܬ݂ܐ / ܦܰܛܷܪܝܰܪܟ݂ܐ",
            "answer_lat": "Ramḥël gëd nofaq u faṭëryarxo mi faṭëryarxuṯo w gëd soyam socuruṯo li dayro d Mor Gabriel.",
            "answer_serto": "ܪܰܡܚܷܠ ܓܷܕ ܢܳܦܰܩ ܐܘ ܦܰܛܷܪܝܰܪܟ݂ܐ ܡܝ ܦܰܛܷܪܝܰܪܟ݂ܘܬ݂ܐ ܘܓܷܕ ܣܳܝܰܡ ܣܳܥܘܪܘܬ݂ܐ ܠܝ ܕܰܝܪܐ ܕܡܳܪܝ ܓܰܒܪܝܶܐܝܠ.",
            "explanation_nl": "Gebruik 'gëd' + onvoltooide vorm om de toekomende tijd uit te drukken.",
        },
        "items": [
            {"prompt_lat": "iḏacṯo / iḏico (kennis / bekend)", "prompt_serto": "ܐܝܕ݂ܰܥܬ݂ܐ / ܐܝܕ݂ܝܥܐ", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "I dayro gëd howyo iḏëcto bi iḏacṯayḏa.", "serto": "ܐܝ ܕܰܝܪܐ ܓܷܕ ܗܳܘܝܐ ܐܝܕ݂ܷܥܬܐ ܒܝ ܐܝܕ݂ܰܥܬ݂ܰܝܕ݂ܰܗ."}]},
            {"prompt_lat": "mcadronuṯo / mcadrono (hulp / helper)", "prompt_serto": "ܡܥܰܕܪܳܢܘܬ݂ܐ / ܡܥܰܕܪܳܢܐ", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U mcadrono gëd obe mcadronuṯo li dayro.", "serto": "ܐܘ ܡܥܰܕܪܳܢܐ ܓܷܕ ܐܳܒܶܐ ܡܥܰܕܪܳܢܘܬ݂ܐ ܠܝ ܕܰܝܪܐ."}]},
            {"prompt_lat": "rišonuṯo / rišono (leiding / leider)", "prompt_serto": "ܪܝܫܳܢܘܬ݂ܐ / ܪܝܫܳܢܐ", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U rišono gëd mšare i rišonuṯo bi šato d oṯyo.", "serto": "ܐܘ ܪܝܫܳܢܐ ܓܷܕ ܡܫܰܪܶܐ ܐܝ ܪܝܫܳܢܘܬ݂ܐ ܒܝ ܫܰܬܐ ܕܐܳܬ݂ܝܐ."}]},
            {"prompt_lat": "ḥasyuṯo / ḥasyo (bisdom / bisschop)", "prompt_serto": "ܚܰܣܝܘܬ݂ܐ / ܚܰܣܝܐ", "answer_fields": [{"label_nl": "Voorbeeldzin", "latin": "U ḥasyo gëd oṯe mi ḥasyuṯo lu qurobo.", "serto": "ܐܘ ܚܰܣܝܐ ܓܷܕ ܐܳܬ݂ܶܐ ܡܝ ܚܰܣܝܘܬ݂ܐ ܠܘ ܩܘܪܳܒܐ."}]},
        ],
    },
    "ex_3_8_2_09": {
        "exercise_kind": "text_rewrite",
        "task_label_nl": "Fouten opsporen",
        "instruction_nl": "5. Zoek de inhoudelijke fouten in dit fragment over klooster Mor Yacqub Ḥbišoyo en vergelijk met het verhaal:",
        "grammar_terms": [],
        "items": [
            {
                "prompt_lat": "I dayro d Mor Yacqub rbicoyo camër bi ḥarayto du doro dan arbco. Kale mqabël di qriṯo d Ṣalaḥ w b xamšo daqiqat qariwo l Mëḏyaḏ.",
                "prompt_serto": "ܐܝ ܕܰܝܪܐ ܕܡܳܪܝ ܝܰܥܩܘܒ ܪܒܝܥܳܝܐ ܥܰܡܷܪ ܒܝ ܚܰܪܰܝܬܐ ܕܘ ܕܳܪܐ ܕܰܢ ܐܰܪܒܥܐ. ܟܰܠܶܗ ܡܩܰܒܷܠ ܕܝ ܩܪܝܬ݂ܐ ܕܨܰܠܰܚ ܘܒܟ݂ܰܡܫܐ ܕܰܩܝܩܰܐܬ ܩܰܪܝܘܐ ܠܡܷܕ݂ܝܰܕ݂.",
                "answer_nl": "Let op de fouten in naam en feiten vergeleken met het verhaal: het gaat om 'Mor Yacqub Ḥbišoyo' (niet rbicoyo), het klooster is vrouwelijk ('camëro' / 'kalo', niet 'camër' / 'kale'), en controleer de afstand en ligging ten opzichte van Ṣalaḥ en Midyat in de alinea over Mor Yacqub Ḥbišoyo.",
            },
        ],
    },

    # =========================================================================
    # read_09 (3.9): Wie is Naum Faik?
    # =========================================================================
    "ex_3_9_2_02": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Passieve vormen",
        "instruction_nl": "1. Zet deze actieve werkwoorden om naar de passieve vorm (mele ḥošušoye) in de gevraagde tijden:",
        "grammar_terms": ["hosusoyo", "zabno_d_ucdo", "zabno_d_safec"],
        "example": {
            "prompt_lat": "a) kokoṯaw (hij schrijft)",
            "prompt_serto": "ܐ: ܟܳܟܳܬ݂ܰܘ",
            "answer_fields": [
                {"label_nl": "Tegenwoordige tijd passief", "latin": "komëkṯaw", "serto": "ܟܳܡܷܟܬ݂ܰܘ"},
                {"label_nl": "Verleden tijd passief", "latin": "kṯiw", "serto": "ܟܬ݂ܝܘ"},
            ],
            "explanation_nl": "In stam I krijgt het passief in de tegenwoordige tijd het voorvoegsel 'më-' en in de verleden tijd de i-klinker (kṯiw = werd geschreven).",
        },
        "items": [
            {"prompt_lat": "b) fotaḥ (openen)", "prompt_serto": "ܒ: ܦܳܬܰܚ", "answer_fields": [{"label_nl": "Onvoltooid passief", "latin": "mëftaḥ", "serto": "ܡܷܦܬܰܚ"}, {"label_nl": "Verleden tijd passief", "latin": "ftiḥ", "serto": "ܦܬܝܚ"}]},
            {"prompt_lat": "c) fërsiwa (verspreiden)", "prompt_serto": "ܓ: ܦܷܪܣܝܘܰܐ", "answer_fields": [{"label_nl": "Verleden tijd passief", "latin": "frisiwa", "serto": "ܦܪܝܣܝܘܰܐ"}, {"label_nl": "Toekomst verleden passief", "latin": "gëd mëfrosiwa", "serto": "ܓܷܕ ܡܷܦܪܳܣܝܘܰܐ"}]},
            {"prompt_lat": "d) mfatašše (onderzoeken)", "prompt_serto": "ܕ: ܡܦܰܬܰܫܫܶܗ", "answer_fields": [{"label_nl": "Tegenwoordige tijd passief", "latin": "komëftaš", "serto": "ܟܳܡܷܦܬܰܫ"}, {"label_nl": "Verleden tijd passief", "latin": "mfaṭaš / mifataš", "serto": "ܡܝܦܰܬܰܫ"}]},
            {"prompt_lat": "e) kombaḥan (analyseren)", "prompt_serto": "ܗ: ܟܳܡܒܰܚܰܢ", "answer_fields": [{"label_nl": "Verleden tijd passief (-wa)", "latin": "mibaḥanwa", "serto": "ܡܝܒܰܚܰܢܘܰܐ"}, {"label_nl": "Toekomende tijd passief", "latin": "gëd mibaḥan", "serto": "ܓܷܕ ܡܝܒܰܚܰܢ"}]},
            {"prompt_lat": "f) mšadarwalxu (sturen)", "prompt_serto": "ܘ: ܡܫܰܕܰܪܘܰܠܟ݂ܘ", "answer_fields": [{"label_nl": "Tegenwoordige tijd passief", "latin": "komištadar", "serto": "ܟܳܡܝܫܬܰܕܰܪ"}, {"label_nl": "Verleden tijd passief", "latin": "mištadar", "serto": "ܡܝܫܬܰܕܰܪ"}]},
        ],
    },
    "ex_3_9_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Landen en talen",
        "instruction_nl": "2. Geef bij elk land de naam van de taal en de inwoners (mannelijk, vrouwelijk en meervoud):",
        "grammar_terms": ["hdonoyo", "sagiyonoyo"],
        "example": {
            "prompt_lat": "a) Iṭalya",
            "prompt_serto": "ܐ: ܐܝܛܰܠܝܰܐ",
            "answer_fields": [
                {"label_nl": "Taal (lišono)", "latin": "Iṭaloyo", "serto": "ܐܝܛܰܠܳܝܐ"},
                {"label_nl": "Inwoners (noše)", "latin": "Iṭaloyo, Iṭalayto, Iṭaloye", "serto": "ܐܝܛܰܠܳܝܐ، ܐܝܛܰܠܰܝܬܐ، ܐܝܛܰܠܳܝܶܐ"},
            ],
            "explanation_nl": "Afleidingen voor talen en nationaliteiten gebruiken het achtervoegsel '-oyo' (m.), '-ayto' (vr.) en '-oye' (mv.).",
        },
        "items": [
            {"prompt_lat": "b) Fransa", "prompt_serto": "ܒ: ܦܪܰܢܣܰܐ", "answer_fields": [{"label_nl": "Taal", "latin": "Fransoyo", "serto": "ܦܪܰܢܣܳܝܐ"}, {"label_nl": "Inwoners", "latin": "Fransoyo, Fransayto, Fransoye", "serto": "ܦܪܰܢܣܳܝܐ، ܦܪܰܢܣܰܝܬܐ، ܦܪܰܢܣܳܝܶܐ"}]},
            {"prompt_lat": "c) u Swed", "prompt_serto": "ܓ: ܐܘ ܣܘܶܕ", "answer_fields": [{"label_nl": "Taal", "latin": "Swedoyo", "serto": "ܣܘܶܕܳܝܐ"}, {"label_nl": "Inwoners", "latin": "Swedoyo, Swedayto, Swedoye", "serto": "ܣܘܶܕܳܝܐ، ܣܘܶܕܰܝܬܐ، ܣܘܶܕܳܝܶܐ"}]},
            {"prompt_lat": "d) Almanya", "prompt_serto": "ܕ: ܐܰܠܡܰܢܝܰܐ", "answer_fields": [{"label_nl": "Taal", "latin": "Almanoyo", "serto": "ܐܰܠܡܰܢܳܝܐ"}, {"label_nl": "Inwoners", "latin": "Almanoyo, Almanayto, Almanoye", "serto": "ܐܰܠܡܰܢܳܝܐ، ܐܰܠܡܰܢܰܝܬܐ، ܐܰܠܡܰܢܳܝܶܐ"}]},
            {"prompt_lat": "e) Holanda", "prompt_serto": "ܗ: ܗܳܠܰܢܕܰܐ", "answer_fields": [{"label_nl": "Taal", "latin": "Holandoyo", "serto": "ܗܳܠܰܢܕܳܝܐ"}, {"label_nl": "Inwoners", "latin": "Holandoyo, Holandayto, Holandoye", "serto": "ܗܳܠܰܢܕܳܝܐ، ܗܳܠܰܢܕܰܝܬܐ، ܗܳܠܰܢܕܳܝܶܐ"}]},
            {"prompt_lat": "f) Amerika", "prompt_serto": "ܘ: ܐܰܡܶܪܝܟܰܐ", "answer_fields": [{"label_nl": "Taal", "latin": "Ënglizoyo", "serto": "ܐܷܢܓܠܝܙܳܝܐ"}, {"label_nl": "Inwoners", "latin": "Amerikoyo, Amerikayto, Amerikoye", "serto": "ܐܰܡܶܪܝܟܳܝܐ، ܐܰܡܶܪܝܟܰܝܬܐ، ܐܰܡܶܪܝܟܳܝܶܐ"}]},
            {"prompt_lat": "g) Briṭanya i rabṯo", "prompt_serto": "ܙ: ܒܪܝܛܰܢܝܰܐ ܐܝ ܪܰܒܬ݂ܐ", "answer_fields": [{"label_nl": "Taal", "latin": "Ënglizoyo", "serto": "ܐܷܢܓܠܝܙܳܝܐ"}, {"label_nl": "Inwoners", "latin": "Briṭanoyo, Briṭanayto, Briṭanoye", "serto": "ܒܪܝܛܰܢܳܝܐ، ܒܪܝܛܰܢܰܝܬܐ، ܒܪܝܛܰܢܳܝܶܐ"}]},
        ],
    },
    "ex_3_9_2_04": {
        "exercise_kind": "text_rewrite",
        "task_label_nl": "Verleden naar toekomst",
        "instruction_nl": "3. Zet elk fragment om van de verleden tijd (1908) naar de toekomende tijd (2050, met 'gëd'):",
        "grammar_terms": ["zabno_d_safec"],
        "items": [
            {
                "prompt_lat": "Ban alfo w tšacmo w tmone (1908) i šulṭonuṯo dac Cuṯmanoye mawfaqla qonuno d sëmle ḥiruṯo.",
                "prompt_serto": "ܒܰܢ ܐܰܠܦܐ ܘܬܫܰܥܡܐ ܘܬܡܳܢܶܐ (1908) ܐܝ ܫܘܠܛܳܢܘܬ݂ܐ ܕܰܥ ܥܘܬ݂ܡܰܢܳܝܶܐ ܡܰܘܦܰܩܠܰܗ ܩܳܢܘܢܐ ܕܣܷܡܠܶܗ ܚܝܪܘܬ݂ܐ.",
                "answer_fields": [{"label_nl": "Toekomende tijd", "latin": "Bi šato dat tre alfo w ḥamši (2050) i šulṭonuṯo Turkayto gëd mawfqo qonuno d gëd soyam ḥiruṯo.", "serto": "ܒܝ ܫܰܬܐ ܕܰܬ ܬܪܶܐ ܐܰܠܦܐ ܘܚܰܡܫܝ (2050) ܐܝ ܫܘܠܛܳܢܘܬ݂ܐ ܬܘܪܟܰܝܬܐ ܓܷܕ ܡܰܘܦܩܐ ܩܳܢܘܢܐ ܕܓܷܕ ܣܳܝܰܡ ܚܝܪܘܬ݂ܐ."}],
            },
            {
                "prompt_lat": "Nacum Fayëq zëdtër qawi bu rënyo d këtwayle w maḥwele aġuno lašan az zëdqe du camo.",
                "prompt_serto": "ܢܰܥܘܡ ܦܰܝܷܩ ܙܷܕܬܷܪ ܩܰܘܝ ܒܘ ܪܷܢܝܐ ܕܟܷܬܘܰܝܠܶܗ ܘܡܰܚܘܶܠܶܗ ܐܰܓ݂ܘܢܐ ܠܰܫܰܢ ܐܰܙ ܙܷܕܩܶܐ ܕܘ ܥܰܡܐ.",
                "answer_fields": [{"label_nl": "Toekomende tijd", "latin": "Nacum Fayëq zëdtër gëd qowe bu rënyo d këtle w gëd maḥwe aġuno lašan az zëdqe du camo.", "serto": "ܢܰܥܘܡ ܦܰܝܷܩ ܙܷܕܬܷܪ ܓܷܕ ܩܳܘܶܐ ܒܘ ܪܷܢܝܐ ܕܟܷܬܠܶܗ ܘܓܷܕ ܡܰܚܘܶܐ ܐܰܓ݂ܘܢܐ ܠܰܫܰܢ ܐܰܙ ܙܷܕܩܶܐ ܕܘ ܥܰܡܐ."}],
            },
            {
                "prompt_lat": "Bëṯër b šato mšarele b Omiḏ bu ṭboco di mġalṯo d Kawkbo d Madënḥo.",
                "prompt_serto": "ܒܷܬ݂ܷܪ ܒܫܰܬܐ ܡܫܰܪܶܠܶܗ ܒܐܳܡܝܕ݂ ܒܘ ܛܒܳܥܐ ܕܝ ܡܓ݂ܰܠܬ݂ܐ ܕܟܰܘܟܒܐ ܕܡܰܕܷܢܚܐ.",
                "answer_fields": [{"label_nl": "Toekomende tijd", "latin": "Bëṯër b šato gëd mšare b Omiḏ bu ṭboco di mġalṯo d Kawkbo d Madënḥo.", "serto": "ܒܷܬ݂ܷܪ ܒܫܰܬܐ ܓܷܕ ܡܫܰܪܶܐ ܒܐܳܡܝܕ݂ ܒܘ ܛܒܳܥܐ ܕܝ ܡܓ݂ܰܠܬ݂ܐ ܕܟܰܘܟܒܐ ܕܡܰܕܷܢܚܐ."}],
            },
            {
                "prompt_lat": "Mdawamle hawxa b Omiḏ hul li šato d 1912.",
                "prompt_serto": "ܡܕܰܘܰܡܠܶܗ ܗܰܘܟ݂ܰܐ ܒܐܳܡܝܕ݂ ܗܘܠ ܠܝ ܫܰܬܐ ܕ 1912.",
                "answer_fields": [{"label_nl": "Toekomende tijd", "latin": "Gëd mdawam hawxa b Omiḏ hul li šato dat tre alfo w ëšti (2060).", "serto": "ܓܷܕ ܡܕܰܘܰܡ ܗܰܘܟ݂ܰܐ ܒܐܳܡܝܕ݂ ܗܘܠ ܠܝ ܫܰܬܐ ܕܰܬ ܬܪܶܐ ܐܰܠܦܐ ܘܐܷܫܬܝ (2060)."}],
            },
        ],
    },
    "ex_3_9_2_05": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Vrouwelijke vorm",
        "instruction_nl": "4. Zet deze zinnen om van 'hij' (hiye) naar 'zij' (hiya):",
        "grammar_terms": ["attonoyo", "gawronoyo"],
        "example": {
            "prompt_lat": "a) Hiye b Urëšlem yotawwa bi dayro d Mor Marqus",
            "prompt_serto": "ܐ: ܗܝـܝܶܐ ܒܐܘܪܷܫܠܶܡ ܝܳܬܰܘܘܰܐ ܒܝ ܕܰܝܪܐ ܕܡܳܪܝ ܡܰܪܩܘܣ",
            "answer_lat": "Hiya b Urëšlem yëtwowa bi dayro d Mor Marqus",
            "answer_serto": "ܗܝـܝܰܐ ܒܐܘܪܷܫܠܶܡ ܝܷܬܘܳܘܰܐ ܒܝ ܕܰܝܪܐ ܕܡܳܪܝ ܡܰܪܩܘܣ",
            "explanation_nl": "'Hiye' wordt 'hiya' en mannelijke werkwoordsvormen krijgen de vrouwelijke uitgang ('-o' / '-owa' / '-la').",
        },
        "items": [
            {"prompt_lat": "b) Hiye jbir heš hiye nacimo d šoġël", "prompt_serto": "ܒ: ܗܝـܝܶܐ ܔܒܝܪ ܗܶܫ ܗܝـܝܶܐ ܢܰܥܝܡܐ ܕܫܳܓ݂ܷܠ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Hiya jbiro heš hiya nacëmto d šëġlo", "serto": "ܗܝـܝܰܐ ܔܒܝܪܐ ܗܶܫ ܗܝـܝܰܐ ܢܰܥܷܡܬܐ ܕܫܷܓ݂ܠܐ"}]},
            {"prompt_lat": "c) Bëṯër me d fayëš arbco yarḥe b Ḥašḥaš dacër l Omiḏ", "prompt_serto": "ܓ: ܒܷܬ݂ܷܪ ܡܶܐ ܕܦܰܝܷܫ ܐܰܪܒܥܐ ܝܰܪܚܶܐ ܒܚܰܫܚܰܫ ܕܰܥܷܪ ܠܐܳܡܝܕ݂", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Bëṯër me d fayišo arbco yarḥe b Ḥašḥaš daciro l Omiḏ", "serto": "ܒܷܬ݂ܷܪ ܡܶܐ ܕܦܰܝـܝܫܐ ܐܰܪܒܥܐ ܝܰܪܚܶܐ ܒܚܰܫܚܰܫ ܕܰܥܝܪܐ ܠܐܳܡܝܕ݂"}]},
            {"prompt_lat": "d) B ḥa may yawme azze l Urhoy gab u abro du cammayḏe", "prompt_serto": "ܕ: ܒܚܰܐ ܡܰܝ ܝܰܘܡܶܐ ܐܰܙܙܶܗ ܠܐܘܪܗܳܝ ܓܰܒ ܐܘ ܐܰܒܪܐ ܕܘ ܥܰܡܡܰܝܕ݂ܶܗ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "B ḥa may yawme azza l Urhoy gab u abro du cammayḏa", "serto": "ܒܚܰܐ ܡܰܝ ܝܰܘܡܶܐ ܐܰܙܙܰܗ ܠܐܘܪܗܳܝ ܓܰܒ ܐܘ ܐܰܒܪܐ ܕܘ ܥܰܡܡܰܝܕ݂ܰܗ"}]},
            {"prompt_lat": "e) Hiye hawi malfono b Urhoy", "prompt_serto": "ܗ: ܗܝـܝܶܐ ܗܰܘܝ ܡܰܠܦܳܢܐ ܒܐܘܪܗܳܝ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Hiya hawyo malfoniṯo b Urhoy", "serto": "ܗܝـܝܰܐ ܗܰܘܝܐ ܡܰܠܦܳܢܝܬ݂ܐ ܒܐܘܪܗܳܝ"}]},
            {"prompt_lat": "f) Tamo ste ḥoyarwa bak kṯowe d këtwa w soyamwa cuqobo appe", "prompt_serto": "ܘ: ܬܰܡܐ ܣܬܶܐ ܚܳܝܰܪܘܰܐ ܒܰܟ ܟܬ݂ܳܘܶܐ ܕܟܷܬܘܰܐ ܘܣܳܝܰܡܘܰܐ ܥܘܩܳܒܐ ܐܰܦ݁ܦ݁ܶܗ", "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "Tamo ste ḥayrowa bak kṯowe d këtwa w saymowa cuqobo appe", "serto": "ܬܰܡܐ ܣܬܶܐ ܚܰܝܪܳܘܰܐ ܒܰܟ ܟܬ݂ܳܘܶܐ ܕܟܷܬܘܰܐ ܘܣܰܝܡܳܘܰܐ ܥܘܩܳܒܐ ܐܰܦ݁ܦ݁ܶܗ"}]},
        ],
    },
    "ex_3_9_2_06": {
        "exercise_kind": "sentence_transform",
        "task_label_nl": "Vrouwelijke vorm",
        "instruction_nl": "5. Zet de uitdrukking 'hawiwa mšamho' (hij was beroemd geworden) om naar de vrouwelijke vorm:",
        "grammar_terms": ["attonoyo"],
        "items": [
            {
                "prompt_lat": "hawiwa mšamho",
                "prompt_serto": "ܗܰܘܝܘܰܐ ܡܫܰܡܗܐ",
                "answer_fields": [{"label_nl": "Vrouwelijk", "latin": "hawyowa mšamëhto", "serto": "ܗܰܘܝܳܘܰܐ ܡܫܰܡܷܗܬܐ"}],
            },
        ],
    },

    # =========================================================================
    # read_10 (3.10): Werk bij de rechtbank
    # =========================================================================
    "ex_3_10_2_02": {
        "exercise_kind": "open_question",
        "task_label_nl": "Voegwoorden vinden",
        "instruction_nl": "1. Zoek alle voegwoorden en voorzetsels (esore) in dit fragment uit het verhaal:",
        "grammar_terms": ["esoro"],
        "items": [
            {
                "prompt_lat": "U šuġlayḏi cal i ṣbuṯo dag galwoye yo. Bëṯër mi itawto, kokëṯwono u rënyo du dayono b warqo. Latyo šrolo u mede d komaḥkën cal u aṯro aw cal ruḥayye. Bëṯër me dë mkameli u yulfonayḏi bu beṯṣawbo cal aq qonune, lo šaġilono ḥammëš ëšne.",
                "prompt_serto": "ܐܘ ܫܘܓ݂ܠܰܝܕ݂ܝ ܥܰܠ ܐܝ ܨܒܘܬ݂ܐ ܕܰܓ ܓܰܠܘܳܝܶܐ ܝܐ. ܒܷܬ݂ܷܪ ܡܝ ܐܝܬܰܘܬܐ، ܟܳܟܷܬ݂ܘܳܢܐ ܐܘ ܪܷܢܝܐ ܕܘ ܕܰܝܳܢܐ ܒܘܰܪܩܐ. ܠܰܬܝܐ ܫܪܳܠܐ ܐܘ ܡܶܕܶܐ ܕܟܳܡܰܚܟܷܢ ܥܰܠ ܐܘ ܐܰܬ݂ܪܐ ܐܰܘ ܥܰܠ ܪܘܚܰـܝـܝܶܗ.",
                "answer_nl": "Belangrijkste voegwoorden en voorzetsels in dit fragment: cal (over), bëṯër me / mi (na), b / bu (in / op), d / dë (dat / van), aw (of), l (naar), w (en), aydarbo (hoe).",
            },
        ],
    },
    "ex_3_10_2_03": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Passief naar actief",
        "instruction_nl": "2. Zet deze passieve werkwoorden (ḥošušoye) om naar de actieve vorm (cobuḏe):",
        "grammar_terms": ["hosusoyo", "cobudo"],
        "example": {
            "prompt_lat": "a) komitadcar (wordt teruggegeven)",
            "prompt_serto": "ܐ: ܟܳܡܝܬܰܕܥܰܪ",
            "answer_lat": "komadcar (hij geeft terug / beantwoordt)",
            "answer_serto": "ܟܳܡܰܕܥܰܪ",
            "explanation_nl": "Verwijder het passieve infix '-it-' / '-ë-' (komitadcar -> komadcar).",
        },
        "items": [
            {"prompt_lat": "b) midawmrowayno", "prompt_serto": "ܒ: ܡܝܕܰܘܡܪܳܘܰܝܢܐ", "answer_fields": [{"label_nl": "Actieve vorm", "latin": "mdamrowayno (ik verwonderde)", "serto": "ܡܕܰܡܪܳܘܰܝܢܐ"}]},
            {"prompt_lat": "c) komisam", "prompt_serto": "ܓ: ܟܳܡܝܣܰܡ", "answer_fields": [{"label_nl": "Actieve vorm", "latin": "kosoyam (hij maakt / doet)", "serto": "ܟܳܣܳܝܰܡ"}]},
            {"prompt_lat": "d) mitaqëbli", "prompt_serto": "ܕ: ܡܝܬܰܩܷܒܠܝ", "answer_fields": [{"label_nl": "Actieve vorm", "latin": "maqëbli (zij ontvangen / accepteren)", "serto": "ܡܰܩܷܒܠܝ"}]},
            {"prompt_lat": "e) komëḥšaw", "prompt_serto": "ܗ: ܟܳܡܷܚܫܰܘ", "answer_fields": [{"label_nl": "Actieve vorm", "latin": "koḥošaw (hij denkt / rekent)", "serto": "ܟܳܚܳܫܰܘ"}]},
            {"prompt_lat": "f) hiwi", "prompt_serto": "ܘ: ܗܝܘܝ", "answer_fields": [{"label_nl": "Actieve vorm", "latin": "hule / hulle (hij / zij gaf)", "serto": "ܗܘܠܶܗ / ܗܘܠܠܶܗ"}]},
        ],
    },
    "ex_3_10_2_04": {
        "exercise_kind": "grammar_rows",
        "task_label_nl": "Werkwoord-analyse",
        "instruction_nl": "3. Ontleed deze ik-werkwoorden (wortel, stamvorm, tijd) en zet ze om naar 'jullie' (2e pers. mv.) en 'zij' (3e pers. mv.):",
        "grammar_terms": ["serso", "kaylo", "zabno_d_safec", "farsufo"],
        "example": {
            "prompt_lat": "a) mšareli",
            "prompt_serto": "ܐ: ܡܫܰܪܶܠܝ",
            "answer_fields": [
                {"label_nl": "Wortel / stam", "latin": "šry (stam II)", "serto": "ܫܪܝ (II)"},
                {"label_nl": "Tijd", "latin": "zabno d šafëc (verleden tijd)", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"},
                {"label_nl": "Jullie / Zij", "latin": "mšaralxu / mšaralle", "serto": "ܡܫܰܪܰܠܟ݂ܘ / ܡܫܰܪܰܠܠܶܗ"},
            ],
            "explanation_nl": "Verander de 1e persoon enkelvoud ('-li' of '-no') naar 2e persoon meervoud ('-lxu' / '-itu') en 3e persoon meervoud ('-le' / '-i').",
        },
        "items": [
            {"prompt_lat": "b) yalifono", "prompt_serto": "ܒ: ܝܰܠܝܦܳܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "ylp (I)", "serto": "ܝܠܦ (I)"}, {"label_nl": "Tijd", "latin": "zabno d šafëc", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"}, {"label_nl": "Jullie / Zij", "latin": "yalifitu / yalifi", "serto": "ܝܰܠܝܦܝܬܘ / ܝܰܠܝܦܝ"}]},
            {"prompt_lat": "c) kolawšono", "prompt_serto": "ܓ: ܟܳܠܰܘܫܳܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "lwš (I)", "serto": "ܠܘܫ (I)"}, {"label_nl": "Tijd", "latin": "zabno d ucdo", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"}, {"label_nl": "Jullie / Zij", "latin": "koluwšitu / koluwši", "serto": "ܟܳܠܘܫܝܬܘ / ܟܳܠܘܫܝ"}]},
            {"prompt_lat": "d) fërqowayno", "prompt_serto": "ܕ: ܦܷܪܩܳܘܰܝܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "prq (I)", "serto": "ܦܪܩ (I)"}, {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"}, {"label_nl": "Jullie / Zij", "latin": "furqiwaytu / furqiwa", "serto": "ܦܘܪܩܝܘܰܝܬܘ / ܦܘܪܩܝܘܰܐ"}]},
            {"prompt_lat": "e) obono", "prompt_serto": "ܗ: ܐܳܒܳܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "yhb (I)", "serto": "ܝܗܒ (I)"}, {"label_nl": "Tijd", "latin": "onvoltooid (ucdo)", "serto": "ܐܘܥܕܐ"}, {"label_nl": "Jullie / Zij", "latin": "obitu / obën", "serto": "ܐܳܒܝܬܘ / ܐܳܒܷܢ"}]},
            {"prompt_lat": "f) rëḥmowayno", "prompt_serto": "ܘ: ܪܷܚܡܳܘܰܝܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "rḥm (I)", "serto": "ܪܚܡ (I)"}, {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"}, {"label_nl": "Jullie / Zij", "latin": "ruḥmiwaytu / ruḥmiwa", "serto": "ܪܘܚܡܝܘܰܝܬܘ / ܪܘܚܡܝܘܰܐ"}]},
            {"prompt_lat": "g) qayëṯli", "prompt_serto": "ܙ: ܩܰܝܷܬ݂ܠܝ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "qyṯ (I)", "serto": "ܩܝܬ݂ (I)"}, {"label_nl": "Tijd", "latin": "zabno d šafëc", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"}, {"label_nl": "Jullie / Zij", "latin": "qayëṯlxu / qayëṯle", "serto": "ܩܰܝܷܬ݂ܠܟ݂ܘ / ܩܰܝܷܬ݂ܠܶܗ"}]},
            {"prompt_lat": "h) kokëṯwono", "prompt_serto": "ܚ: ܟܳܟܷܬ݂ܘܳܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "kṯw (I)", "serto": "ܟܬ݂ܘ (I)"}, {"label_nl": "Tijd", "latin": "zabno d ucdo", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"}, {"label_nl": "Jullie / Zij", "latin": "kokëṯwitu / kokëṯwi", "serto": "ܟܳܟܷܬ݂ܘܝܬܘ / ܟܳܟܷܬ݂ܘܝ"}]},
            {"prompt_lat": "i) ḥëzyowayno", "prompt_serto": "ܛ: ܚܷܙܝܳܘܰܝܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "ḥzy (I)", "serto": "ܚܙܝ (I)"}, {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"}, {"label_nl": "Jullie / Zij", "latin": "ḥozituwa / ḥozënwa", "serto": "ܚܳܙܝܬܘܘܰܐ / ܚܳܙܷܢܘܰܐ"}]},
            {"prompt_lat": "j) midawmrowayno", "prompt_serto": "ܝ: ܡܝܕܰܘܡܪܳܘܰܝܢܐ", "answer_fields": [{"label_nl": "Wortel / stam", "latin": "dmr (IIp)", "serto": "ܕܡܪ (IIp)"}, {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"}, {"label_nl": "Jullie / Zij", "latin": "midamriwaytu / midamriwa", "serto": "ܡܝܕܰܡܪܝܘܰܝܬܘ / ܡܝܕܰܡܪܝܘܰܐ"}]},
        ],
    },
    "ex_3_10_2_05": {
        "exercise_kind": "text_rewrite",
        "task_label_nl": "Tekstherschrijving",
        "instruction_nl": "4. Zet het onderwerp van deze fragmenten om van 'ik' (vrouwelijk) naar 'zij' (3e pers. vr. ev.):",
        "grammar_terms": ["farsufo", "attonoyo"],
        "items": [
            {
                "prompt_lat": "Inaqla d ëḏcono l hën mag galwoye, lo koḥëḏrono bi ṣbuṯaṯṯe bu beṯdino. Meqëm d ḥëzyowayno an nošani, lebi dolaqwa aclayye.",
                "prompt_serto": "ܐܝܢܰܩܠܰܐ ܕܐܷܕ݂ܥܳܢܐ ܠܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ، ܠܐ ܟܳܚܷܕ݂ܪܳܢܐ ܒܝ ܨܒܘܬ݂ܰܬ݂ܬ݂ܶܗ ܒܘ ܒܶܝܬ݂ܕܝܢܐ. ܡܶܩܷܡ ܕܚܷܙܝܳܘܰܝܢܐ ܐܰܢ ܢܳܫܰܢܝ، ܠܶܒܝ ܕܳܠܰܩܘܰܐ ܐܰܥܠܰܝـܝܶܗ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hiya)", "latin": "Inaqla d ëḏco l hën mag galwoye, lo koḥëḏro bi ṣbuṯaṯṯe bu beṯdino. Meqëm d ḥëzyowa an nošani, leba dolaqwa aclayye.", "serto": "ܐܝܢܰܩܠܰܐ ܕܐܷܕ݂ܥܐ ܠܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ، ܠܐ ܟܳܚܷܕ݂ܪܐ ܒܝ ܨܒܘܬ݂ܰܬ݂ܬ݂ܶܗ ܒܘ ܒܶܝܬ݂ܕܝܢܐ. ܡܶܩܷܡ ܕܚܷܙܝܳܘܰܐ ܐܰܢ ܢܳܫܰܢܝ، ܠܶܒܰܗ ܕܳܠܰܩܘܰܐ ܐܰܥܠܰܝـܝܶܗ."}],
            },
            {
                "prompt_lat": "Elo u dayono omarwa: 'Lo, hani komdagli.' Ono midawmrowayno d u dayono hawxa komëftakar.",
                "prompt_serto": "ܐܶܠܐ ܐܘ ܕܰܝܳܢܐ ܐܳܡܰܪܘܰܐ: ܠܐ، ܗܰܢܝ ܟܳܡܕܰܓܠܝ. ܐܳܢܐ ܡܝܕܰܘܡܪܳܘܰܝܢܐ ܕܐܘ ܕܰܝܳܢܐ ܗܰܘܟ݂ܰܐ ܟܳܡܷܦܬܰܟܰܪ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hiya)", "latin": "Elo u dayono omarwa: 'Lo, hani komdagli.' Hiya midawmrowa d u dayono hawxa komëftakar.", "serto": "ܐܶܠܐ ܐܘ ܕܰܝܳܢܐ ܐܳܡܰܪܘܰܐ: ܠܐ، ܗܰܢܝ ܟܳܡܕܰܓܠܝ. ܗܝـܝܰܐ ܡܝܕܰܘܡܪܳܘܰܐ ܕܐܘ ܕܰܝܳܢܐ ܗܰܘܟ݂ܰܐ ܟܳܡܷܦܬܰܟܰܪ."}],
            },
            {
                "prompt_lat": "Bëṯër yalifono u furšono d bayn i duglo w u šrolo. Fërqowayno d hën mag galwoye komdagli.",
                "prompt_serto": "ܒܷܬ݂ܷܪ ܝܰܠܝܦܳܢܐ ܐܘ ܦܘܪܫܳܢܐ ܕܒܰܝܢ ܐܝ ܕܘܓܠܐ ܘܐܘ ܫܪܳܠܐ. ܦܷܪܩܳܘܰܝܢܐ ܕܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ ܟܳܡܕܰܓܠܝ.",
                "answer_fields": [{"label_nl": "Zij-vorm (hiya)", "latin": "Bëṯër yalifo u furšono d bayn i duglo w u šrolo. Fërqowa d hën mag galwoye komdagli.", "serto": "ܒܷܬ݂ܷܪ ܝܰܠܝܦܐ ܐܘ ܦܘܪܫܳܢܐ ܕܒܰܝܢ ܐܝ ܕܘܓܠܐ ܘܐܘ ܫܪܳܠܐ. ܦܷܪܩܳܘܰܐ ܕܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ ܟܳܡܕܰܓܠܝ."}],
            },
        ],
    },
    "ex_3_10_2_06": {
        "exercise_kind": "fill_in_blank",
        "task_label_nl": "Vraagwoorden invullen",
        "instruction_nl": "5. Vul het passende vraagwoord in op de open plek (bijvoorbeeld: ayna, kmo, qay, b kmo):",
        "grammar_terms": [],
        "items": [
            {"prompt_lat": "___ gabe kolozam howën ḥaḏire bu beṯdino?", "prompt_serto": "___ ܓܰܒܶܐ ܟܳܠܳܙܰܡ ܗܳܘܷܢ ܚܰܕ݂ܝܪܶܐ ܒܘ ܒܶܝܬ݂ܕܝܢܐ؟", "question_nl": "Welke / hoeveel partijen moeten bij de rechtbank aanwezig zijn?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "Ayna / Kmo", "serto": "ܐܰܝܢܰܐ / ܟܡܐ", "note_nl": "welke / hoeveel"}]},
            {"prompt_lat": "___ camo oṯewa mu Iran?", "prompt_serto": "___ ܥܰܡܐ ܐܳܬ݂ܶܘܰܐ ܡܘ ܐܝܪܰܐܢ؟", "question_nl": "Welk volk kwam uit Iran?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "Ayna", "serto": "ܐܰܝܢܰܐ", "note_nl": "welk"}]},
            {"prompt_lat": "___ ëšne šaġilo i kaṯawto bu beṯdino?", "prompt_serto": "___ ܐܷܫܢܶܐ ܫܰܓ݂ܝܠܐ ܐܝ ܟܰܬ݂ܰܘܬܐ ܒܘ ܒܶܝܬ݂ܕܝܢܐ؟", "question_nl": "Hoeveel jaar werkte de schrijfster bij de rechtbank?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "Kmo", "serto": "ܟܡܐ", "note_nl": "hoeveel"}]},
            {"prompt_lat": "B ___ itawyoṯe du beṯdino ḥaḏiro i kaṯawto?", "prompt_serto": "ܒ ___ ܐܝܬܰܘܝܳܬ݂ܶܐ ܕܘ ܒܶܝܬ݂ܕܝܢܐ ܚܰܕ݂ܝܪܐ ܐܝ ܟܰܬ݂ܰܘܬܐ؟", "question_nl": "Bij welke / hoeveel zittingen van de rechtbank was zij aanwezig?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "ayna / kmo", "serto": "ܐܰܝܢܰܐ / ܟܡܐ"}]},
            {"prompt_lat": "___ nacime këtla i kaṯawto?", "prompt_serto": "___ ܢܰܥܝܡܶܐ ܟܷܬܠܰܗ ܐܝ ܟܰܬ݂ܰܘܬܐ؟", "question_nl": "Hoeveel kinderen heeft de schrijfster?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "Kmo", "serto": "ܟܡܐ", "note_nl": "hoeveel"}]},
            {"prompt_lat": "___ këbce d hërgina cal i ṣbuṯo dag galwoye?", "prompt_serto": "___ ܟܷܒܥܶܐ ܕܗܷܪܓܝܢܰܐ ܥܰܠ ܐܝ ܨܒܘܬ݂ܐ ܕܰܓ ܓܰܠܘܳܝܶܐ؟", "question_nl": "Wie / waarom wil men dat we over asielzaken nadenken?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "Qay / Man", "serto": "ܩܰܝ / ܡܰܢ", "note_nl": "waarom / wie"}]},
            {"prompt_lat": "B ___ yo ḥaq du darbo mi Qamëšlo hul Amsterdam?", "prompt_serto": "ܒ ___ ܝܐ ܚܰܩ ܕܘ ܕܰܪܒܐ ܡܝ ܩܰܡܷܫܠܐ ܗܘܠ ܐܰܡܣܬܶܪܕܰܡ؟", "question_nl": "Hoeveel kost de reis van Qamishli naar Amsterdam?", "answer_fields": [{"label_nl": "Vraagwoord", "latin": "kmo", "serto": "ܟܡܐ", "note_nl": "hoeveel (prijs)"}]},
        ],
    },
}
