
import json
import sqlite3
import shutil
from pathlib import Path
from datetime import datetime

BASE = Path(__file__).resolve().parent.parent

DB_PATH = BASE / "database" / "kotoba.db"
FRONTEND_DB = BASE / "frontend" / "public" / "kotoba.db"

SOURCE_FILES = [
    BASE / "dataset" / "jlpt" / "source" / "n5.json",
    BASE / "dataset" / "jlpt" / "source" / "n4.json"
]


def load_source():
    source = {}

    for filename in SOURCE_FILES:
        with open(filename, encoding="utf-8") as f:
            entries = json.load(f)

        for item in entries:
            word = item.get("word", "").strip()
            reading = item.get("reading", "").strip()
            pos = item.get("pos", [])

            if not word or not pos:
                continue

            key = (word, reading)
            source.setdefault(key, set()).update(pos)

    return source


def main():
    if not DB_PATH.exists():
        raise FileNotFoundError(DB_PATH)

    for filename in SOURCE_FILES:
        if not filename.exists():
            raise FileNotFoundError(filename)

    # Backup database sebelum perubahan
    backup_path = DB_PATH.with_name(
        f"kotoba-before-pos-{datetime.now():%Y%m%d-%H%M%S}.db"
    )

    shutil.copy2(DB_PATH, backup_path)
    print("Backup dibuat:", backup_path.name)

    source = load_source()

    db = sqlite3.connect(DB_PATH)

    updated = 0
    unmatched = 0

    try:
        with db:
            vocabularies = db.execute("""
                SELECT id, expression, reading
                FROM vocabularies
            """).fetchall()

            for vocab_id, expression, reading in vocabularies:
                key = (expression, reading or "")
                pos = source.get(key)

                if not pos:
                    unmatched += 1
                    continue

                value = json.dumps(
                    sorted(pos),
                    ensure_ascii=False
                )

                db.execute("""
                    UPDATE vocabularies
                    SET part_of_speech = ?
                    WHERE id = ?
                """, (value, vocab_id))

                updated += 1

        db.execute("PRAGMA optimize")

    except Exception:
        db.close()
        raise

    db.close()

    # Sinkronisasi database frontend
    shutil.copy2(DB_PATH, FRONTEND_DB)

    print("\n===== IMPORT SELESAI =====")
    print("Total sumber:", len(source))
    print("Berhasil diperbarui:", updated)
    print("Tidak ditemukan:", unmatched)
    print("Frontend database: tersinkronisasi")


if __name__ == "__main__":
    main()
