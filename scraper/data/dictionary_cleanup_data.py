"""
Declarative dictionary clarity fixes and canonical duplicate merges for surayt.db.

Pure data module: contains no SQLite calls or control flow.
All keep_id targets retain entries with existing bundled offline audio_local
so zero audio files are orphaned or broken during reconciliation.
"""

from __future__ import annotations

from typing import TypedDict


class WordMergeSpec(TypedDict):
    keep_id: str
    drop_id: str
    overrides: dict[str, str | None]


# Targeted clarity fixes for non-duplicate words (keep distinct entries, make Serto/NL unambiguous)
WORD_FIELD_FIXES: dict[str, dict[str, str | None]] = {
    "w_u04_tarte_75c7d6": {
        "translation_nl": "twee (v.)",
    },
    "w_u04_tre_7e764a": {
        "translation_nl": "twee (m.)",
    },
    "w_u21_darbodammhal_f40491": {
        "translation_nl": "stoep, voetpad",
    },
    "w_u21_qolac_905dfc": {
        "translation_nl": "rijden (werkwoord)",
    },
    "w_u21_qloco_39b4ae": {
        "translation_nl": "rijden (zelfstandig naamwoord)",
    },
    "w_u23_mayallebulom_aae756": {
        "translation_nl": "zij vroegen hoe het met elkaar ging",
    },
    "w_u12_gaban_3bbe19": {
        "translation_nl": "bij ons (korte vorm)",
    },
    "w_u12_gabayna_7e348d": {
        "translation_nl": "bij ons (lange vorm)",
    },
    "w_u08_sidan_3ca5fe": {
        "translation_nl": "bij ons (ander woord)",
    },
    "w_u04_mied_a0b3da": {
        "translation_nl": "omdat (gewone vorm)",
    },
    "w_u05_cald_f80cee": {
        "translation_nl": "omdat (letterlijk: op grond dat)",
    },
    "w_u24_hawzielaw_13c3c7": {
        "translation_nl": "niet meer (andere vorm)",
    },
    "w_u21_mtabharmtabh_e817be": {
        "translation_nl": "trots zijn (eigen woord)",
    },
    "w_u21_mftaxarmftax_f4071f": {
        "translation_nl": "trots zijn (leenwoord)",
    },
    "w_u22_huyobrxto_3aca9c": {
        "translation_nl": "gefeliciteerd (moge het gezegend zijn)",
    },
    "w_u22_caluxer_db05b3": {
        "translation_nl": "gefeliciteerd! (op het goede)",
    },
    "w_u24_lema_f116b4": {
        "translation_nl": "voor wanneer?",
    },
    "w_u10_bocu_c7500a": {
        "translation_nl": "alstublieft (verzoek)",
    },
    "w_u10_fqu_2d94bb": {
        "translation_nl": "alstublieft (aanreiken, ev.)",
    },
    "w_u23_fquu_cf990f": {
        "translation_nl": "alstublieft (uitnodiging, mv.)",
    },
    "w_u12_aitu_2b8b02": {
        "translation_nl": "jullie zijn gekomen",
    },
    "w_u19_osyovosio_b9136f": {
        "translation_nl": "arts, dokter (eigen woord)",
    },
    "w_u19_taxtorvtaxto_8ff474": {
        "translation_nl": "arts, dokter (leenwoord)",
    },
    "w_u21_mqaydilecalm_4d1c21": {
        "translation_nl": "hij registreerde ze op zijn eigen naam",
    },
    "w_u19_loewallelooe_702703": {
        "translation_nl": "zij verveelden zich",
    },
    "w_u10_trewarbci_86de61": {
        "translation_nl": "tweeënveertig",
    },
    "w_u12_traktor_0143e0": {
        "translation_nl": "tractor",
    },
    "w_u18_komtyaqnono_12847e": {
        "translation_nl": "ik (vr.) geloof",
    },
    "w_u24_tablet_c4e0ba": {
        "translation_nl": "tablet",
    },
    "w_u10_tux_44a088": {
        "translation_nl": "kom (m.)!",
    },
    "w_u23_mayealye_acf1eb": {
        "surayt_serto": "ܡܰܝܶܐ ܫܰܠܝܶܐ",
    },
    "w_u03_iatayi_ce835f": {
        "translation_nl": "mijn vrouw (met lidwoord i)",
    },
    "w_u04_camo_d956c1": {
        "translation_nl": "tante (vaderskant)",
    },
    "w_u04_iqaro_7916fc": {
        "plural_lat": "iqroṯe, iqaryoṯe",
    },
    "w_u09_mze_18e2d8": {
        "translation_nl": "(dat) het te zien is",
    },
    "w_u14_mqawmoiip3fs_8c120e": {
        "surayt_lat": "mqawmo (IIp, 3.v.ev. verleden tijd) cal",
    },
    "w_u14_nao_25aa31": {
        "translation_nl": "brancard",
    },
    "w_u18_aywan_df9475": {
        "translation_nl": "dier",
    },
    "w_u18_arabo_57ecd3": {
        "translation_nl": "hagel (neerslag)",
    },
    "w_u18_caywo_9b4dde": {
        "translation_nl": "wolk",
    },
    "w_u18_ftyuno_bc657d": {
        "translation_nl": "kraan",
    },
    "w_u18_marooemaro_b2d029": {
        "surayt_lat": "oṯe maṭro",
        "surayt_lat_search": "ote othe matro",
        "surayt_serto": "ܐܳܬ݂ܶܐ ܡܰܛܪܐ",
        "part_of_speech": "phrase",
        "translation_nl": "het regent",
    },
    "w_u19_uferv_66aaca": {
        "surayt_lat": "šufer",
    },
    "w_u20_lofaynoolofo_4e1820": {
        "surayt_lat": "lo … fayëš: nošo lo foraqwa fayëš d latyo Berlinayto",
        "translation_nl": "niet meer: niemand kon meer merken dat zij geen Berlijnse was",
    },
    "w_u18_sniqoyod_a6fbb8": {
        "translation_nl": "afhankelijk (van), behoeftig",
    },
}


# Verified true-duplicate merges: (keep_id retains offline audio_local, drop_id is removed)
CANONICAL_WORD_MERGES: tuple[WordMergeSpec, ...] = (
    # 1. Singular + plural glued Serto duplicates (5)
    {
        "keep_id": "w_u12_ilono_8de2d5",
        "drop_id": "w_u18_ilono_8de2d5",
        "overrides": {
            "plural_lat": "ilone",
            "plural_serto": "ܐܝܠܳܢܶܐ",
            "translation_nl": "boom",
        },
    },
    {
        "keep_id": "w_u02_camo_3fdfd3",
        "drop_id": "w_u19_camo_3fdfd3",
        "overrides": {
            "plural_lat": "came",
            "plural_serto": "ܥܰܡܶܐ",
            "translation_nl": "volk, gemeenschap",
        },
    },
    {
        "keep_id": "w_u18_nahro_350cea",
        "drop_id": "w_u19_nahro_350cea",
        "overrides": {
            "surayt_serto": "ܢܰܗܪܐ",
            "plural_lat": "nahre",
            "plural_serto": "ܢܰܗܪܶܐ",
            "translation_nl": "rivier",
        },
    },
    {
        "keep_id": "w_u08_qro_5a6b8c",
        "drop_id": "w_u18_qro_5a6b8c",
        "overrides": {
            "plural_lat": "qëṭre",
            "plural_serto": "ܩܷܛܪܶܐ",
            "translation_nl": "probleem",
        },
    },
    {
        "keep_id": "w_u18_raayto_7fd0d9",
        "drop_id": "w_u21_raayto_7fd0d9",
        "overrides": {
            "surayt_serto": "ܪܰܕ݂ܰܝܬܐ",
            "plural_lat": "raḏoyoṯe",
            "plural_serto": "ܪܰܕ݂ܳܝܳܬ݂ܶܐ",
            "translation_nl": "auto",
        },
    },
    # 2. Broken Serto diacritic on u01/u02 vs missing metadata on later unit (3)
    {
        "keep_id": "w_u02_brio_51daa2",
        "drop_id": "w_u18_brio_51daa2",
        "overrides": {
            "surayt_serto": "ܒܪܝܬ݂ܐ",
            "translation_nl": "wereld",
        },
    },
    {
        "keep_id": "w_u01_kowo_5dc6d6",
        "drop_id": "w_u05_kowo_5dc6d6",
        "overrides": {
            "surayt_serto": "ܟܬ݂ܳܘܐ",
            "translation_nl": "boek",
        },
    },
    {
        "keep_id": "w_u02_oo_ec3882",
        "drop_id": "w_u15_oo_ec3882",
        "overrides": {
            "surayt_serto": "ܐܳܬ݂ܐ",
            "translation_nl": "teken, symbool, vlag",
        },
    },
    # 3. German leakage, POS errors, missing offline audio, and spelling/punctuation duplicates (20)
    {
        "keep_id": "w_u08_mazlo_79e761",
        "drop_id": "w_u17_mazloinf_0b1d41",
        "overrides": {
            "translation_nl": "naar (toe) gaan, reis",
        },
    },
    {
        "keep_id": "w_u08_daqqatqainoe_70d238",
        "drop_id": "w_u09_daqqatqainoe_12d5d8",
        "overrides": {
            "surayt_lat": "daqqat, qaṭinoṯe",
            "part_of_speech": "noun",
            "translation_nl": "minuten",
        },
    },
    {
        "keep_id": "w_u03_uqo_a08e76",
        "drop_id": "w_p03_uqof_ace973",
        "overrides": {
            "surayt_lat": "šuqo",
            "surayt_serto": "ܫܘܩܐ",
            "gender": "f",
            "translation_nl": "straat, centrum",
        },
    },
    {
        "keep_id": "w_u04_cmro_d4e106",
        "drop_id": "w_p04_cumro_2e31a2",
        "overrides": {
            "surayt_lat_search": "cemro cmro cumro",
            "translation_nl": "leeftijd",
        },
    },
    {
        "keep_id": "w_u03_alabe_c6ddb6",
        "drop_id": "w_p05_lbe_a584eb",
        "overrides": {
            "surayt_lat_search": "galabe ghalabe gäläbe",
            "translation_nl": "veel",
        },
    },
    {
        "keep_id": "w_u05_alabekore_9034aa",
        "drop_id": "w_u24_lbekore_09ae5b",
        "overrides": {
            "surayt_lat_search": "galabe kore ghalabe kore gäläbe kore",
            "translation_nl": "vaak",
        },
    },
    {
        "keep_id": "w_u05_ayko_3be0a5",
        "drop_id": "w_u12_ayko_b0d2a0",
        "overrides": {
            "surayt_lat": "ayko",
            "translation_nl": "waar?",
        },
    },
    {
        "keep_id": "w_u05_ayna_8b7cd3",
        "drop_id": "w_u11_ayna_49fab6",
        "overrides": {
            "surayt_lat": "ayna",
            "translation_nl": "welk, welke?",
        },
    },
    {
        "keep_id": "w_u10_bmn_8f0d2d",
        "drop_id": "w_u24_bmn_8f0d2d",
        "overrides": {
            "surayt_serto": "ܒܡܷܢ",
            "translation_nl": "waarmee? met wat?",
        },
    },
    {
        "keep_id": "w_u02_basyo_8be593",
        "drop_id": "w_u21_basyo_8be593",
        "overrides": {
            "translation_nl": "genoeg!",
        },
    },
    {
        "keep_id": "w_u12_fiuo_d2d332",
        "drop_id": "w_u15_fiuo_d2d332",
        "overrides": {
            "surayt_serto": "ܦܨܝܚܘܬ݂ܐ",
            "translation_nl": "vreugde, blijdschap",
        },
    },
    {
        "keep_id": "w_u03_hae_3f0c8d",
        "drop_id": "w_u04_haevev_cd2a6b",
        "overrides": {
            "surayt_lat": "haṯe",
            "gender": "f",
            "translation_nl": "dit, deze",
        },
    },
    {
        "keep_id": "w_u11_ayrina_317454",
        "drop_id": "w_u24_ayrina_317454",
        "overrides": {
            "translation_nl": "laten wij kijken, wij gaan kijken",
        },
    },
    {
        "keep_id": "w_u07_kayiwomev_edb9aa",
        "drop_id": "w_u08_kayiwomev_11eebc",
        "overrides": {},
    },
    {
        "keep_id": "w_u07_kolozam_f660d4",
        "drop_id": "w_u08_kolozamd_36d8be",
        "overrides": {
            "translation_nl": "het is noodzakelijk, het moet",
        },
    },
    {
        "keep_id": "w_u04_komarno_1842f4",
        "drop_id": "w_u12_komarno_1842f4",
        "overrides": {
            "translation_nl": "ik (m.) zeg",
        },
    },
    {
        "keep_id": "w_u04_law_829a56",
        "drop_id": "w_u24_lawziehaw_d600ba",
        "overrides": {
            "translation_nl": "niet meer (gewone vorm)",
        },
    },
    {
        "keep_id": "w_u05_qay_02a20d",
        "drop_id": "w_u14_qay_cee517",
        "overrides": {
            "surayt_lat": "qay",
            "surayt_serto": "ܩܰܝ",
            "translation_nl": "waarom?",
        },
    },
    {
        "keep_id": "w_u07_moco_41c8b0",
        "drop_id": "w_u24_mocoinf_04084a",
        "overrides": {
            "surayt_lat": "šmoco",
            "translation_nl": "horen",
        },
    },
    {
        "keep_id": "w_u22_sabile_b90bc7",
        "drop_id": "w_u12_sabile_b90bc7",
        "overrides": {
            "surayt_serto": "ܣܛܰܒܝܠܶܐ",
            "translation_nl": "stallen",
        },
    },
    # 4. Cyrillic homoglyph duplicates (4) and spacing duplicate (1)
    {
        "keep_id": "w_u12_zzn_ecbcf9",
        "drop_id": "w_u13_zzn_e098ce",
        "overrides": {
            "surayt_lat": "ëzzën",
            "translation_nl": "(dat) ze gaan",
        },
    },
    {
        "keep_id": "w_u19_blue_1b1e65",
        "drop_id": "w_u16_blue_f4c64c",
        "overrides": {
            "surayt_lat": "bëlḥuḏe",
            "part_of_speech": "adverb",
            "translation_nl": "alleen",
        },
    },
    {
        "keep_id": "w_u19_smme_856cf3",
        "drop_id": "w_u13_smme_b9f835",
        "overrides": {
            "surayt_lat": "sëmme",
            "translation_nl": "zij maakten, zij deden",
        },
    },
    {
        "keep_id": "w_u24_ftqo_c62da2",
        "drop_id": "w_u15_ftqo_9294e6",
        "overrides": {
            "surayt_lat": "fëtqo",
            "gender": "m",
            "plural_lat": "fëtqe",
            "translation_nl": "ticket, kaart",
        },
    },
    {
        "keep_id": "w_u24_lmn_5f287b",
        "drop_id": "w_u11_lmn_e052e7",
        "overrides": {
            "surayt_lat": "l mën",
            "surayt_lat_search": "l men lmen",
            "surayt_serto": "ܠܡܷܢ",
            "translation_nl": "waarvoor?",
        },
    },
    # 5. Information-preserving merges with completed feminine Serto and combined meanings (4)
    {
        "keep_id": "w_u20_bebabe_2a9019",
        "drop_id": "w_u16_bebabe_d7c572",
        "overrides": {
            "surayt_lat": "be babe",
            "translation_nl": "ouders, de familie van",
        },
    },
    {
        "keep_id": "w_u07_kayiwomev_edb9aa",
        "drop_id": "w_u14_kayiwofkayut_e8669e",
        "overrides": {
            "surayt_lat": "kayiwo, v. kayuto",
            "surayt_lat_search": "kayiwo kayuto",
            "surayt_serto": "ܟܰܝܝܘܐ ܆ ܟܰܝܘܬܐ",
            "plural_lat": "kayiwe",
            "part_of_speech": "adjective",
            "gender": None,
            "translation_nl": "ziek",
        },
    },
    {
        "keep_id": "w_u22_faqiro_c0fe4b",
        "drop_id": "w_u19_faqirovfaqrt_fba93a",
        "overrides": {
            "surayt_lat": "faqiro, v. faqërto",
            "surayt_lat_search": "faqiro faqerto",
            "surayt_serto": "ܦܰܩܝܪܐ ܆ ܦܰܩܷܪܬܐ",
            "plural_lat": "faqire",
            "part_of_speech": "adjective",
            "translation_nl": "arm",
        },
    },
    {
        "keep_id": "w_u14_kalefkala_8c18dc",
        "drop_id": "w_u24_kalekala_cc5b78",
        "overrides": {
            "surayt_lat": "kale, v. kala",
            "surayt_lat_search": "kale kala",
            "surayt_serto": "ܟܰܠܶܗ ܆ ܟܰܠܰܗ",
            "part_of_speech": "phrase",
            "translation_nl": "daar is hij/zij, hier is het",
        },
    },
)
