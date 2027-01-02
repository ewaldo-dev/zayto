"""
Reviewed data for processors/translation_checks.py.

Pure data module: contains no SQLite calls or control flow.
"""

from __future__ import annotations

# Misspellings found in textbook data. Matched as whole words.
FORBIDDEN_TYPO_WORDS: tuple[str, ...] = (
    "aarts",
    "alstubleft",
    "assyrisches",
    "gekome",
    "instegram",
    "kledingsstukken",
    "registreerd",
    "tweeenveertig",
    "turabdinn",
    "vervelden",
    "vijfenegentig",
)

# Correct Dutch forms that differ by one letter. Each pair is sorted.
ALLOWED_NEAR_DUPLICATE_WORDS: frozenset[tuple[str, str]] = frozenset(
    {
        ("aangekomen", "aangenomen"),
        ("antwoord", "antwoordt"),
        ("assyrisch", "assyrische"),
        ("barsawmo", "barṣawmo"),
        ("beginnen", "beginner"),
        ("beginnen", "begonnen"),
        ("behouden", "gehouden"),
        ("daarover", "waarover"),
        ("deelnemen", "deelnemer"),
        ("deelnemer", "deelnemers"),
        ("gebruikt", "gebruikte"),
        ("gewoonte", "gewoonten"),
        ("gezellig", "gezellige"),
        ("historisch", "historische"),
        ("huidarts", "huisarts"),
        ("huishoudelijk", "huishoudelijke"),
        ("klooster", "kloosters"),
        ("leerling", "leerlinge"),
        ("leerlinge", "leerlingen"),
        ("lichamelijk", "lichamelijke"),
        ("mannelijk", "mannelijke"),
        ("medewerker", "medewerkers"),
        ("menselijk", "menselijke"),
        ("nederland", "nederlands"),
        ("nederlander", "nederlanders"),
        ("nederlands", "nederlandse"),
        ("onderwijs", "onderwijst"),
        ("ontstaan", "ontstaat"),
        ("oprichter", "oprichters"),
        ("overlegd", "overlegde"),
        ("pantalon", "pantalons"),
        ("pleister", "pleisters"),
        ("scheidde", "scheidden"),
        ("studente", "studenten"),
        ("traditie", "tradities"),
        ("veranderd", "verandert"),
        ("verborgen", "verzorgen"),
        ("verdeelden", "verveelden"),
        ("verheugd", "verheugde"),
        ("verheugde", "verheugden"),
        ("verheugden", "verheugen"),
        ("verkopen", "verkoper"),
        ("vertrekken", "vertrokken"),
        ("voorspellen", "voorstellen"),
        ("voorstel", "voorstelt"),
        ("vrienden", "vriendin"),
        ("vrouwelijk", "vrouwelijke"),
        ("zoetwater", "zoutwater"),
    }
)

# True synonym pairs that share a Dutch translation inside one lesson without artificial qualifiers.
KNOWN_SAME_MEANING_IN_LESSON: frozenset[tuple[str, str]] = frozenset(
    {
        ("w_p05_frlele_d2c328", "w_u05_frle_7bcfd4"),
        ("w_path_lapwayla_e801ef", "w_u20_loqadiro_86e896"),
        ("w_path_menayxu_e6a096", "w_u12_dxu_c64cd1"),
        ("w_u02_amo_a01f81", "w_u15_ame_ab7e70"),
        ("w_u02_oyam_7567cc", "w_u22_awmo_2033c7"),
        ("w_u02_quro_ef99e0", "w_u18_jamudovjamdt_58d67a"),
        ("w_u03_malfono_78b752", "w_u19_malfonovmalf_0c81b3"),
        ("w_u04_iqroe_5d85b4", "w_u13_iqaryoe_f7f858"),
        ("w_u04_law_829a56", "w_u24_hawzielaw_13c3c7"),
        ("w_u04_mied_a0b3da", "w_u05_cald_f80cee"),
        ("w_u05_howe_9753dd", "w_u07_dhowe_eb7ccd"),
        ("w_u05_kmo_6af327", "w_u10_mqqa_551a9e"),
        ("w_u05_qrayto_d784f0", "w_u24_qroyoinf_ef5f28"),
        ("w_u07_aw_b787d2", "w_u24_be_910955"),
        ("w_u07_gdozina_2a940c", "w_u10_ozina_9e2046"),
        ("w_u08_ia_578a7c", "w_u19_hka_1654e5"),
        ("w_u08_sidan_3ca5fe", "w_u12_gaban_3bbe19"),
        ("w_u08_sidan_3ca5fe", "w_u12_gabayna_7e348d"),
        ("w_u12_gaban_3bbe19", "w_u12_gabayna_7e348d"),
        ("w_u12_kuoro_f99cf7", "w_u24_kuore_40830c"),
        ("w_u14_kulmedeawwoy_393fbf", "w_u24_xeryo_89ca95"),
        ("w_u14_taxtorosyodn_a53660", "w_u19_taxtordinafo_afb9ba"),
        ("w_u17_dud_1837d1", "w_u19_tumo_037522"),
        ("w_u21_mftaxarmftax_f4071f", "w_u21_mtabharmtabh_e817be"),
        ("w_u23_mobayl_66d608", "w_u24_mobile_532c28"),
        ("w_u24_brbozo_35c56a", "w_u24_mbarbaz_86e872"),
        ("w_u24_fra_5fef14", "w_u24_mkono_a822c9"),
        ("w_u24_komunikasyon_9bbc30", "w_u24_muoyo_e6c362"),
    }
)
