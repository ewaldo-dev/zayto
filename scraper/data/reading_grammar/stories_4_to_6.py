"""Grammar exercise enrichment specs for Qeryono stories 3.4 through 3.6."""

from __future__ import annotations

from typing import Any

GRAMMAR_SPECS_4_TO_6: dict[str, dict[str, Any]] = {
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
            {
                "prompt_lat": "mšamho",
                "prompt_serto": "ܡܫܰܡܗܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "mšamëhto", "serto": "ܡܫܰܡܷܗܬܐ"},
                    {"label_nl": "Meervoud", "latin": "mšamhe", "serto": "ܡܫܰܡܗܶܐ"},
                ],
            },
            {
                "prompt_lat": "zoyudo",
                "prompt_serto": "ܙܳܝܘܕܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "zoyudto", "serto": "ܙܳܝܘܕܬܐ"},
                    {"label_nl": "Meervoud", "latin": "zoyude", "serto": "ܙܳܝܘܕܶܐ"},
                ],
            },
            {
                "prompt_lat": "basimo",
                "prompt_serto": "ܒܰܣܝܡܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "basëmto", "serto": "ܒܰܣܷܡܬܐ"},
                    {"label_nl": "Meervoud", "latin": "basime", "serto": "ܒܰܣܝܡܶܐ"},
                ],
            },
            {
                "prompt_lat": "komo",
                "prompt_serto": "ܟܳܡܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "kamto", "serto": "ܟܰܡܬܐ"},
                    {"label_nl": "Meervoud", "latin": "kome", "serto": "ܟܳܡܶܐ"},
                ],
            },
            {
                "prompt_lat": "ṭawwo",
                "prompt_serto": "ܛܰܘܘܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "ṭawto", "serto": "ܛܰܘܬܐ"},
                    {"label_nl": "Meervoud", "latin": "ṭawwe", "serto": "ܛܰܘܘܶܐ"},
                ],
            },
            {
                "prompt_lat": "catiqo",
                "prompt_serto": "ܥܰܬܝܩܐ",
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "catëqto", "serto": "ܥܰܬܷܩܬܐ"},
                    {"label_nl": "Meervoud", "latin": "catiqe", "serto": "ܥܰܬܝܩܶܐ"},
                ],
            },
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
            {
                "prompt_lat": "pëčqiwaynanne",
                "prompt_serto": "ܦܷ݁ܫ̰ܩܝܘܰܝܢܰܢܢܶܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "pčq", "serto": "ܦ݁ܫ̰ܩ"},
                    {"label_nl": "Stamvorm", "latin": "I", "serto": "I"},
                ],
            },
            {
                "prompt_lat": "misëmwa",
                "prompt_serto": "ܡܝܣܷܡܘܰܐ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "sym", "serto": "ܣܝܡ"},
                    {"label_nl": "Stamvorm", "latin": "I passief (Im)", "serto": "I ܚܳܫܘܫܳܝܐ"},
                ],
            },
            {
                "prompt_lat": "molaffallan",
                "prompt_serto": "ܡܳܠܰܦܦܰܠܠܰܢ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "ylp", "serto": "ܝܠܦ"},
                    {"label_nl": "Stamvorm", "latin": "III", "serto": "III"},
                ],
            },
            {
                "prompt_lat": "cuṣriwaynanne",
                "prompt_serto": "ܥܘܨܪܝܘܰܝܢܰܢܢܶܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "cṣr", "serto": "ܥܨܪ"},
                    {"label_nl": "Stamvorm", "latin": "I", "serto": "I"},
                ],
            },
            {
                "prompt_lat": "malimiwayna",
                "prompt_serto": "ܡܰܠܝܡܝܘܰܝܢܰܐ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "lym", "serto": "ܠܝܡ"},
                    {"label_nl": "Stamvorm", "latin": "III", "serto": "III"},
                ],
            },
            {
                "prompt_lat": "makiwiwayna",
                "prompt_serto": "ܡܰܟܝܘܝܘܰܝܢܰܐ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "kyw", "serto": "ܟܝܘ"},
                    {"label_nl": "Stamvorm", "latin": "III", "serto": "III"},
                ],
            },
            {
                "prompt_lat": "maḥtiwayna",
                "prompt_serto": "ܡܰܚܬܝܘܰܝܢܰܐ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "nḥt", "serto": "ܢܚܬ"},
                    {"label_nl": "Stamvorm", "latin": "III", "serto": "III"},
                ],
            },
            {
                "prompt_lat": "ṭoriwaynanne",
                "prompt_serto": "ܛܳܪܝܘܰܝܢܰܢܢܶܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "ṭry", "serto": "ܛܪܝ"},
                    {"label_nl": "Stamvorm", "latin": "I", "serto": "I"},
                ],
            },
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
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U nacimo koyolaf lišono Surayt.",
                        "serto": "ܐܘ ܢܰܥܝܡܐ ܟܳܝܳܠܰܦ ܠܝܫܳܢܐ ܣܘܪܰܝܬ.",
                        "note_nl": "De jongen leert Surayt.",
                    }
                ],
            },
            {
                "prompt_lat": "b) molaf, mëlfo (onderwijzen)",
                "prompt_serto": "ܒ: ܡܳܠܰܦ، ܡܷܠܦܐ",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U malfono komolaf lay yolufe.",
                        "serto": "ܐܘ ܡܰܠܦܳܢܐ ܟܳܡܳܠܰܦ ܠܰܝ ܝܳܠܘܦܶܐ.",
                        "note_nl": "De leraar onderwijst de leerlingen.",
                    }
                ],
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
            {
                "prompt_lat": "košotele",
                "prompt_serto": "ܟܳܫܳܬܶܠܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Stam + naamwoord",
                        "latin": "šty I: štoyo",
                        "serto": "ܫܬܝ I: ܫܬܳܝܐ",
                        "note_nl": "het drinken",
                    }
                ],
            },
            {
                "prompt_lat": "qorafwa",
                "prompt_serto": "ܩܳܪܰܦܘܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Stam + naamwoord",
                        "latin": "qrp I: qrofo",
                        "serto": "ܩܪܦ I: ܩܪܳܦܐ",
                        "note_nl": "het afschuimen / scheppen",
                    }
                ],
            },
            {
                "prompt_lat": "mṣafewa",
                "prompt_serto": "ܡܨܰܦܶܘܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Stam + naamwoord",
                        "latin": "ṣpy II: mṣafyo / ṣfoyo",
                        "serto": "ܨܦܝ II: ܡܨܰܦܝܐ",
                        "note_nl": "het filteren / zuiveren",
                    }
                ],
            },
            {
                "prompt_lat": "mnaqiwayna",
                "prompt_serto": "ܡܢܰܩܝܘܰܝܢܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Stam + naamwoord",
                        "latin": "nqy II: mnaqyo / nqoyo",
                        "serto": "ܢܩܝ II: ܡܢܰܩܝܐ",
                        "note_nl": "het schoonmaken / uitzoeken",
                    }
                ],
            },
            {
                "prompt_lat": "komaltmina",
                "prompt_serto": "ܟܳܡܰܠܬܡܝܢܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Stam + naamwoord",
                        "latin": "lym IIIp: maltmo",
                        "serto": "ܠܝܡ IIIp: ܡܰܠܬܡܐ",
                        "note_nl": "het verzamelen",
                    }
                ],
            },
            {
                "prompt_lat": "komabërmo",
                "prompt_serto": "ܟܳܡܰܒܷܪܡܐ",
                "answer_fields": [
                    {
                        "label_nl": "Stam + naamwoord",
                        "latin": "brm III: mabarmo",
                        "serto": "ܒܪܡ III: ܡܰܒܰܪܡܐ",
                        "note_nl": "het omdraaien / laten veranderen",
                    }
                ],
            },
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
                {
                    "label_nl": "Tijd (zabno)",
                    "latin": "zabno d ucdo (tegenwoordige tijd)",
                    "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ",
                },
                {
                    "label_nl": "Persoon (farṣufo)",
                    "latin": "hiye (3e pers. m. ev.)",
                    "serto": "ܗܝـܝܶܐ",
                },
                {
                    "label_nl": "Met suffix (cam)",
                    "latin": "objectssuffix -le (hem)",
                    "serto": "ܢܰܩܝܦܐ ܚܳܫܘܫܳܝܐ -ܠܶܗ",
                },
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
                    {
                        "label_nl": "Tijd",
                        "latin": "zabno d šafëcwa (verleden tijd met -wa)",
                        "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥܘܰܐ",
                    },
                    {
                        "label_nl": "Persoon",
                        "latin": "aḥna (1e pers. mv.) + ontkenning lo-",
                        "serto": "ܐܰܚܢܰܐ",
                    },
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
                    {
                        "label_nl": "Tijd",
                        "latin": "zabno d ucdo (tegenwoordige tijd)",
                        "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ",
                    },
                    {
                        "label_nl": "Persoon",
                        "latin": "3e pers. m. ev. (onpersoonlijk)",
                        "serto": "ܦܰܪܨܘܦܐ ܬܠܝܬ݂ܳܝܐ",
                    },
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
                    {
                        "label_nl": "Tijd",
                        "latin": "zabno d šafëc (verleden tijd)",
                        "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ",
                    },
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
            {
                "prompt_lat": "rabo (groot)",
                "prompt_serto": "ܪܰܒܐ",
                "answer_fields": [
                    {
                        "label_nl": "Tegengestelde",
                        "latin": "zcuro",
                        "serto": "ܙܥܘܪܐ",
                        "note_nl": "klein",
                    }
                ],
            },
            {
                "prompt_lat": "msimone (positief)",
                "prompt_serto": "ܡܣܝܡܳܢܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Tegengestelde",
                        "latin": "mrimone",
                        "serto": "ܡܪܝܡܳܢܶܐ",
                        "note_nl": "negatief",
                    }
                ],
            },
            {
                "prompt_lat": "ḥarbe (slecht)",
                "prompt_serto": "ܚܰܪܒܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Tegengestelde",
                        "latin": "ṭawwe",
                        "serto": "ܛܰܘܘܶܐ",
                        "note_nl": "goed",
                    }
                ],
            },
            {
                "prompt_lat": "duglo (leugen)",
                "prompt_serto": "ܕܘܓܠܐ",
                "answer_fields": [
                    {
                        "label_nl": "Tegengestelde",
                        "latin": "šrolo",
                        "serto": "ܫܪܳܠܐ",
                        "note_nl": "waarheid",
                    }
                ],
            },
            {
                "prompt_lat": "triṣo (juist)",
                "prompt_serto": "ܬܪܝܨܐ",
                "answer_fields": [
                    {
                        "label_nl": "Tegengestelde",
                        "latin": "fawdo",
                        "serto": "ܦܰܘܕܐ",
                        "note_nl": "fout",
                    }
                ],
            },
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
            {
                "prompt_lat": "cojaz / macjaz",
                "prompt_serto": "ܥܳܔܰܙ / ܡܰܥܔܰܙ",
                "question_nl": "zich ergeren / irriteren",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U abro cojazwa mi qale w lo macjazwa l aḥunone.",
                        "serto": "ܐܘ ܐܰܒܪܐ ܥܳܔܰܙܘܰܐ ܡܝ ܩܰܠܶܐ ܘܠܐ ܡܰܥܔܰܙܘܰܐ ܠܐܰܚܘܢܳܢܶܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "ḥawro / ḥwarṯo",
                "prompt_serto": "ܚܰܘܪܐ / ܚܘܰܪܬ݂ܐ",
                "question_nl": "vriend / vriendin",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U ḥawro w i ḥwarṯo komaḥkënwa cam ḥḏoḏe bu nawlo.",
                        "serto": "ܐܘ ܚܰܘܪܐ ܘܐܝ ܚܘܰܪܬ݂ܐ ܟܳܡܰܚܟܷܢܘܰܐ ܥܰܡ ܚܕ݂ܳܕ݂ܶܐ ܒܘ ܢܰܘܠܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "qale / ṣucre",
                "prompt_serto": "ܩܰܠܶܐ / ܨܘܥܪܶܐ",
                "question_nl": "ruzie / beledigingen",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "Bu nawlo hawiwa qale w ṣucre bayn an noše.",
                        "serto": "ܒܘ ܢܰܘܠܐ ܗܰܘܝܘܰܐ ܩܰܠܶܐ ܘܨܘܥܪܶܐ ܒܰܝܢ ܐܰܢ ܢܳܫܶܐ.",
                    }
                ],
            },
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
            {
                "prompt_lat": "b) Cal u darbo du nawlo kiban moṭina lë ḥḏoḏe.",
                "prompt_serto": "ܒ: ܥܰܠ ܐܘ ܕܰܪܒܐ ܕܘ ܢܰܘܠܐ ܟܝܒܰܢ ܡܳܛܝܢܰܐ ܠܷܚܕ݂ܳܕ݂ܶܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Ontkennend",
                        "latin": "Cal u darbo du nawlo layban moṭina lë ḥḏoḏe.",
                        "serto": "ܥܰܠ ܐܘ ܕܰܪܒܐ ܕܘ ܢܰܘܠܐ ܠܰܝܒܰܢ ܡܳܛܝܢܰܐ ܠܷܚܕ݂ܳܕ݂ܶܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "c) Bu täläfon këppe ḥozën kul ṭebo d koṯe bu nawlo.",
                "prompt_serto": "ܓ: ܒܘ ܬܱܠܱܦܳܢ ܟܷܦ݁ܦ݁ܶܗ ܚܳܙܷܢ ܟܘܠ ܛܶܒܐ ܕܟܳܐܬ݂ܶܐ ܒܘ ܢܰܘܠܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Ontkennend",
                        "latin": "Bu täläfon laybe ḥozën kul ṭebo d koṯe bu nawlo.",
                        "serto": "ܒܘ ܬܱܠܱܦܳܢ ܠܰܝܒܶܗ ܚܳܙܷܢ ܟܘܠ ܛܶܒܐ ܕܟܳܐܬ݂ܶܐ ܒܘ ܢܰܘܠܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "d) An noše kocayši raḥuqe me ḥḏoḏe w disa këtte asiruṯo cam ḥḏoḏe.",
                "prompt_serto": "ܕ: ܐܰܢ ܢܳܫܶܐ ܟܳܥܰܝܫܝ ܪܰܚܘܩܶܐ ܡܶܐ ܚܕ݂ܳܕ݂ܶܐ ܘܕܝܣܰܐ ܟܷܬܬܶܗ ܐܰܣܝܪܘܬ݂ܐ ܥܰܡ ܚܕ݂ܳܕ݂ܶܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Ontkennend",
                        "latin": "An noše lo kocayši raḥuqe me ḥḏoḏe w laytte asiruṯo cam ḥḏoḏe.",
                        "serto": "ܐܰܢ ܢܳܫܶܐ ܠܐ ܟܳܥܰܝܫܝ ܪܰܚܘܩܶܐ ܡܶܐ ܚܕ݂ܳܕ݂ܶܐ ܘܠܰܝܬܬܶܗ ܐܰܣܝܪܘܬ݂ܐ ܥܰܡ ܚܕ݂ܳܕ݂ܶܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "e) Tḥumo lu yulfono bu nawlo layt.",
                "prompt_serto": "ܗ: ܬܚܘܡܐ ܠܘ ܝܘܠܦܳܢܐ ܒܘ ܢܰܘܠܐ ܠܰܝܬ.",
                "answer_fields": [
                    {
                        "label_nl": "Bevestigend",
                        "latin": "Tḥumo lu yulfono bu nawlo kit.",
                        "serto": "ܬܚܘܡܐ ܠܘ ܝܘܠܦܳܢܐ ܒܘ ܢܰܘܠܐ ܟܝܬ.",
                    }
                ],
            },
            {
                "prompt_lat": "f) Aṭ ṭebe d komëfrosi bu nawlo kul naqla triṣe ne.",
                "prompt_serto": "ܘ: ܐܰܛ ܛܶܒܶܐ ܕܟܳܡܷܦܪܳܣܝ ܒܘ ܢܰܘܠܐ ܟܘܠ ܢܰܩܠܰܐ ܬܪܝܨܶܐ ܢܶܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Ontkennend",
                        "latin": "Aṭ ṭebe d komëfrosi bu nawlo lo kul naqla triṣe ne (latne triṣe).",
                        "serto": "ܐܰܛ ܛܶܒܶܐ ܕܟܳܡܷܦܪܳܣܝ ܒܘ ܢܰܘܠܐ ܠܰܬܢܶܐ ܬܪܝܨܶܐ.",
                    }
                ],
            },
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
            {
                "prompt_lat": "a) koṯe noše l harke w këzzën kofayti l Amerika",
                "prompt_serto": "ܐ: ܟܳܐܬ݂ܶܐ ܢܳܫܶܐ ܠܗܰܪܟܶܐ ܘܟܷܐܙܙܷܢ ܟܳܦܰܝܬܝ ܠܐܰܡܶܪܝܟܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "aṯi noše l harke w azzën fayiti l Amerika",
                        "serto": "ܐܰܬ݂ܝ ܢܳܫܶܐ ܠܗܰܪܟܶܐ ܘܐܰܙܙܷܢ ܦܰܝـܝܬܝ ܠܐܰܡܶܪܝܟܰܐ",
                    }
                ],
            },
            {
                "prompt_lat": "b) aḥna ste qay lo këzzano",
                "prompt_serto": "ܒ: ܐܰܚܢܰܐ ܣܬܶܐ ܩܰܝ ܠܐ ܟܷܐܙܙܰܢܐ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "aḥna ste qay lo azzan",
                        "serto": "ܐܰܚܢܰܐ ܣܬܶܐ ܩܰܝ ܠܐ ܐܰܙܙܰܢ",
                    }
                ],
            },
            {
                "prompt_lat": "c) gëd cawdina šato",
                "prompt_serto": "ܓ: ܓܷܕ ܥܰܘܕܝܢܰܐ ܫܰܬܐ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd", "latin": "cawidan šato", "serto": "ܥܰܘܝܕܰܢ ܫܰܬܐ"}
                ],
            },
            {
                "prompt_lat": "d) gëd quṭli aḥna ste",
                "prompt_serto": "ܕ: ܓܷܕ ܩܘܛܠܝ ܐܰܚܢܰܐ ܣܬܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "qṭille aḥna ste",
                        "serto": "ܩܛܝܠܠܶܗ ܐܰܚܢܰܐ ܣܬܶܐ",
                    }
                ],
            },
            {
                "prompt_lat": "e) I kaččëke lo komarfinala, hani kmo ëšne kosayminala b more",
                "prompt_serto": "ܗ: ܐܝ ܟܰܫ̰ܫ̰ܷܟܶܐ ܠܐ ܟܳܡܰܪܦܝܢܰܠܰܗ، ܗܰܢܝ ܟܡܳܐ ܐܷܫܢܶܐ ܟܳܣܰܝܡܝܢܰܠܰܗ ܒܡܳܪܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "I kaččëke lo marfalan, hani kmo ëšne sëmlanla b more",
                        "serto": "ܐܝ ܟܰܫ̰ܫ̰ܷܟܶܐ ܠܐ ܡܰܪܦܰܠܰܢ، ܗܰܢܝ ܟܡܳܐ ܐܷܫܢܶܐ ܣܷܡܠܰܢܠܰܗ ܒܡܳܪܶܐ",
                    }
                ],
            },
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
            {
                "prompt_lat": "i kaččëkayḏe",
                "prompt_serto": "ܐܝ ܟܰܫ̰ܫ̰ܷܟܰܝܕ݂ܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Losse bezitsvorm",
                        "latin": "i kaččëke diḏe",
                        "serto": "ܐܝ ܟܰܫ̰ܫ̰ܷܟܶܐ ܕܝܕ݂ܶܗ",
                        "note_nl": "zijn meisje / dochter",
                    }
                ],
            },
            {
                "prompt_lat": "an nošayḏi",
                "prompt_serto": "ܐܰܢ ܢܳܫܰܝܕ݂ܝ",
                "answer_fields": [
                    {
                        "label_nl": "Losse bezitsvorm",
                        "latin": "an noše diḏi",
                        "serto": "ܐܰܢ ܢܳܫܶܐ ܕܝܕ݂ܝ",
                        "note_nl": "mijn familieleden / mensen",
                    }
                ],
            },
            {
                "prompt_lat": "aḥ ḥawronayḏe",
                "prompt_serto": "ܐܰܚ ܚܰܘܪܳܢܰܝܕ݂ܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Losse bezitsvorm",
                        "latin": "aḥ ḥawrone diḏe",
                        "serto": "ܐܰܚ ܚܰܘܪܳܢܶܐ ܕܝܕ݂ܶܗ",
                        "note_nl": "zijn vrienden",
                    }
                ],
            },
            {
                "prompt_lat": "ac caylayḏan",
                "prompt_serto": "ܐܰܥ ܥܰܝܠܰܝܕ݂ܰܢ",
                "answer_fields": [
                    {
                        "label_nl": "Losse bezitsvorm",
                        "latin": "ac cayla diḏan",
                        "serto": "ܐܰܥ ܥܰܝܠܰܐ ܕܝܕ݂ܰܢ",
                        "note_nl": "ons gezin",
                    }
                ],
            },
            {
                "prompt_lat": "i aṯtayḏux",
                "prompt_serto": "ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܘܟ݂",
                "answer_fields": [
                    {
                        "label_nl": "Losse bezitsvorm",
                        "latin": "i aṯto diḏux",
                        "serto": "ܐܝ ܐܰܬ݂ܬܐ ܕܝܕ݂ܘܟ݂",
                        "note_nl": "jouw vrouw",
                    }
                ],
            },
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
            {
                "prompt_lat": "b) gëd mqafina",
                "prompt_serto": "ܒ: ܓܷܕ ܡܩܰܦܝܢܰܐ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "mqafelan",
                        "serto": "ܡܩܰܦܶܠܰܢ",
                        "note_nl": "wij verzamelden",
                    }
                ],
            },
            {
                "prompt_lat": "c) gëd mëblinale",
                "prompt_serto": "ܓ: ܓܷܕ ܡܷܒܠܝܢܰܠܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "mubëllanle",
                        "serto": "ܡܘܒܷܠܠܰܢܠܶܗ",
                        "note_nl": "wij brachten hem",
                    }
                ],
            },
            {
                "prompt_lat": "d) gëd obalxu",
                "prompt_serto": "ܕ: ܓܷܕ ܐܳܒܰܠܟ݂ܘ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "hulelxu",
                        "serto": "ܗܘܠܶܠܟ݂ܘ",
                        "note_nl": "hij gaf jullie",
                    }
                ],
            },
            {
                "prompt_lat": "e) gëd ṭorinanne",
                "prompt_serto": "ܗ: ܓܷܕ ܛܳܪܝܢܰܢܢܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "ṭrelanne",
                        "serto": "ܛܪܶܠܰܢܢܶܗ",
                        "note_nl": "wij lieten hen achter",
                    }
                ],
            },
            {
                "prompt_lat": "f) gëd mcaynilan",
                "prompt_serto": "ܘ: ܓܷܕ ܡܥܰܝܢܝܠܰܢ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd",
                        "latin": "mcayanne lan",
                        "serto": "ܡܥܰܝܰܢܢܶܗ ܠܰܢ",
                        "note_nl": "zij hielpen ons",
                    }
                ],
            },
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
}
