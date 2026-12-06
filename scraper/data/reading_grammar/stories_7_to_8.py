"""Grammar exercise enrichment specs for Qeryono stories 3.7 and 3.8."""

from __future__ import annotations

from typing import Any

GRAMMAR_SPECS_7_TO_8: dict[str, dict[str, Any]] = {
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
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Yatëwto wayno bu ṭelolo di dawmo du baluṭo",
                        "serto": "ܝܰܬܷܘܬܐ ܘܰܝܢܐ ܒܘ ܛܶܠܳܠܐ ܕܝ ܕܰܘܡܐ ܕܘ ܒܰܠܘܛܐ",
                    }
                ],
            },
            {
                "prompt_lat": "c) Mi zucṯo bdeli d marcalno",
                "prompt_serto": "ܓ: ܡܝ ܙܘܥܬ݂ܐ ܒܕܶܠܝ ܕܡܰܪܥܰܠܢܐ",
                "question_nl": "Van angst begon ik te beven.",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Mi zucṯo bdeli d maraclono",
                        "serto": "ܡܝ ܙܘܥܬ݂ܐ ܒܕܶܠܝ ܕܡܰܪܰܥܠܳܢܐ",
                    }
                ],
            },
            {
                "prompt_lat": "d) Ono laḏëcno mën samno tamo",
                "prompt_serto": "ܕ: ܐܳܢܐ ܠܐܰܕ݂ܷܥܢܐ ܡܷܢ ܣܰܡܢܐ ܬܰܡܐ",
                "question_nl": "Ik wist niet wat ik daar moest doen.",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Ono laḏcono mën saymono tamo",
                        "serto": "ܐܳܢܐ ܠܐܰܕ݂ܥܳܢܐ ܡܷܢ ܣܰܝܡܳܢܐ ܬܰܡܐ",
                    }
                ],
            },
            {
                "prompt_lat": "e) Qayëmno d moḥeno l Šamcën",
                "prompt_serto": "ܗ: ܩܰܝܷܡܢܐ ܕܡܳܚܶܢܐ ܠܫܰܡܥܷܢ",
                "question_nl": "Ik sta op om Šamcën te slaan.",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Qaymono d mëḥyono l Šamcën",
                        "serto": "ܩܰܝܡܳܢܐ ܕܡܷܚܝܳܢܐ ܠܫܰܡܥܷܢ",
                    }
                ],
            },
            {
                "prompt_lat": "f) Abëcno d qoyamno elo lo qadërno",
                "prompt_serto": "ܘ: ܐܰܒܷܥܢܐ ܕܩܳܝܰܡܢܐ ܐܶܠܐ ܠܐ ܩܰܕܷܪܢܐ",
                "question_nl": "Ik wilde opstaan, maar ik kon niet.",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Abicono d qaymono elo lo qadrono",
                        "serto": "ܐܰܒܝܥܳܢܐ ܕܩܰܝܡܳܢܐ ܐܶܠܐ ܠܐ ܩܰܕܪܳܢܐ",
                    }
                ],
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
                {
                    "label_nl": "Tijd",
                    "latin": "zabno d ucdo (tegenwoordige tijd)",
                    "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ",
                },
                {
                    "label_nl": "Persoon",
                    "latin": "3e pers. m. ev. + objectssuffix 3e pers. m. ev. (-le)",
                    "serto": "ܦܰܪܨܘܦܐ ܬܠܝܬ݂ܳܝܐ ܚܕ݂ܳܢܳܝܐ ܓܰܘܪܳܢܳܝܐ",
                },
            ],
            "explanation_nl": "Kijk naar het prefix ('ko-'), de stamvorm ('moḥe' of 'mḥe'), de tijdsmaker ('-wa') en het persoonsachtervoegsel.",
        },
        "items": [
            {
                "prompt_lat": "b) mḥeli iḏi b...",
                "prompt_serto": "ܒ: ܡܚܶܠܝ ܐܝܕ݂ܝ ܒ",
                "answer_fields": [
                    {
                        "label_nl": "Analyse",
                        "latin": "verleden tijd (zabno d šafëc), 1e pers. ev. (-li)",
                        "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ، ܦܰܪܨܘܦܐ ܩܰܡܳܝܐ",
                        "note_nl": "ik sloeg / tikte met mijn hand op",
                    }
                ],
            },
            {
                "prompt_lat": "c) mḥewayle ġäläbe",
                "prompt_serto": "ܓ: ܡܚܶܘܰܝܠܶܗ ܓ݂ܱܠܱܒܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Analyse",
                        "latin": "voltooid verleden tijd (zabno d šafëcwa), 3e pers. m. ev. (-wayle)",
                        "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥܘܰܐ، ܦܰܪܨܘܦܐ ܬܠܝܬ݂ܳܝܐ",
                        "note_nl": "hij had hard geslagen",
                    }
                ],
            },
            {
                "prompt_lat": "d) u zlam dë mḥeleli",
                "prompt_serto": "ܕ: ܐܘ ܙܠܰܐܡ ܕܷܡܚܶܠܶܠܝ",
                "answer_fields": [
                    {
                        "label_nl": "Analyse",
                        "latin": "verleden tijd (zabno d šafëc), 3e pers. m. ev. (-le) + objectssuffix 1e pers. ev. (-li)",
                        "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ + ܢܰܩܝܦܐ ܚܳܫܘܫܳܝܐ",
                        "note_nl": "de man die mij sloeg",
                    }
                ],
            },
            {
                "prompt_lat": "e) bdele d moḥe",
                "prompt_serto": "ܗ: ܒܕܶܠܶܗ ܕܡܳܚܶܐ",
                "answer_fields": [
                    {
                        "label_nl": "Analyse",
                        "latin": "conjunctief / onvoltooid (na 'd-'), 3e pers. m. ev.",
                        "serto": "ܕ + ܡܳܚܶܐ",
                        "note_nl": "hij begon te slaan",
                    }
                ],
            },
            {
                "prompt_lat": "f) qayëmno d moḥeno",
                "prompt_serto": "ܘ: ܩܰܝܷܡܢܐ ܕܡܳܚܶܢܐ",
                "answer_fields": [
                    {
                        "label_nl": "Analyse",
                        "latin": "conjunctief / onvoltooid (na 'd-'), 1e pers. m. ev. (-no)",
                        "serto": "ܕ + ܡܳܚܶܢܐ",
                        "note_nl": "ik sta op om te slaan",
                    }
                ],
            },
            {
                "prompt_lat": "g) moḥewayli",
                "prompt_serto": "ܙ: ܡܳܚܶܘܰܝܠܝ",
                "answer_fields": [
                    {
                        "label_nl": "Analyse",
                        "latin": "onvoltooid verleden tijd (met -wa), 3e pers. m. ev. + objectssuffix 1e pers. ev. (-li)",
                        "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ + -ܠܝ",
                        "note_nl": "hij sloeg mij steeds",
                    }
                ],
            },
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
            {
                "prompt_lat": "lëdciwayna",
                "prompt_serto": "ܠܐܷܕ݂ܥܝܘܰܝܢܰܐ",
                "answer_fields": [
                    {"label_nl": "Gesplitst", "latin": "lo ëḏciwayna", "serto": "ܠܐ ܐܷܕ݂ܥܝܘܰܝܢܰܐ"},
                    {"label_nl": "Wortel", "latin": "yḏc", "serto": "ܝܕ݂ܥ"},
                ],
            },
            {
                "prompt_lat": "lawina",
                "prompt_serto": "ܠܰܘܝܢܰܐ",
                "answer_fields": [
                    {"label_nl": "Gesplitst", "latin": "lo hawina", "serto": "ܠܐ ܗܰܘܝܢܰܐ"},
                    {"label_nl": "Wortel", "latin": "hwy", "serto": "ܗܘܝ"},
                ],
            },
            {
                "prompt_lat": "lëmmitu",
                "prompt_serto": "ܠܐܷܡܡܝܬܘ",
                "answer_fields": [
                    {"label_nl": "Gesplitst", "latin": "lo ëmmitu", "serto": "ܠܐ ܐܷܡܡܝܬܘ"},
                    {"label_nl": "Wortel", "latin": "ʾmr", "serto": "ܐܡܪ"},
                ],
            },
            {
                "prompt_lat": "lule",
                "prompt_serto": "ܠܘܠܶܗ",
                "answer_fields": [
                    {"label_nl": "Gesplitst", "latin": "lo hule", "serto": "ܠܐ ܗܘܠܶܗ"},
                    {"label_nl": "Wortel", "latin": "yhb", "serto": "ܝܗܒ"},
                ],
            },
            {
                "prompt_lat": "laṯënwa",
                "prompt_serto": "ܠܰܐܬ݂ܷܢܘܰܐ",
                "answer_fields": [
                    {"label_nl": "Gesplitst", "latin": "lo aṯënwa", "serto": "ܠܐ ܐܰܬ݂ܷܢܘܰܐ"},
                    {"label_nl": "Wortel", "latin": "ʾty", "serto": "ܐܬܝ"},
                ],
            },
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
            {
                "prompt_lat": "zayciwayna",
                "prompt_serto": "ܙܰܝܥܝܘܰܝܢܰܐ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd", "latin": "zayicina", "serto": "ܙܰܝـܝܥܝܢܰܐ"},
                    {"label_nl": "Tegenwoordige tijd", "latin": "kozaycina", "serto": "ܟܳܙܰܝܥܝܢܰܐ"},
                ],
            },
            {
                "prompt_lat": "qoyamwayno",
                "prompt_serto": "ܩܳܝܰܡܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd", "latin": "qayëmno", "serto": "ܩܰܝܷܡܢܐ"},
                    {"label_nl": "Tegenwoordige tijd", "latin": "koqoyamno", "serto": "ܟܳܩܳܝܰܡܢܐ"},
                ],
            },
            {
                "prompt_lat": "maḥatwayno",
                "prompt_serto": "ܡܰܚܰܬܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd", "latin": "maḥatli", "serto": "ܡܰܚܰܬܠܝ"},
                    {"label_nl": "Tegenwoordige tijd", "latin": "komaḥatno", "serto": "ܟܳܡܰܚܰܬܢܐ"},
                ],
            },
            {
                "prompt_lat": "ḥonaqwayne",
                "prompt_serto": "ܚܳܢܰܩܘܰܝܢܶܗ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd", "latin": "ḥnaqle", "serto": "ܚܢܰܩܠܶܗ"},
                    {"label_nl": "Tegenwoordige tijd", "latin": "koḥonaqle", "serto": "ܟܳܚܳܢܰܩܠܶܗ"},
                ],
            },
            {
                "prompt_lat": "cajëzwayno",
                "prompt_serto": "ܥܰܔܷܙܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd", "latin": "cajëzno", "serto": "ܥܰܔܷܙܢܐ"},
                    {"label_nl": "Tegenwoordige tijd", "latin": "kocajëzno", "serto": "ܟܳܥܰܔܷܙܢܐ"},
                ],
            },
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
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hënne)",
                        "latin": "Hënne bu zabnawo clayme d arbacsar w ḥamšacsar ëšne wayne w lëḏciwayne d kit qonuno mede ste d komakle ḥa mu mazlo du ṭuro d Badëbbe bay yawmanëk.",
                        "serto": "ܗܷܢܢܶܗ ܒܘ ܙܰܒܢܰܘܐ ܥܠܰܝܡܶܐ ܕܐܰܪܒܰܥܣܰܪ ܘܚܰܡܫܰܥܣܰܪ ܐܷܫܢܶܐ ܘܰܝܢܶܗ ܘܠܐܷܕ݂ܥܝܘܰܝܢܶܗ ܕܟܝܬ ܩܳܢܘܢܐ ܡܶܕܶܐ ܣܬܶܐ ܕܟܳܡܰܟܠܶܐ ܚܰܐ ܡܘ ܡܰܙܠܐ ܕܘ ܛܘܪܐ ܕܒܰܕܷܒܒܶܐ ܒܰܝ ܝܰܘܡܰܢܷܟ.",
                    }
                ],
            },
            {
                "prompt_lat": "Aḥna yatiwe bu šalwo w komarcina u säwalayḏan, ḥzelan qariwo elan qotikat sxire du muklo mḥalqe tamo.",
                "prompt_serto": "ܐܰܚܢܰܐ ܝܰܬܝܘܶܐ ܒܘ ܫܰܠܘܐ ܘܟܳܡܰܪܥܝܢܰܐ ܐܘ ܣܱܘܰܠܰܝܕ݂ܰܢ، ܚܙܶܠܰܢ ܩܰܪܝܘܐ ܐܶܠܰܢ ܩܳܬܝܟܰܬ ܣܟ݂ܝܪܶܐ ܕܘ ܡܘܟܠܐ ܡܚܰܠܩܶܐ ܬܰܡܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hënne)",
                        "latin": "Hënne yatiwe bu šalwo w komarcën u säwalayye, ḥzalle qariwo alayye qotikat sxire du muklo mḥalqe tamo.",
                        "serto": "ܗܷܢܢܶܗ ܝܰܬܝܘܶܐ ܒܘ ܫܰܠܘܐ ܘܟܳܡܰܪܥܷܢ ܐܘ ܣܱܘܰܠܰܝـܝܶܗ، ܚܙܰܠܠܶܗ ܩܰܪܝܘܐ ܐܰܠܰܝـܝܶܗ ܩܳܬܝܟܰܬ ܣܟ݂ܝܪܶܐ ܕܘ ܡܘܟܠܐ ܡܚܰܠܩܶܐ ܬܰܡܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "Azzan gabayye w ḥërlan d kalën kulle sxire, w ḥaṯe ne. Cal d azzawayna lu maktab ëḏciwayna d qorina w këṯwina.",
                "prompt_serto": "ܐܰܙܙܰܢܐ ܓܰܒܰܝـܝܶܗ ܘܚܷܪܠܰܢ ܕܟܰܠܷܢ ܟܘܠܠܶܗ ܣܟ݂ܝܪܶܐ ܘܚܰܬ݂ܶܐ ܢܶܐ. ܥܰܠ ܕܐܰܙܙܰܘܰܝܢܰܐ ܠܘ ܡܰܟܬܰܒ ܐܷܕ݂ܥܝܘܰܝܢܰܐ ܕܩܳܪܝܢܰܐ ܘܟܷܬ݂ܘܝܢܰܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hënne)",
                        "latin": "Azzën gabayye w ḥërre d kalën kulle sxire, w ḥaṯe ne. Cal d azzawayne lu maktab ëḏciwayne d qorën w këṯwi.",
                        "serto": "ܐܰܙܙܷܢ ܓܰܒܰܝـܝܶܗ ܘܚܷܪܪܶܗ ܕܟܰܠܷܢ ܟܘܠܠܶܗ ܣܟ݂ܝܪܶܐ ܘܚܰܬ݂ܶܐ ܢܶܐ. ܥܰܠ ܕܐܰܙܙܰܘܰܝܢܶܗ ܠܘ ܡܰܟܬܰܒ ܐܷܕ݂ܥܝܘܰܝܢܶܗ ܕܩܳܪܷܢ ܘܟܷܬ݂ܘܝ.",
                    }
                ],
            },
            {
                "prompt_lat": "Ḥërlan cal i kṯawto d këtyo aclayye w aḏicina d kiban uxlinanne. Mlelan at turayḏan manne w xilan u mede d fayëš.",
                "prompt_serto": "ܚܷܪܠܰܢ ܥܰܠ ܐܝ ܟܬ݂ܰܘܬܐ ܕܟܷܬܝܐ ܐܰܥܠܰܝـܝܶܗ ܘܐܰܕ݂ܝܥܝܢܰܐ ܕܟܝܒܰܢ ܐܘܟ݂ܠܝܢܰܢܢܶܗ. ܡܠܶܠܰܢ ܐܰܬ ܬܘܪܰܝܕ݂ܰܢ ܡܰܢܢܶܗ ܘܟ݂ܝܠܰܢ ܐܘ ܡܶܕܶܐ ܕܦܰܝܷܫ.",
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hënne)",
                        "latin": "Ḥërre cal i kṯawto d këtyo aclayye w aḏici d kibbe uxlinne. Mlelle at turayye manne w xille u mede d fayëš.",
                        "serto": "ܚܷܪܪܶܗ ܥܰܠ ܐܝ ܟܬ݂ܰܘܬܐ ܕܟܷܬܝܐ ܐܰܥܠܰܝـܝܶܗ ܘܐܰܕ݂ܝܥܝ ܕܟܝܒܒܶܗ ܐܘܟ݂ܠܝܢܢܶܗ. ܡܠܶܠܠܶܗ ܐܰܬ ܬܘܪܰܝـܝܶܗ ܡܰܢܢܶܗ ܘܟ݂ܝܠܠܶܗ ܐܘ ܡܶܕܶܐ ܕܦܰܝܷܫ.",
                    }
                ],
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
            {
                "prompt_lat": "aṯi",
                "prompt_serto": "ܐܰܬ݂ܝ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "tux / tax", "serto": "ܬܘܟ݂ / ܬܰܟ݂"},
                    {"label_nl": "Meervoud", "latin": "tuxu", "serto": "ܬܘܟ݂ܘ"},
                ],
            },
            {
                "prompt_lat": "ḥzalle",
                "prompt_serto": "ܚܙܰܠܠܶܗ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "ḥzay", "serto": "ܚܙܰܝ"},
                    {"label_nl": "Meervoud", "latin": "ḥzaw", "serto": "ܚܙܰܘ"},
                ],
            },
            {
                "prompt_lat": "daciri",
                "prompt_serto": "ܕܰܥܝܪܝ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "dcar", "serto": "ܕܥܰܪ"},
                    {"label_nl": "Meervoud", "latin": "dcaru", "serto": "ܕܥܰܪܘ"},
                ],
            },
            {
                "prompt_lat": "mšabaḥle",
                "prompt_serto": "ܡܫܰܒܰܚܠܶܗ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "mšabaḥ", "serto": "ܡܫܰܒܰܚ"},
                    {"label_nl": "Meervoud", "latin": "mšabḥu", "serto": "ܡܫܰܒܚܘ"},
                ],
            },
            {
                "prompt_lat": "komakarxënne",
                "prompt_serto": "ܟܳܡܰܟܰܪܟ݂ܷܢܢܶܗ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud", "latin": "makrax", "serto": "ܡܰܟܪܰܟ݂"},
                    {"label_nl": "Meervoud", "latin": "makarxu", "serto": "ܡܰܟܰܪܟ݂ܘ"},
                ],
            },
            {
                "prompt_lat": "komitawmarla",
                "prompt_serto": "ܟܳܡܝܬܰܘܡܰܪܠܰܗ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud (actief)", "latin": "ëmar", "serto": "ܐܷܡܰܪ"},
                    {"label_nl": "Meervoud (actief)", "latin": "ëmaru", "serto": "ܐܷܡܰܪܘ"},
                ],
            },
            {
                "prompt_lat": "komiḏoco",
                "prompt_serto": "ܟܳܡܝܕ݂ܳܥܐ",
                "answer_fields": [
                    {"label_nl": "Enkelvoud (actief)", "latin": "ëḏac", "serto": "ܐܷܕ݂ܰܥ"},
                    {"label_nl": "Meervoud (actief)", "latin": "ëḏacu", "serto": "ܐܷܕ݂ܰܥܘ"},
                ],
            },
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
            {
                "prompt_lat": "šafërto (mooi)",
                "prompt_serto": "ܫܰܦܷܪܬܐ",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord + wortel",
                        "latin": "šofar / šafër (špr)",
                        "serto": "ܫܳܦܰܪ / ܫܰܦܷܪ",
                        "note_nl": "mooi zijn / behagen",
                    }
                ],
            },
            {
                "prompt_lat": "raḥuqto (ver)",
                "prompt_serto": "ܪܰܚܘܩܬܐ",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord + wortel",
                        "latin": "roḥaq / raḥëq (rḥq)",
                        "serto": "ܪܳܚܰܩ / ܪܰܚܷܩ",
                        "note_nl": "zich verwijderen",
                    }
                ],
            },
            {
                "prompt_lat": "frëšṯo (bijzonder)",
                "prompt_serto": "ܦܪܷܫܬ݂ܐ",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord + wortel",
                        "latin": "foraš / frëšle (prš)",
                        "serto": "ܦܳܪܰܫ / ܦܪܷܫܠܶܗ",
                        "note_nl": "onderscheiden / scheiden",
                    }
                ],
            },
            {
                "prompt_lat": "xliṯo (leeg)",
                "prompt_serto": "ܟ݂ܠܝܬ݂ܐ",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord + wortel",
                        "latin": "xole / xali (xly)",
                        "serto": "ܟ݂ܳܠܶܐ / ܟ݂ܰܠܝ",
                        "note_nl": "leeg worden",
                    }
                ],
            },
            {
                "prompt_lat": "sxërto (gesloten)",
                "prompt_serto": "ܣܟ݂ܷܪܬܐ",
                "answer_fields": [
                    {
                        "label_nl": "Werkwoord + wortel",
                        "latin": "soxar / sxërle (sxr)",
                        "serto": "ܣܳܟ݂ܰܪ / ܣܟ݂ܷܪܠܶܗ",
                        "note_nl": "sluiten",
                    }
                ],
            },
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
                {
                    "label_nl": "Tijd",
                    "latin": "zabno d ucdo (tegenwoordige tijd)",
                    "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ",
                },
                {
                    "label_nl": "Persoon + suffix",
                    "latin": "hënne + objectssuffix -ne (hen)",
                    "serto": "ܗܷܢܢܶܗ + -ܢܶܗ",
                },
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
                    {
                        "label_nl": "Tijd",
                        "latin": "zabno d ucdo (tegenwoordige tijd)",
                        "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ",
                    },
                    {
                        "label_nl": "Persoon + suffix",
                        "latin": "hënne + -ne (zij geven hen)",
                        "serto": "ܗܷܢܢܶܗ + -ܢܶܗ",
                    },
                ],
            },
            {
                "prompt_lat": "c) komitawmarla",
                "prompt_serto": "ܓ: ܟܳܡܝܬܰܘܡܰܪܠܰܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "ʾmr", "serto": "ܐܡܪ"},
                    {"label_nl": "Stamvorm", "latin": "I passief (Im)", "serto": "I ܚܳܫܘܫܳܝܐ"},
                    {
                        "label_nl": "Tijd",
                        "latin": "zabno d ucdo (tegenwoordige tijd)",
                        "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ",
                    },
                    {
                        "label_nl": "Persoon + suffix",
                        "latin": "onpersoonlijk + -la (zij wordt genoemd)",
                        "serto": "-ܠܰܗ",
                    },
                ],
            },
            {
                "prompt_lat": "d) macamralle",
                "prompt_serto": "ܕ: ܡܰܥܰܡܪܰܠܠܶܗ",
                "answer_fields": [
                    {"label_nl": "Wortel", "latin": "cmr", "serto": "ܥܡܪ"},
                    {"label_nl": "Stamvorm", "latin": "III", "serto": "III"},
                    {
                        "label_nl": "Tijd",
                        "latin": "zabno d šafëc (verleden tijd)",
                        "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ",
                    },
                    {
                        "label_nl": "Persoon + suffix",
                        "latin": "hënne (zij hebben haar opgebouwd)",
                        "serto": "ܗܷܢܢܶܗ",
                    },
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
            {
                "prompt_lat": "iḏacṯo / iḏico (kennis / bekend)",
                "prompt_serto": "ܐܝܕ݂ܰܥܬ݂ܐ / ܐܝܕ݂ܝܥܐ",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "I dayro gëd howyo iḏëcto bi iḏacṯayḏa.",
                        "serto": "ܐܝ ܕܰܝܪܐ ܓܷܕ ܗܳܘܝܐ ܐܝܕ݂ܷܥܬܐ ܒܝ ܐܝܕ݂ܰܥܬ݂ܰܝܕ݂ܰܗ.",
                    }
                ],
            },
            {
                "prompt_lat": "mcadronuṯo / mcadrono (hulp / helper)",
                "prompt_serto": "ܡܥܰܕܪܳܢܘܬ݂ܐ / ܡܥܰܕܪܳܢܐ",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U mcadrono gëd obe mcadronuṯo li dayro.",
                        "serto": "ܐܘ ܡܥܰܕܪܳܢܐ ܓܷܕ ܐܳܒܶܐ ܡܥܰܕܪܳܢܘܬ݂ܐ ܠܝ ܕܰܝܪܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "rišonuṯo / rišono (leiding / leider)",
                "prompt_serto": "ܪܝܫܳܢܘܬ݂ܐ / ܪܝܫܳܢܐ",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U rišono gëd mšare i rišonuṯo bi šato d oṯyo.",
                        "serto": "ܐܘ ܪܝܫܳܢܐ ܓܷܕ ܡܫܰܪܶܐ ܐܝ ܪܝܫܳܢܘܬ݂ܐ ܒܝ ܫܰܬܐ ܕܐܳܬ݂ܝܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "ḥasyuṯo / ḥasyo (bisdom / bisschop)",
                "prompt_serto": "ܚܰܣܝܘܬ݂ܐ / ܚܰܣܝܐ",
                "answer_fields": [
                    {
                        "label_nl": "Voorbeeldzin",
                        "latin": "U ḥasyo gëd oṯe mi ḥasyuṯo lu qurobo.",
                        "serto": "ܐܘ ܚܰܣܝܐ ܓܷܕ ܐܳܬ݂ܶܐ ܡܝ ܚܰܣܝܘܬ݂ܐ ܠܘ ܩܘܪܳܒܐ.",
                    }
                ],
            },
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
}
