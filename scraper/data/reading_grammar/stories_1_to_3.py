"""Grammar exercise enrichment specs for Qeryono stories 3.1 through 3.3."""

from __future__ import annotations

from typing import Any

GRAMMAR_SPECS_1_TO_3: dict[str, dict[str, Any]] = {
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
                "answer_fields": [
                    {
                        "label_nl": "Enkelvoud",
                        "latin": "i cayno",
                        "serto": "ܐܝ ܥܰܝܢܐ",
                        "note_nl": "het oog / de bron (vr.)",
                    }
                ],
            },
            {
                "prompt_lat": "ab bece",
                "prompt_serto": "ܐܰܒ ܒܶܥܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Enkelvoud",
                        "latin": "i bëcto",
                        "serto": "ܐܝ ܒܷܥܬܐ",
                        "note_nl": "het ei (vr.)",
                    }
                ],
            },
            {
                "prompt_lat": "an arcoṯe",
                "prompt_serto": "ܐܰܢ ܐܰܪܥܳܬ݂ܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Enkelvoud",
                        "latin": "i arco",
                        "serto": "ܐܝ ܐܰܪܥܐ",
                        "note_nl": "het land / de grond (vr.)",
                    }
                ],
            },
            {
                "prompt_lat": "aṭ ṭarfe",
                "prompt_serto": "ܐܰܛ ܛܰܪܦܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Enkelvoud",
                        "latin": "u ṭarfo",
                        "serto": "ܐܘ ܛܰܪܦܐ",
                        "note_nl": "het blad (m.)",
                    }
                ],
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
                    {
                        "label_nl": "Mannelijk",
                        "latin": "ono hawino moro lu ḥalwo",
                        "serto": "ܐܳܢܐ ܗܰܘܝܢܐ ܡܳܪܐ ܠܘ ܚܰܠܘܐ",
                    },
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "ono hawiono moro lu ḥalwo",
                        "serto": "ܐܳܢܐ ܗܰܘܝܳܢܐ ܡܳܪܐ ܠܘ ܚܰܠܘܐ",
                    },
                ],
            },
            {
                "prompt_lat": "kobe u nargo li dawmo",
                "prompt_serto": "ܟܳܐܒܶܐ ܐܘ ܢܰܪܓܐ ܠܝ ܕܰܘܡܐ",
                "question_nl": "Hij geeft de bijl aan de boom.",
                "answer_fields": [
                    {
                        "label_nl": "Mannelijk",
                        "latin": "hule u nargo li dawmo",
                        "serto": "ܗܘܠܶܗ ܐܘ ܢܰܪܓܐ ܠܝ ܕܰܘܡܐ",
                    },
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "hula u nargo li dawmo",
                        "serto": "ܗܘܠܰܗ ܐܘ ܢܰܪܓܐ ܠܝ ܕܰܘܡܐ",
                    },
                ],
            },
            {
                "prompt_lat": "lo kobac soḥe",
                "prompt_serto": "ܠܐ ܟܳܐܒܰܥ ܣܳܚܶܐ",
                "question_nl": "Hij wil niet zwemmen.",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "lo abëc d soḥe", "serto": "ܠܐ ܐܰܒܷܥ ܕܣܳܚܶܐ"},
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "lo abico d sëḥyo",
                        "serto": "ܠܐ ܐܰܒܝܥܐ ܕܣܷܚܝܐ",
                    },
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
            {
                "prompt_lat": "i šato",
                "prompt_serto": "ܐܝ ܫܰܬܐ",
                "answer_fields": [
                    {
                        "label_nl": "Meervoud",
                        "latin": "an ëšne",
                        "serto": "ܐܰܢ ܐܷܫܢܶܐ",
                        "note_nl": "de jaren (onregelmatig)",
                    }
                ],
            },
            {
                "prompt_lat": "u karmo",
                "prompt_serto": "ܐܘ ܟܰܪܡܐ",
                "answer_fields": [
                    {
                        "label_nl": "Meervoud",
                        "latin": "ak karme",
                        "serto": "ܐܰܟ ܟܰܪܡܶܐ",
                        "note_nl": "de wijngaarden",
                    }
                ],
            },
            {
                "prompt_lat": "i aṯto",
                "prompt_serto": "ܐܝ ܐܰܬ݂ܬܐ",
                "answer_fields": [
                    {
                        "label_nl": "Meervoud",
                        "latin": "an nëše",
                        "serto": "ܐܰܢ ܢܷܫܶܐ",
                        "note_nl": "de vrouwen (onregelmatig)",
                    }
                ],
            },
            {
                "prompt_lat": "u qaṭco",
                "prompt_serto": "ܐܘ ܩܰܛܥܐ",
                "answer_fields": [
                    {
                        "label_nl": "Meervoud",
                        "latin": "aq qaṭce",
                        "serto": "ܐܰܩ ܩܰܛܥܶܐ",
                        "note_nl": "de kuddes",
                    }
                ],
            },
            {
                "prompt_lat": "i qriṯo",
                "prompt_serto": "ܐܝ ܩܪܝܬ݂ܐ",
                "answer_fields": [
                    {
                        "label_nl": "Meervoud",
                        "latin": "aq qërwawoṯe",
                        "serto": "ܐܰܩ ܩܷܪܘܰܘܳܬ݂ܶܐ",
                        "note_nl": "de dorpen",
                    }
                ],
            },
            {
                "prompt_lat": "u bayto",
                "prompt_serto": "ܐܘ ܒܰܝܬܐ",
                "answer_fields": [
                    {
                        "label_nl": "Meervoud",
                        "latin": "ab bote",
                        "serto": "ܐܰܒ ܒܳܬܶܐ",
                        "note_nl": "de huizen",
                    }
                ],
            },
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
            {
                "prompt_lat": "Kafroyo",
                "prompt_serto": "ܟܰܦܪܳܝܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "Kafrayto", "serto": "ܟܰܦܪܰܝܬܐ"},
                    {"label_nl": "Meervoud", "latin": "Kafroye", "serto": "ܟܰܦܪܳܝܶܐ"},
                ],
            },
            {
                "prompt_lat": "qariwo",
                "prompt_serto": "ܩܰܪܝܘܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "qarëwto", "serto": "ܩܰܪܷܘܬܐ"},
                    {"label_nl": "Meervoud", "latin": "qariwe", "serto": "ܩܰܪܝܘܶܐ"},
                ],
            },
            {
                "prompt_lat": "celoyo",
                "prompt_serto": "ܥܶܠܳܝܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "celayto", "serto": "ܥܶܠܰܝܬܐ"},
                    {"label_nl": "Meervoud", "latin": "celoye", "serto": "ܥܶܠܳܝܶܐ"},
                ],
            },
            {
                "prompt_lat": "yatiwo",
                "prompt_serto": "ܝܰܬܝܘܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "yatëwto", "serto": "ܝܰܬܷܘܬܐ"},
                    {"label_nl": "Meervoud", "latin": "yatiwe", "serto": "ܝܰܬܝܘܶܐ"},
                ],
            },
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
            {
                "prompt_lat": "aš šaġole",
                "prompt_serto": "ܐܰܫ ܫܰܓ݂ܳܠܶܐ",
                "question_nl": "de werkers",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord",
                        "latin": "košuġli",
                        "serto": "ܟܳܫܘܓ݂ܠܝ",
                        "note_nl": "zij werken",
                    }
                ],
            },
            {
                "prompt_lat": "ak kaṯowe",
                "prompt_serto": "ܐܰܟ ܟܰܬ݂ܳܘܶܐ",
                "question_nl": "de schrijvers",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord",
                        "latin": "kokëṯwi",
                        "serto": "ܟܳܟܷܬ݂ܘܝ",
                        "note_nl": "zij schrijven",
                    }
                ],
            },
            {
                "prompt_lat": "aq qaroye",
                "prompt_serto": "ܐܰܩ ܩܰܪܳܝܶܐ",
                "question_nl": "de lezers",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord",
                        "latin": "koqorën",
                        "serto": "ܟܳܩܳܪܷܢ",
                        "note_nl": "zij lezen",
                    }
                ],
            },
            {
                "prompt_lat": "am mëštacyone",
                "prompt_serto": "ܐܰܡ ܡܷܫܬܰܥܝܳܢܶܐ",
                "question_nl": "de spelers",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord",
                        "latin": "komëštacën",
                        "serto": "ܟܳܡܷܫܬܰܥܷܢ",
                        "note_nl": "zij spelen",
                    }
                ],
            },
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
                {
                    "label_nl": "Mannelijk enkelvoud",
                    "latin": "lo mërle mede w dacër lu bayto",
                    "serto": "ܠܐ ܡܷܪܠܶܗ ܡܶܕܶܐ ܘܕܰܥܷܪ ܠܘ ܒܰܝܬܐ",
                },
                {
                    "label_nl": "Vrouwelijk enkelvoud",
                    "latin": "lo mërla mede w daciro lu bayto",
                    "serto": "ܠܐ ܡܷܪܠܰܗ ܡܶܕܶܐ ܘܕܰܥܝܪܐ ܠܘ ܒܰܝܬܐ",
                },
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
                    {
                        "label_nl": "Mannelijk",
                        "latin": "mëftakarle disa dugle komdagal",
                        "serto": "ܡܷܦܬܰܟܰܪܠܶܗ ܕܝܣܰܐ ܕܘܓܠܶܐ ܟܳܡܕܰܓܰܠ",
                    },
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "mëftakarla disa dugle komdagal",
                        "serto": "ܡܷܦܬܰܟܰܪܠܰܗ ܕܝܣܰܐ ܕܘܓܠܶܐ ܟܳܡܕܰܓܰܠ",
                    },
                ],
            },
            {
                "prompt_lat": "d) ḥzalle d kale yatiwo",
                "prompt_serto": "ܕ: ܚܙܰܠܠܶܗ ܕܟܰܠܶܗ ܝܰܬܝܘܐ",
                "question_nl": "Zij zagen dat hij daar zat.",
                "answer_fields": [
                    {
                        "label_nl": "Mannelijk",
                        "latin": "ḥzele d kale yatiwo",
                        "serto": "ܚܙܶܠܶܗ ܕܟܰܠܶܗ ܝܰܬܝܘܐ",
                    },
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "ḥzela d kale yatiwo",
                        "serto": "ܚܙܶܠܰܗ ܕܟܰܠܶܗ ܝܰܬܝܘܐ",
                    },
                ],
            },
            {
                "prompt_lat": "e) mëtyaqanne d kowe d u dewo oṯe lac ceze",
                "prompt_serto": "ܗ: ܡܷܬܝܰܩܰܢܢܶܗ ܕܟܳܘܶܐ ܕܐܘ ܕܶܘܳܐ ܐܳܬ݂ܶܐ ܠܰܥ ܥܶܙܶܐ",
                "question_nl": "Zij waren ervan overtuigd dat de wolf bij de geiten kon komen.",
                "answer_fields": [
                    {
                        "label_nl": "Mannelijk",
                        "latin": "mëtyaqanle d kowe d u dewo oṯe lac ceze",
                        "serto": "ܡܷܬܝܰܩܰܢܠܶܗ ܕܟܳܘܶܐ ܕܐܘ ܕܶܘܳܐ ܐܳܬ݂ܶܐ ܠܰܥ ܥܶܙܶܐ",
                    },
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "mëtyaqanla d kowe d u dewo oṯe lac ceze",
                        "serto": "ܡܷܬܝܰܩܰܢܠܰܗ ܕܟܳܘܶܐ ܕܐܘ ܕܶܘܳܐ ܐܳܬ݂ܶܐ ܠܰܥ ܥܶܙܶܐ",
                    },
                ],
            },
            {
                "prompt_lat": "f) komidamri cal ad dugle du rucyo",
                "prompt_serto": "ܘ: ܟܳܡܝܕܰܡܪܝ ܥܰܠ ܐܰܕ ܕܘܓܠܶܐ ܕܘ ܪܘܥܝܐ",
                "question_nl": "Zij verbazen zich over de leugens van de herder.",
                "answer_fields": [
                    {
                        "label_nl": "Mannelijk",
                        "latin": "komidamar cal ad dugle du rucyo",
                        "serto": "ܟܳܡܝܕܰܡܰܪ ܥܰܠ ܐܰܕ ܕܘܓܠܶܐ ܕܘ ܪܘܥܝܐ",
                    },
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "komidamro cal ad dugle du rucyo",
                        "serto": "ܟܳܡܝܕܰܡܪܐ ܥܰܠ ܐܰܕ ܕܘܓܠܶܐ ܕܘ ܪܘܥܝܐ",
                    },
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
            {
                "prompt_lat": "bälädiye",
                "prompt_serto": "ܒܱܠܱܕܝـܝܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "beṯ mdabronuṯo / mërko",
                        "serto": "ܒܶܝܬ݂ ܡܕܰܒܪܳܢܘܬ݂ܐ",
                        "note_nl": "gemeente / dorpsbestuur",
                    }
                ],
            },
            {
                "prompt_lat": "iḏa",
                "prompt_serto": "ܐܝܕ݂ܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "en",
                        "serto": "ܐܶܢ",
                        "note_nl": "als / indien",
                    }
                ],
            },
            {
                "prompt_lat": "qay",
                "prompt_serto": "ܩܰܝ",
                "answer_fields": [
                    {"label_nl": "Synoniem", "latin": "l mën", "serto": "ܠܡܷܢ", "note_nl": "waarom"}
                ],
            },
            {
                "prompt_lat": "cewono",
                "prompt_serto": "ܥܶܘܳܢܐ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "cudrono / hawara",
                        "serto": "ܥܘܕܪܳܢܐ",
                        "note_nl": "hulp",
                    }
                ],
            },
            {
                "prompt_lat": "cayla",
                "prompt_serto": "ܥܰܝܠܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "iqarṯo",
                        "serto": "ܐܝܩܰܪܬ݂ܐ",
                        "note_nl": "gezin / familie",
                    }
                ],
            },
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
            {
                "prompt_lat": "čaye",
                "prompt_serto": "ܫ̰ܰܝܶܐ",
                "question_nl": "thee",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "I emo mlela u stëkan du qašo čaye.",
                        "serto": "ܐܝ ܐܶܡܐ ܡܠܶܠܰܗ ܐܘ ܣܬܷܟܰܐܢ ܕܘ ܩܰܫܐ ܫ̰ܰܝܶܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "ṭlawḥe",
                "prompt_serto": "ܛܠܰܘܚܶܐ",
                "question_nl": "linzen",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "Bu ṣawmo kombašlën ṭlawḥe cam baṣle.",
                        "serto": "ܒܘ ܨܰܘܡܐ ܟܳܡܒܰܫܠܷܢ ܛܠܰܘܚܶܐ ܥܰܡ ܒܰܨܠܶܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "paluta",
                "prompt_serto": "ܦ݁ܰܠܘܬܰܐ",
                "question_nl": "gezamenlijke hulpdag",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "Bi paluta an noše di qriṯo komcawni lë ḥḏoḏe.",
                        "serto": "ܒܝ ܦ݁ܰܠܘܬܰܐ ܐܰܢ ܢܳܫܶܐ ܕܝ ܩܪܝܬ݂ܐ ܟܳܡܥܰܘܢܝ ܠܷܚܕ݂ܳܕ݂ܶܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "aṯoye",
                "prompt_serto": "ܐܰܬ݂ܳܝܶܐ",
                "question_nl": "gasten / bezoekers",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "Aṯi aṯoye lu baytayḏan b ramšo.",
                        "serto": "ܐܰܬ݂ܝ ܐܰܬ݂ܳܝܶܐ ܠܘ ܒܰܝܬܰܝܕ݂ܰܢ ܒܪܰܡܫܐ.",
                    }
                ],
            },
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
            {
                "prompt_lat": "yatiwe",
                "prompt_serto": "ܝܰܬܝܘܶܐ",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "yatiwo", "serto": "ܝܰܬܝܘܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "yatëwto", "serto": "ܝܰܬܷܘܬܐ"},
                ],
            },
            {
                "prompt_lat": "qamoye",
                "prompt_serto": "ܩܰܡܳܝܶܐ",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "qamoyo", "serto": "ܩܰܡܳܝܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "qamayto", "serto": "ܩܰܡܰܝܬܐ"},
                ],
            },
            {
                "prompt_lat": "šmayone",
                "prompt_serto": "ܫܡܰܝܳܢܶܐ",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "šmayono", "serto": "ܫܡܰܝܳܢܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "šmayoniṯo", "serto": "ܫܡܰܝܳܢܝܬ݂ܐ"},
                ],
            },
            {
                "prompt_lat": "aṯoye",
                "prompt_serto": "ܐܰܬ݂ܳܝܶܐ",
                "answer_fields": [
                    {"label_nl": "Mannelijk", "latin": "aṯoyo", "serto": "ܐܰܬ݂ܳܝܐ"},
                    {"label_nl": "Vrouwelijk", "latin": "aṯayto", "serto": "ܐܰܬ݂ܰܝܬܐ"},
                ],
            },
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
            {
                "prompt_lat": "oṯe, ëṯyo",
                "prompt_serto": "ܐܳܬ݂ܶܐ، ܐܷܬ݂ܝܐ",
                "question_nl": "komen",
                "answer_fields": [
                    {
                        "label_nl": "Verbaal naamwoord",
                        "latin": "ëṯyo / meṯoyo",
                        "serto": "ܐܷܬ݂ܝܐ / ܡܶܬ݂ܳܝܐ",
                        "note_nl": "de komst",
                    }
                ],
            },
            {
                "prompt_lat": "mšayal, mšaylo",
                "prompt_serto": "ܡܫܰܝܰܠ، ܡܫܰܝܠܐ",
                "question_nl": "vragen",
                "answer_fields": [
                    {
                        "label_nl": "Verbaal naamwoord",
                        "latin": "šwolo / mšaylo",
                        "serto": "ܫܘܳܠܐ / ܡܫܰܝܠܐ",
                        "note_nl": "de vraag",
                    }
                ],
            },
            {
                "prompt_lat": "mkamal, mkamlo",
                "prompt_serto": "ܡܟܰܡܰܠ، ܡܟܰܡܠܐ",
                "question_nl": "voltooien",
                "answer_fields": [
                    {
                        "label_nl": "Verbaal naamwoord",
                        "latin": "mkamlo / šulomo",
                        "serto": "ܡܟܰܡܠܐ",
                        "note_nl": "de voltooiing",
                    }
                ],
            },
            {
                "prompt_lat": "maxlaṣ, maxalṣo",
                "prompt_serto": "ܡܰܟ݂ܠܰܨ، ܡܰܟ݂ܰܠܨܐ",
                "question_nl": "redden / afronden",
                "answer_fields": [
                    {
                        "label_nl": "Verbaal naamwoord",
                        "latin": "maxalṣo / xloṣo",
                        "serto": "ܡܰܟ݂ܰܠܨܐ / ܟ݂ܠܳܨܐ",
                        "note_nl": "de redding",
                    }
                ],
            },
            {
                "prompt_lat": "madcar, madacro",
                "prompt_serto": "ܡܰܕܥܰܪ، ܡܰܕܰܥܪܐ",
                "question_nl": "teruggeven / antwoorden",
                "answer_fields": [
                    {
                        "label_nl": "Verbaal naamwoord",
                        "latin": "madacro / ducoro",
                        "serto": "ܡܰܕܰܥܪܐ / ܕܘܥܳܪܐ",
                        "note_nl": "het teruggeven",
                    }
                ],
            },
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
                {
                    "label_nl": "Geslacht + lidwoord",
                    "latin": "u xer (mannelijk)",
                    "serto": "ܐܘ ܟ݂ܶܝܪ",
                },
                {"label_nl": "Meervoud", "latin": "ax xere", "serto": "ܐܰܟ݂ ܟ݂ܶܝܪܶܐ"},
            ],
            "explanation_nl": "In het Surayt krijgt elk mannelijk enkelvoud het lidwoord 'u' en vrouwelijk enkelvoud het lidwoord 'i'.",
        },
        "items": [
            {
                "prompt_lat": "qëdaḥ",
                "prompt_serto": "ܩܷܕܰܚ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "u qëdaḥ (m.)", "serto": "ܐܘ ܩܷܕܰܚ"},
                    {"label_nl": "Meervoud", "latin": "aq qëdaḥe", "serto": "ܐܰܩ ܩܷܕܰܚܶܐ"},
                ],
            },
            {
                "prompt_lat": "arco",
                "prompt_serto": "ܐܰܪܥܐ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "i arco (vr.)", "serto": "ܐܝ ܐܰܪܥܐ"},
                    {"label_nl": "Meervoud", "latin": "an arcoṯe", "serto": "ܐܰܢ ܐܰܪܥܳܬ݂ܶܐ"},
                ],
            },
            {
                "prompt_lat": "qašo",
                "prompt_serto": "ܩܰܫܐ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "u qašo (m.)", "serto": "ܐܘ ܩܰܫܐ"},
                    {"label_nl": "Meervoud", "latin": "aq qaše", "serto": "ܐܰܩ ܩܰܫܶܐ"},
                ],
            },
            {
                "prompt_lat": "paluta",
                "prompt_serto": "ܦ݁ܰܠܘܬܰܐ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "i paluta (vr.)", "serto": "ܐܝ ܦ݁ܰܠܘܬܰܐ"},
                    {"label_nl": "Meervoud", "latin": "ap palutat", "serto": "ܐܰܦ݁ ܦ݁ܰܠܘܬܰܐܬ"},
                ],
            },
            {
                "prompt_lat": "šroġo",
                "prompt_serto": "ܫܪܳܓ݂ܐ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "i šroġo (vr.)", "serto": "ܐܝ ܫܪܳܓ݂ܐ"},
                    {"label_nl": "Meervoud", "latin": "aš šroġe", "serto": "ܐܰܫ ܫܪܳܓ݂ܶܐ"},
                ],
            },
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
            {
                "prompt_lat": "šaxṣat",
                "prompt_serto": "ܫܰܟ݂ܨܰܬ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "farṣufe / noše",
                        "serto": "ܦܰܪܨܘܦܶܐ / ܢܳܫܶܐ",
                        "note_nl": "personen",
                    }
                ],
            },
            {
                "prompt_lat": "zlam",
                "prompt_serto": "ܙܠܰܐܡ",
                "answer_fields": [
                    {"label_nl": "Synoniem", "latin": "gawro", "serto": "ܓܰܘܪܐ", "note_nl": "man"}
                ],
            },
            {
                "prompt_lat": "mäzäle",
                "prompt_serto": "ܡܱܙܱܠܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "qelayto",
                        "serto": "ܩܶܠܰܝܬܐ",
                        "note_nl": "kamer",
                    }
                ],
            },
            {
                "prompt_lat": "comar baytux",
                "prompt_serto": "ܥܳܡܰܪ ܒܰܝܬܘܟ݂",
                "answer_fields": [
                    {
                        "label_nl": "Betekenis / synoniem",
                        "latin": "tawdi ġäläbe",
                        "serto": "ܬܰܘܕܝ ܓ݂ܱܠܱܒܶܐ",
                        "note_nl": "hartelijk dank (letterlijk: moge je huis bloeien)",
                    }
                ],
            },
            {
                "prompt_lat": "kalla",
                "prompt_serto": "ܟܰܠܠܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Synoniem",
                        "latin": "qayëm",
                        "serto": "ܩܰܝܷܡ",
                        "note_nl": "daar is zij / zij staat daar",
                    }
                ],
            },
        ],
    },
}
