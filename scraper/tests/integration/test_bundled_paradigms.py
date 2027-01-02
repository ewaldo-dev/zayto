"""The bundled surayt.db must hold exactly the paradigms of data/paradigms.json."""

from __future__ import annotations

import sqlite3

import pytest

from processors.paradigm_builder import (
    DEFAULT_DB_PATH,
    FORM_COLUMNS,
    PARADIGM_COLUMNS,
    load_paradigms,
    validate_paradigms,
)


@pytest.fixture
def bundled():
    # Immutable: never changes the file and leaves no WAL files behind.
    conn = sqlite3.connect(f"{DEFAULT_DB_PATH.as_uri()}?mode=ro&immutable=1", uri=True)
    yield conn
    conn.close()


@pytest.mark.integration
def test_bundled_database_equals_the_reviewed_file(bundled):
    paradigms = load_paradigms()
    assert bundled.execute("SELECT * FROM paradigms ORDER BY order_index").fetchall() == [
        tuple(paradigm[column] for column in PARADIGM_COLUMNS) for paradigm in paradigms
    ]
    rows = bundled.execute(
        """
        SELECT f.* FROM paradigm_forms f JOIN paradigms p ON p.id = f.paradigm_id
        ORDER BY p.order_index, f.order_index
        """
    ).fetchall()
    assert rows == [
        (paradigm["id"], *(form[column] for column in FORM_COLUMNS))
        for paradigm in paradigms
        for form in paradigm["forms"]
    ]


@pytest.mark.integration
def test_every_linked_card_exists_in_the_bundled_database(bundled):
    word_ids = {row[0] for row in bundled.execute("SELECT id FROM words")}
    validate_paradigms(load_paradigms(), word_ids)


@pytest.mark.integration
def test_cards_give_the_same_meaning_as_their_paradigm(bundled):
    cards = {
        "w_u07_komdabar_0e972b": "hij bestuurt, leidt",
        "w_u17_mqadamle_449fd3": "hij is dichterbij gekomen",
        "w_u23_maclalle_3b05fb": "zij hebben opgetild",
    }
    rows = bundled.execute("SELECT id, translation_nl FROM words").fetchall()
    assert {word_id: text for word_id, text in rows if word_id in cards} == cards
