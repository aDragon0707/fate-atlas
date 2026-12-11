#!/usr/bin/env python3
"""
Fetch official anime & visual novel key visual posters from Bangumi API v0
for Fate & TYPE-MOON Grand Atlas.
"""

import json
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
POSTER_DIR = ROOT / "assets" / "posters"
MANIFEST_PATH = DATA_DIR / "posters_manifest.json"

HEADERS = {
    "User-Agent": "fate-grand-atlas/1.0 (local-research-archive)",
    "Accept": "application/json",
    "Content-Type": "application/json",
}

# Target posters (workSlug -> list of poster specs to fetch)
POSTER_SPECS = [
    {"key": "fate-zero-1", "work": "fate-zero", "label": "Fate/Zero 第1季", "keyword": "Fate/Zero", "type": 2, "must": "Fate/Zero"},
    {"key": "fate-zero-2", "work": "fate-zero", "label": "Fate/Zero 第2季", "keyword": "Fate/Zero 2nd Season", "type": 2, "must": "2nd"},
    {"key": "fsn-fate-1", "work": "fsn-fate", "label": "Fate/stay night (2006)", "keyword": "Fate/stay night", "type": 2, "must": "Fate/stay night", "avoid": ["Unlimited", "Heaven", "劇場", "剧场"]},
    {"key": "fsn-ubw-1", "work": "fsn-ubw", "label": "UBW 第1季", "keyword": "Fate/stay night [Unlimited Blade Works]", "type": 2, "must": "Unlimited Blade Works", "avoid": ["2nd", "劇場", "剧场"]},
    {"key": "fsn-ubw-2", "work": "fsn-ubw", "label": "UBW 第2季", "keyword": "Fate/stay night [Unlimited Blade Works] 2nd", "type": 2, "must": "2nd"},
    {"key": "fsn-hf-1", "work": "fsn-hf", "label": "HF I 恶兆之花", "keyword": "Heaven's Feel I. presage flower", "type": 2, "must": "presage"},
    {"key": "fsn-hf-2", "work": "fsn-hf", "label": "HF II 迷失之蝶", "keyword": "Heaven's Feel II. lost butterfly", "type": 2, "must": "butterfly"},
    {"key": "fsn-hf-3", "work": "fsn-hf", "label": "HF III 春之歌", "keyword": "Heaven's Feel III. spring song", "type": 2, "must": "spring"},
    {"key": "hollow-ataraxia-1", "work": "hollow-ataraxia", "label": "Fate/hollow ataraxia", "keyword": "Fate/hollow ataraxia", "type": 4, "must": "hollow"},
    {"key": "el-melloi-1", "work": "el-melloi-case-files", "label": "魔眼收集列车 Grace note", "keyword": "ロード・エルメロイII世の事件簿", "type": 2, "must": "エルメロイ"},
    {"key": "apocrypha-1", "work": "fate-apocrypha", "label": "Fate/Apocrypha", "keyword": "Fate/Apocrypha", "type": 2, "must": "Apocrypha"},
    {"key": "fgo-first-order", "work": "fate-grand-order", "label": "序章 First Order", "keyword": "Fate/Grand Order -First Order-", "type": 2, "must": "First Order"},
    {"key": "fgo-camelot", "work": "fate-grand-order", "label": "第六章 卡美洛", "keyword": "神聖円卓領域キャメロット", "type": 2, "must": "キャメロット"},
    {"key": "fgo-babylonia", "work": "fate-grand-order", "label": "第七章 巴比伦尼亚", "keyword": "絶対魔獣戦線バビロニア", "type": 2, "must": "バビロニア"},
    {"key": "fgo-solomon", "work": "fate-grand-order", "label": "终局特异点 所罗门", "keyword": "終局特異点 冠位時間神殿ソロモン", "type": 2, "must": "ソロモン"},
    {"key": "extra-le-1", "work": "fate-extra-last-encore", "label": "EXTRA Last Encore", "keyword": "Fate/EXTRA Last Encore", "type": 2, "must": "Last Encore"},
    {"key": "strange-fake-1", "work": "fate-strange-fake", "label": "Whispers of Dawn / TV", "keyword": "Fate/strange Fake", "type": 2, "must": "strange Fake"},
    {"key": "prisma-illya-1", "work": "prisma-illya", "label": "魔法少女☆伊莉雅", "keyword": "プリズマ☆イリヤ", "type": 2, "must": "プリズマ"},
    {"key": "prisma-illya-snow", "work": "prisma-illya", "label": "剧场版 雪下的誓言", "keyword": "プリズマ☆イリヤ 雪下の誓い", "type": 2, "must": "雪下"},
    {"key": "emiya-gohan-1", "work": "emiya-gohan-carnival", "label": "卫宫家今天的饭", "keyword": "衛宮さんちの今日のごはん", "type": 2, "must": "衛宮"},
    {"key": "carnival-1", "work": "emiya-gohan-carnival", "label": "幻想嘉年华", "keyword": "カーニバル・ファンタズム", "type": 2, "must": "ファンタズム"},
    {"key": "knk-1", "work": "kara-no-kyoukai", "label": "空之境界 俯瞰风景", "keyword": "空の境界 第一章 俯瞰風景", "type": 2, "must": "俯瞰"},
    {"key": "knk-5", "work": "kara-no-kyoukai", "label": "空之境界 矛盾螺旋", "keyword": "空の境界 第五章 矛盾螺旋", "type": 2, "must": "矛盾螺旋"},
    {"key": "tsukihime-1", "work": "tsukihime", "label": "月姬 -A piece of blue glass moon-", "keyword": "月姫 -A piece of blue glass moon-", "type": 4, "must": "blue glass"},
    {"key": "mahoyo-1", "work": "mahoutsukai-no-yoru", "label": "魔法使之夜", "keyword": "魔法使いの夜", "type": 4, "must": "魔法使いの夜"},
]

PINNED_SUBJECT_IDS = {
    "fate-zero-2": 67181,
    "fsn-ubw-2": 109386,
    "fgo-first-order": 196773,
    "tsukihime-1": 385984,
}


def api_post(url: str, payload: dict) -> dict:
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=HEADERS, method="POST")
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def api_get(url: str) -> dict:
    req = urllib.request.Request(url, headers=HEADERS, method="GET")
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def download_binary(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = resp.read()
        if resp.status == 200 and len(data) > 4000:
            return data
    raise RuntimeError(f"Bad image from {url}")


def pick_best(spec: dict, items: list):
    must = spec.get("must", "").lower()
    avoid = [a.lower() for a in spec.get("avoid", [])]
    best = None
    best_sc = -999
    for it in items:
        imgs = it.get("images") or {}
        if not (imgs.get("large") or imgs.get("common")):
            continue
        blob = f"{it.get('name','')} {it.get('name_cn','')}".lower()
        sc = 0
        if must and must in blob:
            sc += 50
        for av in avoid:
            if av in blob:
                sc -= 60
        # prefer popular canonical entries
        rating_total = (it.get("rating") or {}).get("total", 0)
        sc += min(rating_total / 200.0, 40)
        if sc > best_sc:
            best_sc = sc
            best = it
    return best


def main():
    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    existing = {}
    if MANIFEST_PATH.exists():
        try:
            existing = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing = {}

    manifest = {}
    for idx, spec in enumerate(POSTER_SPECS, 1):
        key = spec["key"]
        out_path = POSTER_DIR / f"{key}.jpg"
        if key not in PINNED_SUBJECT_IDS and key in existing and out_path.exists() and out_path.stat().st_size > 4000:
            manifest[key] = existing[key]
            print(f"[{idx:02d}/{len(POSTER_SPECS)}] CACHE {key:20s} -> sub:{manifest[key]['bgm_subject_id']}")
            continue
        try:
            if key in PINNED_SUBJECT_IDS:
                chosen = api_get(f"https://api.bgm.tv/v0/subjects/{PINNED_SUBJECT_IDS[key]}")
            else:
                res = api_post(
                    "https://api.bgm.tv/v0/search/subjects?limit=8",
                    {"keyword": spec["keyword"], "filter": {"type": [spec["type"]]}},
                )
                chosen = pick_best(spec, res.get("data") or [])
            if not chosen:
                print(f"[{idx:02d}/{len(POSTER_SPECS)}] MISS  {key}")
                continue
            imgs = chosen.get("images") or {}
            img_url = imgs.get("large") or imgs.get("common")
            data = download_binary(img_url)
            out_path.write_bytes(data)
            manifest[key] = {
                "key": key,
                "work": spec["work"],
                "label": spec["label"],
                "bgm_subject_id": chosen["id"],
                "bgm_name": chosen.get("name", ""),
                "bgm_name_cn": chosen.get("name_cn", ""),
                "local_path": f"assets/posters/{key}.jpg",
                "bytes": len(data),
            }
            print(f"[{idx:02d}/{len(POSTER_SPECS)}] OK    {key:20s} -> sub:{chosen['id']:6d} | {chosen.get('name','')[:38]:38s} | {len(data):6d}B")
            time.sleep(0.15)
        except Exception as exc:
            print(f"[{idx:02d}/{len(POSTER_SPECS)}] FAIL  {key:20s} -> {exc}")

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved {len(manifest)}/{len(POSTER_SPECS)} posters to {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
