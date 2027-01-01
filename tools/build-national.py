"""Build one compact, searchable directory per mainland city outside Shanghai."""

import argparse
import csv
import hashlib
import io
import json
import re
import runpy
import unicodedata
from collections import Counter
from functools import lru_cache
from itertools import groupby, zip_longest
from pathlib import Path
from urllib.request import urlopen

from pypinyin import lazy_pinyin, load_phrases_dict, load_single_dict


# Share the exact source revision, checksums and picker rules with Shanghai.
snapshot = runpy.run_path(str(Path(__file__).with_name("build-divisions.py")))
DATA = snapshot["DATA"]
OUTPUT = DATA / "mainland"
SHANGHAI = "3101"
PADDING = {"350527000", "350527000000"}
DIRECT = {"4190", "4290", "4690", "6590"}
LENGTHS = {"provinceCode": 2, "cityCode": 4, "areaCode": 6, "streetCode": 9}


def rows(table, digits, folder):
    if folder:
        raw = (folder / f"{table}.csv").read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/{snapshot['REPO']}/{snapshot['COMMIT']}/dist/{table}.csv"
        with urlopen(url, timeout=120) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != snapshot["CHECKSUMS"][table]:
        raise ValueError(f"Wrong snapshot: {table}.csv")
    previous = ""
    with io.TextIOWrapper(io.BytesIO(raw), encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            code = row["code"]
            if (len(code) != digits or not code.isdigit() or code <= previous or not row["name"].strip()
                    or any(row[key] != code[:n] for key, n in LENGTHS.items() if n < digits)):
                raise ValueError(f"Invalid, duplicate or unordered {table} record: {row}")
            previous = code
            if code in PADDING:
                if row["name"] != "金门县":
                    raise ValueError("Unexpected zero-padded name")
                continue
            yield row


def city_key(row):
    code = row["code"]
    if code[:4] in DIRECT:
        return code[:6]
    return "5001" if code.startswith("5002") else code[:4]


# Geographic readings. These keys help with search and never replace source names.
load_single_dict({ord(word): reading for word, reading in {
    "长": "cháng", "都": "dū", "什": "shí", "卡": "kǎ", "勒": "lè",
}.items()})
load_phrases_dict({word: [[part] for part in phrase.split()] for word, phrase in {
    "长子县": "zhǎng zǐ xiàn", "弓长岭": "gōng cháng lǐng", "朝阳县": "cháo yáng xiàn",
    "单县": "shàn xiàn", "南乐县": "nán lè xiàn", "民乐县": "mín lè xiàn",
    "荥经县": "yíng jīng xiàn", "大城县": "dài chéng xiàn", "曾都区": "zēng dū qū",
    "浪卡子": "làng kǎ zǐ", "重庆": "chóng qìng", "长治": "cháng zhì",
}.items()})


@lru_cache(maxsize=65536)
def roman(name):
    text = "".join(lazy_pinyin(unicodedata.normalize("NFKC", name)))
    return re.sub("[^a-z0-9]", "", text.lower().replace("ü", "v"))


def kind(code):
    """NBS statistical divisions, section II.2. Codes 198 and 398 are level-specific."""
    n = int(code[-3:])
    if not 1 <= n <= 599:
        raise ValueError(f"Unknown suffix: {code}")
    if len(code) == 9:
        if n == 198 or n >= 400:
            return "other"
        return "street" if n < 100 else "town" if n < 200 else "township"
    if n == 398 or n >= 400:
        return "other"
    return "community" if n < 200 else "village"


def build_city(areas, streets, villages):
    districts = {}
    towns = {}
    totals = Counter()
    for row in areas:
        code, name = row["code"], row["name"]
        districts[code] = [code, name, roman(name), []]
    for row in streets:
        code, name = row["code"], row["name"]
        category = kind(code)
        towns[code] = [code, name, roman(name), category, []]
        districts[row["areaCode"]][-1].append(towns[code])
        totals["towns"] += category != "other"
    for row in villages:
        code, name = row["code"], row["name"]
        category = kind(code)
        towns[row["streetCode"]][-1].append([code, name, roman(name), category])
        totals[category] += 1
    if (any(not d[-1] for c, d in districts.items() if c != "350527")
            or any(not t[-1] for t in towns.values())):
        raise ValueError("Unexpected incomplete hierarchy")
    counts = {
        "districts": len(districts), "towns": totals["towns"], "allTowns": len(towns),
        "units": totals["community"] + totals["village"] + totals["other"],
        "community": totals["community"], "village": totals["village"],
    }
    return {"districts": list(districts.values())}, counts


def compact(value):
    return (json.dumps(value, separators=(",", ":"), ensure_ascii=False) + "\n").encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Directory of the five pinned CSV files")
    parser.add_argument("--check", action="store_true", help="Compare all city files without replacing any")
    parser.add_argument("--summary", type=Path, help="Write separate counts including Shanghai")
    args = parser.parse_args()
    areas = list(rows("areas", 6, args.source_dir))
    picker = snapshot["build_cities"](rows("provinces", 2, args.source_dir), rows("cities", 4, args.source_dir), areas)
    expected = {c["code"] for group in picker[:31] for c in group["cities"]}
    current = {c["code"]: c["name"] for group in json.loads((DATA / "cities.json").read_text(encoding="utf-8"))
               for c in group["cities"] if c["code"][:2] not in {"71", "81", "82"}}
    if current != {c["code"]: c["name"] for g in picker[:31] for c in g["cities"]}:
        raise ValueError("Local mainland city picker differs from snapshot")
    streams = [areas, rows("streets", 9, args.source_dir), rows("villages", 12, args.source_dir)]
    summary = {}
    if not args.check:
        OUTPUT.mkdir(exist_ok=True)
    for batches in zip_longest(*(groupby(stream, city_key) for stream in streams)):
        if None in batches or len({key for key, _ in batches}) != 1:
            raise ValueError("Missing or mismatched city group")
        code = batches[0][0]
        if code not in expected or code in summary:
            raise ValueError(f"Unexpected or repeated city: {code}")
        data, summary[code] = build_city(*(group for _, group in batches))
        if code == SHANGHAI:
            continue
        path = OUTPUT / f"{code}.json"
        body = compact(data)
        if args.check:
            if path.read_bytes().replace(b"\r\n", b"\n") != body:
                raise ValueError(f"Unexpected content: {path.name}")
        else:
            path.write_bytes(body)
    if set(summary) != expected or {p.stem for p in OUTPUT.glob("*.json")} != expected - {SHANGHAI}:
        raise ValueError("City directory coverage mismatch")
    totals = Counter()
    for counts in summary.values():
        totals.update(counts)
    if totals != dict(districts=2978, towns=38630, allTowns=41351, units=620572, community=124649, village=487141):
        raise ValueError(f"Check snapshot totals: {totals}")
    if args.summary:
        args.summary.write_bytes(compact(summary))
    print(f"{len(summary) - 1} new city directories, totals including Shanghai: {dict(totals)}")


if __name__ == "__main__":
    main()
