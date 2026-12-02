
import json
import csv
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(BASE, "dataset", "jlpt", "source")
OUTPUT = os.path.join(BASE, "dataset", "jlpt")

for level in ["n5", "n4"]:
    input_path = os.path.join(SOURCE, f"{level}.json")
    output_path = os.path.join(OUTPUT, f"{level}.csv")

    with open(input_path, encoding="utf-8") as file:
        data = json.load(file)

    with open(output_path, "w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["expression", "reading", "jlpt_level"])

        for item in data:
            writer.writerow([
                item.get("word", ""),
                item.get("reading", ""),
                level.upper()
            ])

    print(f"{level.upper()}: {len(data)} kata berhasil diproses")

print("Selesai membuat CSV N5 dan N4.")
