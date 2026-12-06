"""Grammar exercise enrichment specs for Qeryono stories 3.9 and 3.10."""

from __future__ import annotations

from typing import Any

GRAMMAR_SPECS_9_TO_10: dict[str, dict[str, Any]] = {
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
            {
                "prompt_lat": "b) fotaḥ (openen)",
                "prompt_serto": "ܒ: ܦܳܬܰܚ",
                "answer_fields": [
                    {"label_nl": "Onvoltooid passief", "latin": "mëftaḥ", "serto": "ܡܷܦܬܰܚ"},
                    {"label_nl": "Verleden tijd passief", "latin": "ftiḥ", "serto": "ܦܬܝܚ"},
                ],
            },
            {
                "prompt_lat": "c) fërsiwa (verspreiden)",
                "prompt_serto": "ܓ: ܦܷܪܣܝܘܰܐ",
                "answer_fields": [
                    {"label_nl": "Verleden tijd passief", "latin": "frisiwa", "serto": "ܦܪܝܣܝܘܰܐ"},
                    {
                        "label_nl": "Toekomst verleden passief",
                        "latin": "gëd mëfrosiwa",
                        "serto": "ܓܷܕ ܡܷܦܪܳܣܝܘܰܐ",
                    },
                ],
            },
            {
                "prompt_lat": "d) mfatašše (onderzoeken)",
                "prompt_serto": "ܕ: ܡܦܰܬܰܫܫܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Tegenwoordige tijd passief",
                        "latin": "komëftaš",
                        "serto": "ܟܳܡܷܦܬܰܫ",
                    },
                    {
                        "label_nl": "Verleden tijd passief",
                        "latin": "mfaṭaš / mifataš",
                        "serto": "ܡܝܦܰܬܰܫ",
                    },
                ],
            },
            {
                "prompt_lat": "e) kombaḥan (analyseren)",
                "prompt_serto": "ܗ: ܟܳܡܒܰܚܰܢ",
                "answer_fields": [
                    {
                        "label_nl": "Verleden tijd passief (-wa)",
                        "latin": "mibaḥanwa",
                        "serto": "ܡܝܒܰܚܰܢܘܰܐ",
                    },
                    {
                        "label_nl": "Toekomende tijd passief",
                        "latin": "gëd mibaḥan",
                        "serto": "ܓܷܕ ܡܝܒܰܚܰܢ",
                    },
                ],
            },
            {
                "prompt_lat": "f) mšadarwalxu (sturen)",
                "prompt_serto": "ܘ: ܡܫܰܕܰܪܘܰܠܟ݂ܘ",
                "answer_fields": [
                    {
                        "label_nl": "Tegenwoordige tijd passief",
                        "latin": "komištadar",
                        "serto": "ܟܳܡܝܫܬܰܕܰܪ",
                    },
                    {"label_nl": "Verleden tijd passief", "latin": "mištadar", "serto": "ܡܝܫܬܰܕܰܪ"},
                ],
            },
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
                {
                    "label_nl": "Inwoners (noše)",
                    "latin": "Iṭaloyo, Iṭalayto, Iṭaloye",
                    "serto": "ܐܝܛܰܠܳܝܐ، ܐܝܛܰܠܰܝܬܐ، ܐܝܛܰܠܳܝܶܐ",
                },
            ],
            "explanation_nl": "Afleidingen voor talen en nationaliteiten gebruiken het achtervoegsel '-oyo' (m.), '-ayto' (vr.) en '-oye' (mv.).",
        },
        "items": [
            {
                "prompt_lat": "b) Fransa",
                "prompt_serto": "ܒ: ܦܪܰܢܣܰܐ",
                "answer_fields": [
                    {"label_nl": "Taal", "latin": "Fransoyo", "serto": "ܦܪܰܢܣܳܝܐ"},
                    {
                        "label_nl": "Inwoners",
                        "latin": "Fransoyo, Fransayto, Fransoye",
                        "serto": "ܦܪܰܢܣܳܝܐ، ܦܪܰܢܣܰܝܬܐ، ܦܪܰܢܣܳܝܶܐ",
                    },
                ],
            },
            {
                "prompt_lat": "c) u Swed",
                "prompt_serto": "ܓ: ܐܘ ܣܘܶܕ",
                "answer_fields": [
                    {"label_nl": "Taal", "latin": "Swedoyo", "serto": "ܣܘܶܕܳܝܐ"},
                    {
                        "label_nl": "Inwoners",
                        "latin": "Swedoyo, Swedayto, Swedoye",
                        "serto": "ܣܘܶܕܳܝܐ، ܣܘܶܕܰܝܬܐ، ܣܘܶܕܳܝܶܐ",
                    },
                ],
            },
            {
                "prompt_lat": "d) Almanya",
                "prompt_serto": "ܕ: ܐܰܠܡܰܢܝܰܐ",
                "answer_fields": [
                    {"label_nl": "Taal", "latin": "Almanoyo", "serto": "ܐܰܠܡܰܢܳܝܐ"},
                    {
                        "label_nl": "Inwoners",
                        "latin": "Almanoyo, Almanayto, Almanoye",
                        "serto": "ܐܰܠܡܰܢܳܝܐ، ܐܰܠܡܰܢܰܝܬܐ، ܐܰܠܡܰܢܳܝܶܐ",
                    },
                ],
            },
            {
                "prompt_lat": "e) Holanda",
                "prompt_serto": "ܗ: ܗܳܠܰܢܕܰܐ",
                "answer_fields": [
                    {"label_nl": "Taal", "latin": "Holandoyo", "serto": "ܗܳܠܰܢܕܳܝܐ"},
                    {
                        "label_nl": "Inwoners",
                        "latin": "Holandoyo, Holandayto, Holandoye",
                        "serto": "ܗܳܠܰܢܕܳܝܐ، ܗܳܠܰܢܕܰܝܬܐ، ܗܳܠܰܢܕܳܝܶܐ",
                    },
                ],
            },
            {
                "prompt_lat": "f) Amerika",
                "prompt_serto": "ܘ: ܐܰܡܶܪܝܟܰܐ",
                "answer_fields": [
                    {"label_nl": "Taal", "latin": "Ënglizoyo", "serto": "ܐܷܢܓܠܝܙܳܝܐ"},
                    {
                        "label_nl": "Inwoners",
                        "latin": "Amerikoyo, Amerikayto, Amerikoye",
                        "serto": "ܐܰܡܶܪܝܟܳܝܐ، ܐܰܡܶܪܝܟܰܝܬܐ، ܐܰܡܶܪܝܟܳܝܶܐ",
                    },
                ],
            },
            {
                "prompt_lat": "g) Briṭanya i rabṯo",
                "prompt_serto": "ܙ: ܒܪܝܛܰܢܝܰܐ ܐܝ ܪܰܒܬ݂ܐ",
                "answer_fields": [
                    {"label_nl": "Taal", "latin": "Ënglizoyo", "serto": "ܐܷܢܓܠܝܙܳܝܐ"},
                    {
                        "label_nl": "Inwoners",
                        "latin": "Briṭanoyo, Briṭanayto, Briṭanoye",
                        "serto": "ܒܪܝܛܰܢܳܝܐ، ܒܪܝܛܰܢܰܝܬܐ، ܒܪܝܛܰܢܳܝܶܐ",
                    },
                ],
            },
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
                "answer_fields": [
                    {
                        "label_nl": "Toekomende tijd",
                        "latin": "Bi šato dat tre alfo w ḥamši (2050) i šulṭonuṯo Turkayto gëd mawfqo qonuno d gëd soyam ḥiruṯo.",
                        "serto": "ܒܝ ܫܰܬܐ ܕܰܬ ܬܪܶܐ ܐܰܠܦܐ ܘܚܰܡܫܝ (2050) ܐܝ ܫܘܠܛܳܢܘܬ݂ܐ ܬܘܪܟܰܝܬܐ ܓܷܕ ܡܰܘܦܩܐ ܩܳܢܘܢܐ ܕܓܷܕ ܣܳܝܰܡ ܚܝܪܘܬ݂ܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "Nacum Fayëq zëdtër qawi bu rënyo d këtwayle w maḥwele aġuno lašan az zëdqe du camo.",
                "prompt_serto": "ܢܰܥܘܡ ܦܰܝܷܩ ܙܷܕܬܷܪ ܩܰܘܝ ܒܘ ܪܷܢܝܐ ܕܟܷܬܘܰܝܠܶܗ ܘܡܰܚܘܶܠܶܗ ܐܰܓ݂ܘܢܐ ܠܰܫܰܢ ܐܰܙ ܙܷܕܩܶܐ ܕܘ ܥܰܡܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Toekomende tijd",
                        "latin": "Nacum Fayëq zëdtër gëd qowe bu rënyo d këtle w gëd maḥwe aġuno lašan az zëdqe du camo.",
                        "serto": "ܢܰܥܘܡ ܦܰܝܷܩ ܙܷܕܬܷܪ ܓܷܕ ܩܳܘܶܐ ܒܘ ܪܷܢܝܐ ܕܟܷܬܠܶܗ ܘܓܷܕ ܡܰܚܘܶܐ ܐܰܓ݂ܘܢܐ ܠܰܫܰܢ ܐܰܙ ܙܷܕܩܶܐ ܕܘ ܥܰܡܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "Bëṯër b šato mšarele b Omiḏ bu ṭboco di mġalṯo d Kawkbo d Madënḥo.",
                "prompt_serto": "ܒܷܬ݂ܷܪ ܒܫܰܬܐ ܡܫܰܪܶܠܶܗ ܒܐܳܡܝܕ݂ ܒܘ ܛܒܳܥܐ ܕܝ ܡܓ݂ܰܠܬ݂ܐ ܕܟܰܘܟܒܐ ܕܡܰܕܷܢܚܐ.",
                "answer_fields": [
                    {
                        "label_nl": "Toekomende tijd",
                        "latin": "Bëṯër b šato gëd mšare b Omiḏ bu ṭboco di mġalṯo d Kawkbo d Madënḥo.",
                        "serto": "ܒܷܬ݂ܷܪ ܒܫܰܬܐ ܓܷܕ ܡܫܰܪܶܐ ܒܐܳܡܝܕ݂ ܒܘ ܛܒܳܥܐ ܕܝ ܡܓ݂ܰܠܬ݂ܐ ܕܟܰܘܟܒܐ ܕܡܰܕܷܢܚܐ.",
                    }
                ],
            },
            {
                "prompt_lat": "Mdawamle hawxa b Omiḏ hul li šato d 1912.",
                "prompt_serto": "ܡܕܰܘܰܡܠܶܗ ܗܰܘܟ݂ܰܐ ܒܐܳܡܝܕ݂ ܗܘܠ ܠܝ ܫܰܬܐ ܕ 1912.",
                "answer_fields": [
                    {
                        "label_nl": "Toekomende tijd",
                        "latin": "Gëd mdawam hawxa b Omiḏ hul li šato dat tre alfo w ëšti (2060).",
                        "serto": "ܓܷܕ ܡܕܰܘܰܡ ܗܰܘܟ݂ܰܐ ܒܐܳܡܝܕ݂ ܗܘܠ ܠܝ ܫܰܬܐ ܕܰܬ ܬܪܶܐ ܐܰܠܦܐ ܘܐܷܫܬܝ (2060).",
                    }
                ],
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
            {
                "prompt_lat": "b) Hiye jbir heš hiye nacimo d šoġël",
                "prompt_serto": "ܒ: ܗܝـܝܶܐ ܔܒܝܪ ܗܶܫ ܗܝـܝܶܐ ܢܰܥܝܡܐ ܕܫܳܓ݂ܷܠ",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Hiya jbiro heš hiya nacëmto d šëġlo",
                        "serto": "ܗܝـܝܰܐ ܔܒܝܪܐ ܗܶܫ ܗܝـܝܰܐ ܢܰܥܷܡܬܐ ܕܫܷܓ݂ܠܐ",
                    }
                ],
            },
            {
                "prompt_lat": "c) Bëṯër me d fayëš arbco yarḥe b Ḥašḥaš dacër l Omiḏ",
                "prompt_serto": "ܓ: ܒܷܬ݂ܷܪ ܡܶܐ ܕܦܰܝܷܫ ܐܰܪܒܥܐ ܝܰܪܚܶܐ ܒܚܰܫܚܰܫ ܕܰܥܷܪ ܠܐܳܡܝܕ݂",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Bëṯër me d fayišo arbco yarḥe b Ḥašḥaš daciro l Omiḏ",
                        "serto": "ܒܷܬ݂ܷܪ ܡܶܐ ܕܦܰܝـܝܫܐ ܐܰܪܒܥܐ ܝܰܪܚܶܐ ܒܚܰܫܚܰܫ ܕܰܥܝܪܐ ܠܐܳܡܝܕ݂",
                    }
                ],
            },
            {
                "prompt_lat": "d) B ḥa may yawme azze l Urhoy gab u abro du cammayḏe",
                "prompt_serto": "ܕ: ܒܚܰܐ ܡܰܝ ܝܰܘܡܶܐ ܐܰܙܙܶܗ ܠܐܘܪܗܳܝ ܓܰܒ ܐܘ ܐܰܒܪܐ ܕܘ ܥܰܡܡܰܝܕ݂ܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "B ḥa may yawme azza l Urhoy gab u abro du cammayḏa",
                        "serto": "ܒܚܰܐ ܡܰܝ ܝܰܘܡܶܐ ܐܰܙܙܰܗ ܠܐܘܪܗܳܝ ܓܰܒ ܐܘ ܐܰܒܪܐ ܕܘ ܥܰܡܡܰܝܕ݂ܰܗ",
                    }
                ],
            },
            {
                "prompt_lat": "e) Hiye hawi malfono b Urhoy",
                "prompt_serto": "ܗ: ܗܝـܝܶܐ ܗܰܘܝ ܡܰܠܦܳܢܐ ܒܐܘܪܗܳܝ",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Hiya hawyo malfoniṯo b Urhoy",
                        "serto": "ܗܝـܝܰܐ ܗܰܘܝܐ ܡܰܠܦܳܢܝܬ݂ܐ ܒܐܘܪܗܳܝ",
                    }
                ],
            },
            {
                "prompt_lat": "f) Tamo ste ḥoyarwa bak kṯowe d këtwa w soyamwa cuqobo appe",
                "prompt_serto": "ܘ: ܬܰܡܐ ܣܬܶܐ ܚܳܝܰܪܘܰܐ ܒܰܟ ܟܬ݂ܳܘܶܐ ܕܟܷܬܘܰܐ ܘܣܳܝܰܡܘܰܐ ܥܘܩܳܒܐ ܐܰܦ݁ܦ݁ܶܗ",
                "answer_fields": [
                    {
                        "label_nl": "Vrouwelijk",
                        "latin": "Tamo ste ḥayrowa bak kṯowe d këtwa w saymowa cuqobo appe",
                        "serto": "ܬܰܡܐ ܣܬܶܐ ܚܰܝܪܳܘܰܐ ܒܰܟ ܟܬ݂ܳܘܶܐ ܕܟܷܬܘܰܐ ܘܣܰܝܡܳܘܰܐ ܥܘܩܳܒܐ ܐܰܦ݁ܦ݁ܶܗ",
                    }
                ],
            },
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
                "answer_fields": [
                    {"label_nl": "Vrouwelijk", "latin": "hawyowa mšamëhto", "serto": "ܗܰܘܝܳܘܰܐ ܡܫܰܡܷܗܬܐ"}
                ],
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
            {
                "prompt_lat": "b) midawmrowayno",
                "prompt_serto": "ܒ: ܡܝܕܰܘܡܪܳܘܰܝܢܐ",
                "answer_fields": [
                    {
                        "label_nl": "Actieve vorm",
                        "latin": "mdamrowayno (ik verwonderde)",
                        "serto": "ܡܕܰܡܪܳܘܰܝܢܐ",
                    }
                ],
            },
            {
                "prompt_lat": "c) komisam",
                "prompt_serto": "ܓ: ܟܳܡܝܣܰܡ",
                "answer_fields": [
                    {
                        "label_nl": "Actieve vorm",
                        "latin": "kosoyam (hij maakt / doet)",
                        "serto": "ܟܳܣܳܝܰܡ",
                    }
                ],
            },
            {
                "prompt_lat": "d) mitaqëbli",
                "prompt_serto": "ܕ: ܡܝܬܰܩܷܒܠܝ",
                "answer_fields": [
                    {
                        "label_nl": "Actieve vorm",
                        "latin": "maqëbli (zij ontvangen / accepteren)",
                        "serto": "ܡܰܩܷܒܠܝ",
                    }
                ],
            },
            {
                "prompt_lat": "e) komëḥšaw",
                "prompt_serto": "ܗ: ܟܳܡܷܚܫܰܘ",
                "answer_fields": [
                    {
                        "label_nl": "Actieve vorm",
                        "latin": "koḥošaw (hij denkt / rekent)",
                        "serto": "ܟܳܚܳܫܰܘ",
                    }
                ],
            },
            {
                "prompt_lat": "f) hiwi",
                "prompt_serto": "ܘ: ܗܝܘܝ",
                "answer_fields": [
                    {
                        "label_nl": "Actieve vorm",
                        "latin": "hule / hulle (hij / zij gaf)",
                        "serto": "ܗܘܠܶܗ / ܗܘܠܠܶܗ",
                    }
                ],
            },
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
                {
                    "label_nl": "Tijd",
                    "latin": "zabno d šafëc (verleden tijd)",
                    "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ",
                },
                {
                    "label_nl": "Jullie / Zij",
                    "latin": "mšaralxu / mšaralle",
                    "serto": "ܡܫܰܪܰܠܟ݂ܘ / ܡܫܰܪܰܠܠܶܗ",
                },
            ],
            "explanation_nl": "Verander de 1e persoon enkelvoud ('-li' of '-no') naar 2e persoon meervoud ('-lxu' / '-itu') en 3e persoon meervoud ('-le' / '-i').",
        },
        "items": [
            {
                "prompt_lat": "b) yalifono",
                "prompt_serto": "ܒ: ܝܰܠܝܦܳܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "ylp (I)", "serto": "ܝܠܦ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d šafëc", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "yalifitu / yalifi",
                        "serto": "ܝܰܠܝܦܝܬܘ / ܝܰܠܝܦܝ",
                    },
                ],
            },
            {
                "prompt_lat": "c) kolawšono",
                "prompt_serto": "ܓ: ܟܳܠܰܘܫܳܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "lwš (I)", "serto": "ܠܘܫ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d ucdo", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "koluwšitu / koluwši",
                        "serto": "ܟܳܠܘܫܝܬܘ / ܟܳܠܘܫܝ",
                    },
                ],
            },
            {
                "prompt_lat": "d) fërqowayno",
                "prompt_serto": "ܕ: ܦܷܪܩܳܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "prq (I)", "serto": "ܦܪܩ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "furqiwaytu / furqiwa",
                        "serto": "ܦܘܪܩܝܘܰܝܬܘ / ܦܘܪܩܝܘܰܐ",
                    },
                ],
            },
            {
                "prompt_lat": "e) obono",
                "prompt_serto": "ܗ: ܐܳܒܳܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "yhb (I)", "serto": "ܝܗܒ (I)"},
                    {"label_nl": "Tijd", "latin": "onvoltooid (ucdo)", "serto": "ܐܘܥܕܐ"},
                    {"label_nl": "Jullie / Zij", "latin": "obitu / obën", "serto": "ܐܳܒܝܬܘ / ܐܳܒܷܢ"},
                ],
            },
            {
                "prompt_lat": "f) rëḥmowayno",
                "prompt_serto": "ܘ: ܪܷܚܡܳܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "rḥm (I)", "serto": "ܪܚܡ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "ruḥmiwaytu / ruḥmiwa",
                        "serto": "ܪܘܚܡܝܘܰܝܬܘ / ܪܘܚܡܝܘܰܐ",
                    },
                ],
            },
            {
                "prompt_lat": "g) qayëṯli",
                "prompt_serto": "ܙ: ܩܰܝܷܬ݂ܠܝ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "qyṯ (I)", "serto": "ܩܝܬ݂ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d šafëc", "serto": "ܙܰܒܢܐ ܕܫܰܦܷܥ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "qayëṯlxu / qayëṯle",
                        "serto": "ܩܰܝܷܬ݂ܠܟ݂ܘ / ܩܰܝܷܬ݂ܠܶܗ",
                    },
                ],
            },
            {
                "prompt_lat": "h) kokëṯwono",
                "prompt_serto": "ܚ: ܟܳܟܷܬ݂ܘܳܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "kṯw (I)", "serto": "ܟܬ݂ܘ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d ucdo", "serto": "ܙܰܒܢܐ ܕܐܘܥܕܐ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "kokëṯwitu / kokëṯwi",
                        "serto": "ܟܳܟܷܬ݂ܘܝܬܘ / ܟܳܟܷܬ݂ܘܝ",
                    },
                ],
            },
            {
                "prompt_lat": "i) ḥëzyowayno",
                "prompt_serto": "ܛ: ܚܷܙܝܳܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "ḥzy (I)", "serto": "ܚܙܝ (I)"},
                    {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "ḥozituwa / ḥozënwa",
                        "serto": "ܚܳܙܝܬܘܘܰܐ / ܚܳܙܷܢܘܰܐ",
                    },
                ],
            },
            {
                "prompt_lat": "j) midawmrowayno",
                "prompt_serto": "ܝ: ܡܝܕܰܘܡܪܳܘܰܝܢܐ",
                "answer_fields": [
                    {"label_nl": "Wortel / stam", "latin": "dmr (IIp)", "serto": "ܕܡܪ (IIp)"},
                    {"label_nl": "Tijd", "latin": "zabno d šofacwa", "serto": "ܙܰܒܢܐ ܕܫܳܦܰܥܘܰܐ"},
                    {
                        "label_nl": "Jullie / Zij",
                        "latin": "midamriwaytu / midamriwa",
                        "serto": "ܡܝܕܰܡܪܝܘܰܝܬܘ / ܡܝܕܰܡܪܝܘܰܐ",
                    },
                ],
            },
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
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hiya)",
                        "latin": "Inaqla d ëḏco l hën mag galwoye, lo koḥëḏro bi ṣbuṯaṯṯe bu beṯdino. Meqëm d ḥëzyowa an nošani, leba dolaqwa aclayye.",
                        "serto": "ܐܝܢܰܩܠܰܐ ܕܐܷܕ݂ܥܐ ܠܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ، ܠܐ ܟܳܚܷܕ݂ܪܐ ܒܝ ܨܒܘܬ݂ܰܬ݂ܬ݂ܶܗ ܒܘ ܒܶܝܬ݂ܕܝܢܐ. ܡܶܩܷܡ ܕܚܷܙܝܳܘܰܐ ܐܰܢ ܢܳܫܰܢܝ، ܠܶܒܰܗ ܕܳܠܰܩܘܰܐ ܐܰܥܠܰܝـܝܶܗ.",
                    }
                ],
            },
            {
                "prompt_lat": "Elo u dayono omarwa: 'Lo, hani komdagli.' Ono midawmrowayno d u dayono hawxa komëftakar.",
                "prompt_serto": "ܐܶܠܐ ܐܘ ܕܰܝܳܢܐ ܐܳܡܰܪܘܰܐ: ܠܐ، ܗܰܢܝ ܟܳܡܕܰܓܠܝ. ܐܳܢܐ ܡܝܕܰܘܡܪܳܘܰܝܢܐ ܕܐܘ ܕܰܝܳܢܐ ܗܰܘܟ݂ܰܐ ܟܳܡܷܦܬܰܟܰܪ.",
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hiya)",
                        "latin": "Elo u dayono omarwa: 'Lo, hani komdagli.' Hiya midawmrowa d u dayono hawxa komëftakar.",
                        "serto": "ܐܶܠܐ ܐܘ ܕܰܝܳܢܐ ܐܳܡܰܪܘܰܐ: ܠܐ، ܗܰܢܝ ܟܳܡܕܰܓܠܝ. ܗܝـܝܰܐ ܡܝܕܰܘܡܪܳܘܰܐ ܕܐܘ ܕܰܝܳܢܐ ܗܰܘܟ݂ܰܐ ܟܳܡܷܦܬܰܟܰܪ.",
                    }
                ],
            },
            {
                "prompt_lat": "Bëṯër yalifono u furšono d bayn i duglo w u šrolo. Fërqowayno d hën mag galwoye komdagli.",
                "prompt_serto": "ܒܷܬ݂ܷܪ ܝܰܠܝܦܳܢܐ ܐܘ ܦܘܪܫܳܢܐ ܕܒܰܝܢ ܐܝ ܕܘܓܠܐ ܘܐܘ ܫܪܳܠܐ. ܦܷܪܩܳܘܰܝܢܐ ܕܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ ܟܳܡܕܰܓܠܝ.",
                "answer_fields": [
                    {
                        "label_nl": "Zij-vorm (hiya)",
                        "latin": "Bëṯër yalifo u furšono d bayn i duglo w u šrolo. Fërqowa d hën mag galwoye komdagli.",
                        "serto": "ܒܷܬ݂ܷܪ ܝܰܠܝܦܐ ܐܘ ܦܘܪܫܳܢܐ ܕܒܰܝܢ ܐܝ ܕܘܓܠܐ ܘܐܘ ܫܪܳܠܐ. ܦܷܪܩܳܘܰܐ ܕܗܷܢ ܡܰܓ ܓܰܠܘܳܝܶܐ ܟܳܡܕܰܓܠܝ.",
                    }
                ],
            },
        ],
    },
    "ex_3_10_2_06": {
        "exercise_kind": "fill_in_blank",
        "task_label_nl": "Vraagwoorden invullen",
        "instruction_nl": "5. Vul het passende vraagwoord in op de open plek (bijvoorbeeld: ayna, kmo, qay, b kmo):",
        "grammar_terms": [],
        "items": [
            {
                "prompt_lat": "___ gabe kolozam howën ḥaḏire bu beṯdino?",
                "prompt_serto": "___ ܓܰܒܶܐ ܟܳܠܳܙܰܡ ܗܳܘܷܢ ܚܰܕ݂ܝܪܶܐ ܒܘ ܒܶܝܬ݂ܕܝܢܐ؟",
                "question_nl": "Welke / hoeveel partijen moeten bij de rechtbank aanwezig zijn?",
                "answer_fields": [
                    {
                        "label_nl": "Vraagwoord",
                        "latin": "Ayna / Kmo",
                        "serto": "ܐܰܝܢܰܐ / ܟܡܐ",
                        "note_nl": "welke / hoeveel",
                    }
                ],
            },
            {
                "prompt_lat": "___ camo oṯewa mu Iran?",
                "prompt_serto": "___ ܥܰܡܐ ܐܳܬ݂ܶܘܰܐ ܡܘ ܐܝܪܰܐܢ؟",
                "question_nl": "Welk volk kwam uit Iran?",
                "answer_fields": [
                    {"label_nl": "Vraagwoord", "latin": "Ayna", "serto": "ܐܰܝܢܰܐ", "note_nl": "welk"}
                ],
            },
            {
                "prompt_lat": "___ ëšne šaġilo i kaṯawto bu beṯdino?",
                "prompt_serto": "___ ܐܷܫܢܶܐ ܫܰܓ݂ܝܠܐ ܐܝ ܟܰܬ݂ܰܘܬܐ ܒܘ ܒܶܝܬ݂ܕܝܢܐ؟",
                "question_nl": "Hoeveel jaar werkte de schrijfster bij de rechtbank?",
                "answer_fields": [
                    {"label_nl": "Vraagwoord", "latin": "Kmo", "serto": "ܟܡܐ", "note_nl": "hoeveel"}
                ],
            },
            {
                "prompt_lat": "B ___ itawyoṯe du beṯdino ḥaḏiro i kaṯawto?",
                "prompt_serto": "ܒ ___ ܐܝܬܰܘܝܳܬ݂ܶܐ ܕܘ ܒܶܝܬ݂ܕܝܢܐ ܚܰܕ݂ܝܪܐ ܐܝ ܟܰܬ݂ܰܘܬܐ؟",
                "question_nl": "Bij welke / hoeveel zittingen van de rechtbank was zij aanwezig?",
                "answer_fields": [
                    {"label_nl": "Vraagwoord", "latin": "ayna / kmo", "serto": "ܐܰܝܢܰܐ / ܟܡܐ"}
                ],
            },
            {
                "prompt_lat": "___ nacime këtla i kaṯawto?",
                "prompt_serto": "___ ܢܰܥܝܡܶܐ ܟܷܬܠܰܗ ܐܝ ܟܰܬ݂ܰܘܬܐ؟",
                "question_nl": "Hoeveel kinderen heeft de schrijfster?",
                "answer_fields": [
                    {"label_nl": "Vraagwoord", "latin": "Kmo", "serto": "ܟܡܐ", "note_nl": "hoeveel"}
                ],
            },
            {
                "prompt_lat": "___ këbce d hërgina cal i ṣbuṯo dag galwoye?",
                "prompt_serto": "___ ܟܷܒܥܶܐ ܕܗܷܪܓܝܢܰܐ ܥܰܠ ܐܝ ܨܒܘܬ݂ܐ ܕܰܓ ܓܰܠܘܳܝܶܐ؟",
                "question_nl": "Wie / waarom wil men dat we over asielzaken nadenken?",
                "answer_fields": [
                    {
                        "label_nl": "Vraagwoord",
                        "latin": "Qay / Man",
                        "serto": "ܩܰܝ / ܡܰܢ",
                        "note_nl": "waarom / wie",
                    }
                ],
            },
            {
                "prompt_lat": "B ___ yo ḥaq du darbo mi Qamëšlo hul Amsterdam?",
                "prompt_serto": "ܒ ___ ܝܐ ܚܰܩ ܕܘ ܕܰܪܒܐ ܡܝ ܩܰܡܷܫܠܐ ܗܘܠ ܐܰܡܣܬܶܪܕܰܡ؟",
                "question_nl": "Hoeveel kost de reis van Qamishli naar Amsterdam?",
                "answer_fields": [
                    {
                        "label_nl": "Vraagwoord",
                        "latin": "kmo",
                        "serto": "ܟܡܐ",
                        "note_nl": "hoeveel (prijs)",
                    }
                ],
            },
        ],
    },
}
