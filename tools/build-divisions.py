"""Build the 2023 Shanghai statistical directory and the national city picker."""

import argparse
import csv
import hashlib
import io
import json
from collections import Counter
from pathlib import Path
from urllib.request import urlopen


DATA = Path(__file__).resolve().parents[1] / "data"
REPO = "modood/Administrative-divisions-of-China"
COMMIT = "c49d495b40ac73eb1a66f6eeae5f8fd10696f035"
CHECKSUMS = {
    "provinces": "b17e76dab634e24e0f56021f15737c0a526dc7f0c4e39d21abeba5a8668383cd",
    "cities": "a9c818e8a5120189173668b40882ce8bf59a7ec2b057c49d7a724a04bec727f2",
    "areas": "169b8d99654c28cbd285e771e00688837f77af8d50c2b703592146388d2a99ab",
    "streets": "831dc1c483079cee166717118e57f4b69ef6212c699dbd4bff868b59513ac14b",
    "villages": "31a824829aeef7b472fced6a3f9f8321cbd9fb26661052be98904f9763ec88ce",
}


def read_rows(table, folder):
    if folder:
        raw = (folder / (table + ".csv")).read_bytes()
    else:
        url = f"https://raw.githubusercontent.com/{REPO}/{COMMIT}/dist/{table}.csv"
        with urlopen(url, timeout=120) as response:
            raw = response.read()
    if hashlib.sha256(raw).hexdigest() != CHECKSUMS[table]:
        raise ValueError(f"{table}.csv did not match the pinned snapshot")
    with io.TextIOWrapper(io.BytesIO(raw), encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            if table not in ("streets", "villages") or row["provinceCode"] == "31":
                yield row


def item(row):
    return {"name": row["name"], "code": row["code"]}


def build_cities(provinces, cities, areas):
    groups = {p["code"]: {**item(p), "cities": []} for p in provinces}
    for city in cities:
        province = groups[city["provinceCode"]]
        code = city["code"]
        if province["code"] in ("11", "12", "31", "50"):
            # Combine Chongqing's two statistical buckets under one municipal entry.
            if not province["cities"]:
                province["cities"].append({"name": province["name"], "code": code})
        elif code in ("4190", "4290", "4690", "6590"):
            province["cities"].extend(item(a) for a in areas if a["cityCode"] == code)
        else:
            province["cities"].append(item(city))
    # Regional placeholders only. The four-digit values are UI keys, not new codes.
    for code, name in [("71", "台湾省"), ("81", "香港特别行政区"), ("82", "澳门特别行政区")]:
        groups[code] = {"name": name, "code": code, "cities": [{"name": name, "code": code + "00"}]}
    entries = [c["code"] for group in groups.values() for c in group["cities"]]
    if len(groups) != 34 or len(entries) != 372 or len(set(entries)) != 372 or not all(g["cities"] for g in groups.values()):
        raise ValueError("Check regional selectors")
    return list(groups.values())


def classify(code, township):
    # NBS 2009 rules, section 2.2. Names alone are ambiguous for 24 Shanghai units.
    n = int(code[-3:])
    if not 1 <= n <= 599:
        raise ValueError(f"Unknown statistical suffix: {code}")
    if n == (198 if township else 398):
        raise ValueError(f"Directly administered units require a separate category: {code}")
    if township:
        return {"kind": "street" if n < 100 else "town" if n < 200 else "township" if n < 400 else "other"}
    if n < 400:
        return {"kind": "community" if n < 200 else "village"}
    subtype = {498: "virtualCommunity", 598: "virtualArea"}.get(n)
    return {"kind": "other", "subtype": subtype or ("communityLike" if n < 500 else "villageLike")}


def build_divisions(areas, streets, villages):
    districts = {r["code"]: {**item(r), "towns": []} for r in areas if r["provinceCode"] == "31"}
    towns, units = {}, {}
    for rows, index, parents, parent_key, children, digits in (
        (streets, towns, districts, "areaCode", "towns", 9),
        (villages, units, towns, "streetCode", "units", 12),
    ):
        for row in rows:
            code, parent = row["code"], row[parent_key]
            if not (code.isdigit() and len(code) == digits and code[:-3] == parent and code not in index
                    and row["areaCode"] == code[:6] and row["name"].strip()):
                raise ValueError(f"Invalid unit: {row}")
            child = {**item(row), **classify(code, digits == 9)}
            if digits == 9:
                child["units"] = []
            index[code] = child
            parents[parent][children].append(child)
    if len(districts) != 16 or not all(d["towns"] for d in districts.values()) or not all(t["units"] for t in towns.values()):
        raise ValueError("Incomplete hierarchy")
    if Counter(t["kind"] for t in towns.values()) != dict(street=107, town=106, township=2, other=19):
        raise ValueError("Unexpected township-level totals")
    if Counter(u.get("subtype", u["kind"]) for u in units.values()) != dict(
        community=4917, village=1555, communityLike=24, virtualCommunity=8, virtualArea=5
    ):
        raise ValueError("Unexpected village-level totals")
    return {
        "year": "2023", "asOf": "2023-06-30",
        "source": "国家统计局 2023 年统计用区划代码（modood 归档）",
        "url": f"https://github.com/{REPO}/tree/{COMMIT}",
        "districts": list(districts.values()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Local directory containing the five original CSVs")
    parser.add_argument("--check", action="store_true", help="Compare against the bundled files without writing")
    args = parser.parse_args()
    provinces, cities, areas, streets, villages = (read_rows(t, args.source_dir) for t in CHECKSUMS)
    areas = list(areas)
    picker = build_cities(provinces, cities, areas)
    sh = build_divisions(areas, streets, villages)
    for file, value in (("cities.json", picker), ("divisions.json", sh)):
        raw = (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
        if args.check:
            if (DATA / file).read_text(encoding="utf-8") != raw.decode("utf-8"):
                raise ValueError(f"Bundled {file} differs from the snapshot")
        else:
            (DATA / file).write_bytes(raw)
    print(f"City picker: {len(picker)} groups, {sum(len(g['cities']) for g in picker)} entries")
    print("Shanghai: 16 districts / 234 township-level records / 6509 village-level records")


if __name__ == "__main__":
    main()
