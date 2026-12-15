"""
Isolated unit tests for English Slomo Surayt portal HTML extractors and
strict audio validation logic (no network calls, no mutation of surayt.db).
"""

from __future__ import annotations

from processors.unicode_normalizer import SuraytUnicodeNormalizer
from scrapers.english_portal_scraper import classify_item_audio, is_valid_audio_content_type
from scrapers.extractors.english_portal_extractors import (
    extract_en_chapter_vocab,
    extract_en_dialogue_page,
    extract_en_exercise_dialogues_and_phrases,
    extract_en_glossary_5_1,
)

NORMALIZER = SuraytUnicodeNormalizer()


def test_extract_dialogue_1_3_1_across_intervening_h2_header() -> None:
    html = """
    <main><article class="fragment_4189"><section>
      <table class=" header_table h2"><tr><td>ܫܠܳܡܐ</td></tr></table>
      <table class=" no_header_row" lang="syr">
        <tr><td><span dir="rtl" lang="syr">ܐܰܦܪܶܡ: <a href="../files/16251.mp3">ܫܠܳܡܐ، ܐܳܢܐ ܐܷܫܡܝ ܐܰܦܪܶܡ ܝܐ.</a></span></td></tr>
        <tr><td><span dir="rtl" lang="syr">ܣܰܪܐ: <a href="../files/16259.mp3">ܗܰܬ ܡܰܝܟܐ ܟܳܐܬ݂ܰܬ</a><a href="../files/16260.mp3">؟</a></span></td></tr>
      </table>
      <table class="darkblue-lighter header_table h2"><tr><td>Šlomo</td><td>Hello</td></tr></table>
      <table>
        <tr>
          <td><strong>Afrem</strong>: <a class="file" href="../files/16251.mp3">Šlomo, ono ëšmi Afrem yo.</a></td>
          <td><strong><em>Afrem:</em></strong><em> Hello, my name is Afrem.</em></td>
        </tr>
        <tr>
          <td><strong>Saro</strong>: <a class="file" href="../files/16259.mp3">Hat mayko koṯat?</a></td>
          <td><strong><em>Saro:</em></strong><em> Where are you from?</em></td>
        </tr>
      </table>
    </section></article></main>
    """
    page_url = "https://textbook.surayt.com/en/Online%20Course/1.3.1?content-fragment-id=4189"
    lines = extract_en_dialogue_page(html, page_url, "1.3.1", 3, NORMALIZER)

    assert len(lines) == 2
    assert lines[0]["speaker"] == "Afrem"
    assert "ono ëšmi Afrem yo" in lines[0]["surayt_lat"]
    assert lines[0]["en"] == "Hello, my name is Afrem."
    assert lines[0]["dialogue_title"] == "Šlomo | Hello"
    assert "https://textbook.surayt.com/en/files/16251.mp3" in lines[0]["audio_candidates"]
    assert "https://textbook.surayt.com/files/16251.mp3" in lines[0]["audio_candidates"]
    # Punctuation-only stray link (16260.mp3) must be dropped in favor of lexical 16259.mp3
    assert all("16260.mp3" not in u for u in lines[1]["audio_candidates"])


def test_extract_phrase_list_1_3_2_with_hidden_english() -> None:
    html = """
    <main><article class="fragment_4190"><section>
      <table class="darkblue-lighter header_table h3">
        <tr><td>2. Learn the following words and phrases.</td></tr>
      </table>
      <table class=" no_header_row three_columns">
        <tr>
          <td><a class="file" href="../files/16271.mp3">Šlomo</a></td>
          <td><span class="hidden"><em>Hello (the first person to greet)</em></span></td>
          <td style="text-align: right;"><a class="file" lang="syr" href="../files/16272.mp3">ܫܠܳܡܐ</a></td>
        </tr>
      </table>
    </section></article></main>
    """
    page_url = "https://textbook.surayt.com/en/Online%20Course/1.3.2?content-fragment-id=4190"
    dialogues, phrases = extract_en_exercise_dialogues_and_phrases(
        html, page_url, "1.3.2", 3, NORMALIZER
    )

    assert dialogues == []
    assert len(phrases) == 1
    assert phrases[0]["surayt_lat"] == "Šlomo"
    assert phrases[0]["en"] == "Hello (the first person to greet)"
    assert any("16271.mp3" in u for u in phrases[0]["audio_lat_candidates"])
    assert any("16272.mp3" in u for u in phrases[0]["audio_serto_candidates"])


def test_extract_embedded_dialogue_1_4_5_maryam_and_tuma() -> None:
    html = """
    <main><article class="fragment_4200"><section>
      <table class="darkblue-lighter header_table h3">
        <tr><td>7. Practice this dialogue.</td></tr>
      </table>
      <table class=" no_header_row three_columns">
        <tr>
          <td><strong>Tuma</strong>: <a class="file" href="../files/16616.mp3">Mën yo ëšma di iqarṯaṯxu?</a></td>
          <td><strong><em>Tuma</em></strong><em>: What is the name of your family?</em></td>
          <td><span dir="rtl" lang="syr"><strong lang="syr">ܬܘܡܰܐ</strong>: <a class="file" lang="syr" href="../files/16616.mp3">ܡܷܢ ܝܐ ܐܷܫܡܰܗ ܕܝ ܐܝܩܰܪܬ݂ܰܬ݂ܟ݂ܘ؟</a></span></td>
        </tr>
        <tr>
          <td><strong>Maryam</strong>: <a class="file" href="../files/16617.mp3">Iqarṯo d Be Brahëm.</a></td>
          <td><strong><em>Maryam</em></strong><em>: The Be Brahëm family.</em></td>
          <td><span dir="rtl" lang="syr"><strong lang="syr">ܡܰܪܝܰܡ</strong>: <a class="file" lang="syr" href="../files/16617.mp3">ܐܝܩܰܪܬ݂ܐ ܕܒܶܐ ܒܪܰܗܷܡ.</a></span></td>
        </tr>
      </table>
    </section></article></main>
    """
    page_url = "https://textbook.surayt.com/en/Online%20Course/1.4.5?content-fragment-id=4200"
    dialogues, phrases = extract_en_exercise_dialogues_and_phrases(
        html, page_url, "1.4.5", 4, NORMALIZER
    )

    assert phrases == []
    assert len(dialogues) == 2
    assert dialogues[0]["speaker"] == "Tuma"
    assert dialogues[0]["en"] == "What is the name of your family?"
    assert dialogues[1]["speaker"] == "Maryam"
    assert any("16616.mp3" in u for u in dialogues[0]["audio_candidates"])


def test_extract_chapter_vocab_1_4_6() -> None:
    html = """
    <main><article class="fragment_4201"><section>
      <table class=" no_header_row">
        <tr>
          <td><a class="file" href="../files/16650.mp3">cammo</a> (m.), pl. <a class="file" href="../files/16651.mp3">cammone</a></td>
          <td><em>paternal uncle</em></td>
          <td><a class="file" lang="syr" href="../files/16652.mp3">ܥܰܡܐ</a>، ܥܰܡܳܢܶܐ</td>
        </tr>
      </table>
    </section></article></main>
    """
    page_url = "https://textbook.surayt.com/en/Online%20Course/1.4.6?content-fragment-id=4201"
    words = extract_en_chapter_vocab(html, page_url, "1.4.6", 4, NORMALIZER)

    assert len(words) == 1
    assert words[0]["gender"] == "m"
    assert words[0]["plural_lat"] is not None
    assert words[0]["en"] == "paternal uncle"
    assert any("16650.mp3" in u for u in words[0]["audio_lat_candidates"])
    assert any("16652.mp3" in u for u in words[0]["audio_serto_candidates"])


def test_extract_glossary_5_1_pos_root_stem_and_examples() -> None:
    html = """
    <main><article><section>
      <p><span style="font-family: 'Charis SIL';">
        <strong><span style="color: #000070;">bode</span></strong>,
        <strong><span style="color: #000070;">bëdyo</span></strong>
        <span style="font-family: 'Serto Jerusalem';">ܒܳܕܶܐ، ܒܷܕܝܐ</span>
        [bdy I <span style="font-family: 'Serto Jerusalem';">ܒܕܝ</span>]
        <span style="color: #066606;">to begin</span>,
        <span style="color: #066606;">to start</span>
        <span style="color: #706d10;">bdele bu šuġlo</span> (L.4)
      </span></p>
      <p><span>
        <strong><span style="color: #000070;">tawdi</span></strong>
        <em>(interj.)</em>
        <span style="font-family: 'Serto Jerusalem';">ܬܰܘܕܝ</span>
        <span style="color: #066606;">thank you</span> (L.3)
      </span></p>
      <p><span>
        <strong><span style="color: #000070;">šlomo</span></strong>
        <em>(m.)</em> pl. <strong>šlome</strong>
        <span style="font-family: 'Serto Jerusalem';">ܫܠܳܡܐ</span>
        ⑴<span style="color: #066606;">peace</span>
        ⑵<span style="color: #066606;">greeting</span> (L.3)
      </span></p>
    </section></article></main>
    """
    entries = extract_en_glossary_5_1(html, NORMALIZER)

    assert len(entries) == 3
    assert entries[0]["surayt_lat"] == "bode"
    assert entries[0]["part_of_speech"] == "verb"
    assert entries[0]["root_radicals"] == "bdy"
    assert entries[0]["verb_stem"] == "I"
    assert entries[0]["en_glosses"] == ["to begin", "to start"]
    assert entries[0]["examples"] == ["bdele bu šuġlo"]
    assert entries[0]["lesson_refs"] == ["L.4"]

    assert entries[1]["surayt_lat"] == "tawdi"
    assert entries[1]["part_of_speech"] == "interjection"
    assert entries[1]["en_glosses"] == ["thank you"]

    assert entries[2]["surayt_lat"] == "šlomo"
    assert entries[2]["plural_lat"] == "šlome"
    assert "peace" not in (entries[2]["plural_lat"] or "")


def test_strict_audio_validation_helpers() -> None:
    assert is_valid_audio_content_type("audio/mpeg") is True
    assert is_valid_audio_content_type("audio/mpeg; charset=binary") is True
    assert is_valid_audio_content_type("text/html; charset=utf-8") is False
    assert is_valid_audio_content_type("") is False

    url_map = {
        "https://textbook.surayt.com/en/files/1.mp3": {
            "url": "https://textbook.surayt.com/en/files/1.mp3",
            "http_status": 404,
            "valid_content_type": False,
            "valid_mp3_header": False,
            "acoustic_status": "BROKEN",
        },
        "https://textbook.surayt.com/files/1.mp3": {
            "url": "https://textbook.surayt.com/files/1.mp3",
            "http_status": 200,
            "valid_content_type": True,
            "valid_mp3_header": True,
            "acoustic_status": "AUDIBLE",
        },
        "https://textbook.surayt.com/files/2.mp3": {
            "url": "https://textbook.surayt.com/files/2.mp3",
            "http_status": 200,
            "valid_content_type": True,
            "valid_mp3_header": True,
            "acoustic_status": "SILENT",
        },
    }

    ok = classify_item_audio(
        [
            "https://textbook.surayt.com/en/files/1.mp3",
            "https://textbook.surayt.com/files/1.mp3",
        ],
        url_map,
    )
    assert ok["status"] == "VALID_AUDIBLE"
    assert ok["best_url"] == "https://textbook.surayt.com/files/1.mp3"

    silent = classify_item_audio(["https://textbook.surayt.com/files/2.mp3"], url_map)
    assert silent["status"] == "SILENT"
    assert silent["best_url"] is None

    missing = classify_item_audio([], url_map)
    assert missing["status"] == "MISSING_LINK"
