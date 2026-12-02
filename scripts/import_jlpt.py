
import csv
import glob
import json
import os
import sqlite3

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DB_PATH = os.path.join(BASE, "database", "kotoba.db")
JIDICT_DIR = os.path.join(BASE, "dataset", "JIDict-yomitan", "src")
JLPT_DIR = os.path.join(BASE, "dataset", "jlpt")


# Konversi kana ke Hepburn Romaji
KANA = {
    "あ": "a", "い": "i", "う": "u", "え": "e", "お": "o",
    "か": "ka", "き": "ki", "く": "ku", "け": "ke", "こ": "ko",
    "さ": "sa", "し": "shi", "す": "su", "せ": "se", "そ": "so",
    "た": "ta", "ち": "chi", "つ": "tsu", "て": "te", "と": "to",
    "な": "na", "に": "ni", "ぬ": "nu", "ね": "ne", "の": "no",
    "は": "ha", "ひ": "hi", "ふ": "fu", "へ": "he", "ほ": "ho",
    "ま": "ma", "み": "mi", "む": "mu", "め": "me", "も": "mo",
    "や": "ya", "ゆ": "yu", "よ": "yo",
    "ら": "ra", "り": "ri", "る": "ru", "れ": "re", "ろ": "ro",
    "わ": "wa", "を": "o", "ん": "n",
    "が": "ga", "ぎ": "gi", "ぐ": "gu", "げ": "ge", "ご": "go",
    "ざ": "za", "じ": "ji", "ず": "zu", "ぜ": "ze", "ぞ": "zo",
    "だ": "da", "ぢ": "ji", "づ": "zu", "で": "de", "ど": "do",
    "ば": "ba", "び": "bi", "ぶ": "bu", "べ": "be", "ぼ": "bo",
    "ぱ": "pa", "ぴ": "pi", "ぷ": "pu", "ぺ": "pe", "ぽ": "po",
    "ゔ": "vu",
}

COMBINATIONS = {
    "きゃ": "kya", "きゅ": "kyu", "きょ": "kyo",
    "しゃ": "sha", "しゅ": "shu", "しょ": "sho",
    "ちゃ": "cha", "ちゅ": "chu", "ちょ": "cho",
    "にゃ": "nya", "にゅ": "nyu", "にょ": "nyo",
    "ひゃ": "hya", "ひゅ": "hyu", "ひょ": "hyo",
    "みゃ": "mya", "みゅ": "myu", "みょ": "myo",
    "りゃ": "rya", "りゅ": "ryu", "りょ": "ryo",
    "ぎゃ": "gya", "ぎゅ": "gyu", "ぎょ": "gyo",
    "じゃ": "ja", "じゅ": "ju", "じょ": "jo",
    "びゃ": "bya", "びゅ": "byu", "びょ": "byo",
    "ぴゃ": "pya", "ぴゅ": "pyu", "ぴょ": "pyo",
    "てぃ": "ti", "でぃ": "di",
    "ふぁ": "fa", "ふぃ": "fi", "ふぇ": "fe", "ふぉ": "fo",
}

SMALL_KANA = {
    "ぁ": "a", "ぃ": "i", "ぅ": "u",
    "ぇ": "e", "ぉ": "o",
    "ゃ": "ya", "ゅ": "yu", "ょ": "yo",
    "ゎ": "wa",
}


def to_hiragana(text):
    result = []

    for char in text:
        code = ord(char)

        # Katakana menjadi hiragana
        if 0x30A1 <= code <= 0x30F6:
            char = chr(code - 0x60)

        result.append(char)

    return "".join(result)


def kana_to_romaji(text):
    if not text:
        return ""

    text = to_hiragana(text.strip())

    result = []
    i = 0

    while i < len(text):
        char = text[i]

        # Sokuon: っ
        if char == "っ":
            if i + 1 < len(text):
                next_pair = text[i + 1:i + 3]
                next_char = text[i + 1]

                next_romaji = (
                    COMBINATIONS.get(next_pair)
                    or KANA.get(next_char)
                    or ""
                )

                if next_romaji:
                    consonant = (
                        "c" if next_romaji.startswith("ch")
                        else next_romaji[0]
                    )
                    result.append(consonant)

            i += 1
            continue

        # Kombinasi dua kana
        pair = text[i:i + 2]

        if pair in COMBINATIONS:
            result.append(COMBINATIONS[pair])
            i += 2
            continue

        # Huruf ん
        if char == "ん":
            next_char = text[i + 1:i + 2]
            next_romaji = KANA.get(next_char, "")

            if next_romaji.startswith(("a", "i", "u", "e", "o", "y")):
                result.append("n'")
            elif next_romaji.startswith(("b", "m", "p")):
                result.append("m")
            else:
                result.append("n")

            i += 1
            continue

        # Vokal panjang katakana: ー
        if char == "ー":
            current = "".join(result)
            vowels = [v for v in current if v in "aeiou"]

            if vowels:
                result.append(vowels[-1])

            i += 1
            continue

        # Kana biasa
        if char in KANA:
            result.append(KANA[char])
        elif char in SMALL_KANA:
            result.append(SMALL_KANA[char])
        else:
            # Pertahankan tanda baca atau karakter lain
            result.append(char)

        i += 1

    return "".join(result)


def load_wordlist():
    words = {}

    for filename, level in [
        ("n5.csv", "N5"),
        ("n4.csv", "N4")
    ]:
        path = os.path.join(JLPT_DIR, filename)

        if not os.path.exists(path):
            print("File tidak ditemukan:", path)
            continue

        with open(path, encoding="utf-8-sig", newline="") as file:
            reader = csv.DictReader(file)

            for row in reader:
                expression = (row.get("expression") or "").strip()
                reading = (row.get("reading") or "").strip()
                row_level = (
                    row.get("jlpt_level") or level
                ).strip().upper()

                if not expression:
                    continue

                if row_level not in ("N5", "N4"):
                    continue

                key = (expression, reading)
                words.setdefault(key, set()).add(row_level)

    return words


def main():
    words = load_wordlist()

    if not words:
        print("Daftar JLPT masih kosong.")
        print("Isi dataset/jlpt/n5.csv dan n4.csv terlebih dahulu.")
        return

    wanted = {}

    for (expression, reading), levels in words.items():
        wanted.setdefault(expression, []).append((reading, levels))

    db = sqlite3.connect(DB_PATH)
    db.execute("PRAGMA foreign_keys = ON")

    files = sorted(
        glob.glob(os.path.join(JIDICT_DIR, "term_bank_*.json")),
        key=lambda p: int(
            os.path.basename(p).split("_")[-1].split(".")[0]
        )
    )

    if not files:
        print("File term_bank tidak ditemukan.")
        db.close()
        return

    matched = 0
    linked = 0
    updated = 0

    try:
        with db:
            for file_path in files:
                print("Memproses:", os.path.basename(file_path))

                with open(file_path, encoding="utf-8") as file:
                    entries = json.load(file)

                for entry in entries:
                    if not isinstance(entry, list) or len(entry) < 6:
                        continue

                    expression = entry[0]
                    reading = entry[1]

                    if expression not in wanted:
                        continue

                    levels_found = set()

                    for wanted_reading, levels in wanted[expression]:
                        if not wanted_reading or wanted_reading == reading:
                            levels_found.update(levels)

                    if not levels_found:
                        continue

                    meaning = json.dumps(
                        entry[5],
                        ensure_ascii=False
                    )

                    term_tags = entry[7] if len(entry) > 7 else []

                    part_of_speech = json.dumps(
                        term_tags,
                        ensure_ascii=False
                    )

                    # Prioritaskan reading, fallback ke expression.
                    # Jangan transliterasi kanji tanpa reading.
                    source = reading or expression
                    romaji = kana_to_romaji(source)

                    db.execute("""
                        INSERT OR IGNORE INTO vocabularies
                        (expression, reading, romaji, meaning, part_of_speech)
                        VALUES (?, ?, ?, ?, ?)
                    """, (
                        expression,
                        reading,
                        romaji,
                        meaning,
                        part_of_speech
                    ))

                    vocabulary = db.execute("""
                        SELECT id, romaji FROM vocabularies
                        WHERE expression = ?
                        AND reading = ?
                    """, (expression, reading)).fetchone()

                    if not vocabulary:
                        continue

                    vocabulary_id, old_romaji = vocabulary

                    matched += 1

                    # Perbaiki romaji kosong pada data lama.
                    if romaji and not old_romaji:
                        db.execute("""
                            UPDATE vocabularies
                            SET romaji = ?
                            WHERE id = ?
                        """, (romaji, vocabulary_id))

                        updated += 1

                    for level in levels_found:
                        level_id = db.execute("""
                            SELECT id FROM jlpt_levels
                            WHERE level = ?
                        """, (level,)).fetchone()

                        if level_id:
                            result = db.execute("""
                                INSERT OR IGNORE INTO vocabulary_levels
                                (vocabulary_id, level_id)
                                VALUES (?, ?)
                            """, (vocabulary_id, level_id[0]))

                            linked += result.rowcount

        print("\nImport selesai!")
        print("Entri JIDict cocok:", matched)
        print("Romaji lama diperbarui:", updated)
        print("Relasi level dibuat:", linked)

        total = db.execute(
            "SELECT COUNT(*) FROM vocabularies"
        ).fetchone()[0]

        empty = db.execute("""
            SELECT COUNT(*) FROM vocabularies
            WHERE romaji IS NULL OR TRIM(romaji) = ''
        """).fetchone()[0]

        print("Total kosakata database:", total)
        print("Romaji masih kosong:", empty)

    finally:
        db.close()


if __name__ == "__main__":
    main()

