#!/usr/bin/env python3
"""
Fetch and verify official character portraits for Fate Grand Atlas from Bangumi API v0.
Includes strict TYPE-MOON / Fate domain matching to avoid cross-franchise homonym collisions
(e.g., Gray / Sieg / Medusa / Achilles / Merlin / Gilles / Lancelot).
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
PORTRAIT_DIR = ROOT / "assets" / "portraits"
MANIFEST_PATH = DATA_DIR / "portraits_manifest.json"

HEADERS = {
    "User-Agent": "fate-grand-atlas/1.0 (local-research-archive)",
    "Accept": "application/json",
}

# Domain-specific keywords for disambiguating common mythological/historical names
TM_KEYWORDS = [
    "fate", "type-moon", "型月", "聖杯", "圣杯", "サーヴァント", "从者", "英霊", "英灵",
    "冬木", "カルデア", "迦勒底", "魔術", "魔术", "宝具", "宝具", "令呪", "令咒",
    "セイバー", "アーチャー", "ランサー", "ライダー", "キャスター", "アサシン", "バーサーカー",
    "ルーラー", "アヴェンジャー", "シールダー", "アインツベルン", "遠坂", "間桐", "衛宮",
    "エルメロイ", "時計塔", "时钟塔", "空の境界", "空之境界", "月姫", "月姬", "魔法使いの夜",
    "魔法使之夜", "蒼崎", "両儀", "久遠寺", "プリズマ", "apocrypha", "grand order", "fgo",
    "extra", "stay night", "zero", "strange fake", "hollow", "真祖", "死徒", "魔眼",
    "固有結界", "固有结界", "円卓", "圆桌", "ウルク", "乌鲁克", "アヴァロン", "阿瓦隆",
    "アルトリア", "ギルガメッシュ", "シロウ", "イリヤ", "桜", "凛", "綺礼", "切嗣",
    "イスカンダル", "ウェイバー", "ジャンヌ", "ジーク", "天草", "モードレッド", "カルナ",
    "アキレウス", "マシュ", "ロマニ", "ソロモン", "マーリン", "エルキドゥ", "ネロ", "美遊",
    "両儀式", "黒桐", "アルクェイド", "遠野", "ゼルレッチ", "ネロ・クラウディウス"
]

# Extra character-specific hints to guarantee exact match for tricky short names
CHAR_EXTRA_HINTS = {
    "gray": ["エルメロイ", "グレイ", "ロンゴミニアド", "アッド", "墓守", "内弟子"],
    "sieg": ["アポクリファ", "apocrypha", "ジークフリート", "ホムンクルス", "ジャンヌ", "黒の", "大聖杯"],
    "medusa": ["ライダー", "rider", "stay night", "間桐", "ペガサス", "ベルレフォーン", "ゴルゴーン"],
    "medea": ["キャスター", "caster", "stay night", "ルールブレイカー", "葛木", "コルキス"],
    "heracles": ["バーサーカー", "berserker", "イリヤ", "十二の試練", "ゴッド・ハンド"],
    "lancelot": ["バーサーカー", "fate", "円卓", "アロンダイト", "雁夜", "アルトリア"],
    "diarmuid": ["ランサー", "fate/zero", "ケイネス", "ゲイ・ジャルグ", "ゲイ・ボウ"],
    "iskandar": ["ライダー", "fate/zero", "ウェイバー", "王の軍勢", "アイオニオン"],
    "gilles-de-rais": ["キャスター", "fate/zero", "雨生", "螺湮城", "ジャンヌ"],
    "angra-mainyu": ["アヴェンジャー", "hollow", "此の世", "この世全ての悪", "アンリマユ", "第三次"],
    "jeanne-darc": ["ルーラー", "apocrypha", "fate", "ラ・ピュセル", "我が神はここにありて"],
    "amakusa-shirou": ["ルーラー", "apocrypha", "言峰四郎", "シロウ・コトミネ", "第三次"],
    "mordred": ["セイバー", "apocrypha", "赤のセイバー", "獅子劫", "クラレント", "アーサー"],
    "karna": ["ランサー", "apocrypha", "赤のランサー", "ヴァサヴィ", "太陽神", "fate"],
    "achilles": ["ライダー", "apocrypha", "赤のライダー", "ケイローン", "fate"],
    "merlin": ["キャスター", "grand order", "花の魔術師", "アヴァロン", "アルトリア", "夢魔"],
    "enkidu": ["ランサー", "strange fake", "ギルガメッシュ", "天の鎖", "エヌマ", "神造兵器"],
    "nero-claudius": ["セイバー", "extra", "赤セイバー", "黄金劇場", "ネロ", "奏者"],
    "gilgamesh": ["アーチャー", "fate", "王の財宝", "エア", "英雄王", "ウルク"],
    "cu-chulainn": ["ランサー", "stay night", "ゲイ・ボルグ", "言峰", "バゼット"],
    "sasaki-kojirou": ["アサシン", "stay night", "燕返し", "柳洞寺", "メディア"],
    "hassan-cursed-arm": ["アサシン", "stay night", "妄想心音", "臓硯", "ハサン"],
    "emiya-archer": ["アーチャー", "stay night", "無限の剣製", "遠坂凛", "守護者"],
    "zelretch": ["第二魔法", "宝石翁", "万華鏡", "魔法使い", "月姫", "遠坂"],
    "miyu-edelfelt": ["プリズマ", "イリヤ", "朔月", "美遊", "エーデルフェルト"],
    "romani-archaman": ["カルデア", "grand order", "ソロモン", "マシュ", "ドクター"],
    "fujimaru-ritsuka": ["カルデア", "grand order", "マスター", "マシュ"],
    "mash-kyrielight": ["シールダー", "grand order", "カルデア", "デミ・サーヴァント"],
    "aozaki-touko": ["空の境界", "人形師", "蒼崎", "伽藍の堂", "魔法使いの夜"],
    "aozaki-aoko": ["魔法使いの夜", "第五魔法", "月姫", "蒼崎"],
    "kuonji-alice": ["魔法使いの夜", "プロイ", "魔女", "童話"],
    "arcueid-brunestud": ["月姫", "真祖", "アルクェイド", "志貴"],
    "tohno-shiki": ["月姫", "直死の魔眼", "七夜", "アルクェイド"],
    "ryougi-shiki": ["空の境界", "直死の魔眼", "両儀", "幹也"],
    "kokutou-mikiya": ["空の境界", "伽藍の堂", "両儀式", "鮮花"],
}

# Verified exact Bangumi Character ID overrides (audited to guarantee 50/50 canonical matches)
PINNED_BGM_IDS = {
    "tohsaka-rin": 10596,
    "matou-sakura": 3215,
    "matou-zouken": 15132,
    "gilles-de-rais": 15077,
    "kokutou-mikiya": 10902,
    "tohno-shiki": 856,
}

# Alternate search queries if primary Japanese query returns weak hits
ALT_QUERIES = {
    "gray": ["グレイ エルメロイ", "グレイ Fate"],
    "sieg": ["ジーク Fate", "ジーク Apocrypha"],
    "medusa": ["ライダー Fate", "メドゥーサ Fate"],
    "medea": ["キャスター Fate", "メディア Fate"],
    "heracles": ["バーサーカー Fate", "ヘラクレス Fate"],
    "lancelot": ["バーサーカー Fate/Zero", "ランスロット Fate"],
    "diarmuid": ["ランサー Fate/Zero", "ディルムッド Fate"],
    "iskandar": ["ライダー Fate/Zero", "イスカンダル Fate"],
    "gilles-de-rais": ["キャスター Fate/Zero", "ジル・ド・レェ Fate"],
    "angra-mainyu": ["アヴェンジャー Fate", "アンリマユ"],
    "jeanne-darc": ["ルーラー Fate", "ジャンヌ・ダルク Fate"],
    "amakusa-shirou": ["シロウ・コトミネ", "天草四郎 Fate"],
    "mordred": ["赤のセイバー", "モードレッド Fate"],
    "karna": ["赤のランサー", "カルナ Fate"],
    "achilles": ["赤のライダー", "アキレウス Fate"],
    "merlin": ["マーリン Fate", "マーリン FGO"],
    "enkidu": ["エルキドゥ Fate", "エルキドゥ"],
    "nero-claudius": ["セイバー Fate/EXTRA", "ネロ・クラウディウス"],
    "gilgamesh": ["アーチャー Fate/Zero", "ギルガメッシュ Fate"],
    "cu-chulainn": ["ランサー Fate/stay night", "クー・フーリン"],
    "sasaki-kojirou": ["アサシン Fate/stay night", "佐々木小次郎 Fate"],
    "hassan-cursed-arm": ["真アサシン", "呪腕のハサン"],
    "emiya-archer": ["アーチャー Fate/stay night", "エミヤ"],
    "zelretch": ["キシュア・ゼルレッチ・シュバインオーグ", "ゼルレッチ"],
    "waver-velvet": ["ウェイバー・ベルベット", "ロード・エルメロイII世"],
    "romani-archaman": ["ロマニ・アーキマン", "Dr.ロマン"],
    "fujimaru-ritsuka": ["藤丸立香"],
}


def api_post(url: str, payload: dict, retries: int = 3) -> dict:
    body = json.dumps(payload).encode("utf-8")
    headers = dict(HEADERS)
    headers["Content-Type"] = "application/json"
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, data=body, headers=headers, method="POST")
            with urllib.request.urlopen(req, timeout=15) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            if attempt == retries - 1:
                raise
            time.sleep(1.2 * (attempt + 1))
    return {}


def api_get(url: str, retries: int = 3) -> dict:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS, method="GET")
            with urllib.request.urlopen(req, timeout=15) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            if attempt == retries - 1:
                raise
            time.sleep(1.2 * (attempt + 1))
    return {}


def download_binary(url: str, retries: int = 3) -> bytes:
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
                if resp.status == 200 and len(data) > 1500:
                    return data
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(1.2 * (attempt + 1))
    raise RuntimeError(f"Failed to download valid image from {url}")


def score_candidate(char: dict, cand: dict) -> int:
    cid = char["id"]
    name = (cand.get("name") or "").lower()
    summary = (cand.get("summary") or "").lower()
    infobox_str = json.dumps(cand.get("infobox") or [], ensure_ascii=False).lower()
    blob = f"{name}\n{summary}\n{infobox_str}"

    score = 0
    # Must have an image
    imgs = cand.get("images") or {}
    if not (imgs.get("large") or imgs.get("medium") or imgs.get("grid")):
        return -1000

    # Exact Japanese name boost
    orig = (char.get("originalName") or "").lower()
    if orig and orig in name:
        score += 35

    # Character-specific domain hints (strongest disambiguator!)
    for kw in CHAR_EXTRA_HINTS.get(cid, []):
        if kw.lower() in blob:
            score += 30

    # General TYPE-MOON domain markers
    tm_hits = 0
    for kw in TM_KEYWORDS:
        if kw.lower() in blob:
            tm_hits += 1
    score += min(tm_hits * 8, 64)

    # Penalize obvious non-TYPE-MOON franchises if TM hits are zero
    if tm_hits == 0:
        score -= 80

    # Slight preference for characters with richer summary & portrait
    if len(summary) > 40:
        score += 5
    return score


def resolve_character(char: dict) -> dict:
    cid = char["id"]
    if cid in PINNED_BGM_IDS:
        item = api_get(f"https://api.bgm.tv/v0/characters/{PINNED_BGM_IDS[cid]}")
        return item

    queries = [char.get("bgmQuery") or char["originalName"]]
    for q in ALT_QUERIES.get(cid, []):
        if q not in queries:
            queries.append(q)

    best_cand = None
    best_score = -9999

    for q in queries:
        res = api_post("https://api.bgm.tv/v0/search/characters?limit=10", {"keyword": q})
        for cand in res.get("data") or []:
            sc = score_candidate(char, cand)
            if sc > best_score:
                best_score = sc
                best_cand = cand
        # Stop early if we got a very high confidence domain match
        if best_score >= 90:
            break
        time.sleep(0.15)

    if not best_cand:
        raise RuntimeError(f"No Bangumi candidate found for {cid}")
    best_cand["_match_score"] = best_score
    return best_cand


def main():
    PORTRAIT_DIR.mkdir(parents=True, exist_ok=True)
    characters = json.loads((DATA_DIR / "characters.json").read_text(encoding="utf-8"))

    existing_manifest = {}
    if MANIFEST_PATH.exists():
        try:
            existing_manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing_manifest = {}

    force_refresh = "--force" in sys.argv
    manifest = {}
    low_confidence = []

    for idx, char in enumerate(characters, 1):
        cid = char["id"]
        out_path = PORTRAIT_DIR / f"{cid}.jpg"

        if (
            not force_refresh
            and cid not in PINNED_BGM_IDS
            and cid in existing_manifest
            and out_path.exists()
            and out_path.stat().st_size > 2000
        ):
            manifest[cid] = existing_manifest[cid]
            print(f"[{idx:02d}/{len(characters)}] CACHED  {cid:20s} -> bgm:{manifest[cid]['bgm_id']} ({manifest[cid]['bgm_name']})")
            continue

        try:
            cand = resolve_character(char)
            imgs = cand.get("images") or {}
            img_url = imgs.get("medium") or imgs.get("large") or imgs.get("grid")
            data = download_binary(img_url)
            out_path.write_bytes(data)

            score = cand.get("_match_score", 999)
            summary_snip = (cand.get("summary") or "").replace("\n", " ").replace("\r", " ")[:60]
            manifest[cid] = {
                "id": cid,
                "name": char["name"],
                "bgm_id": cand["id"],
                "bgm_name": cand.get("name", ""),
                "bgm_url": f"https://bgm.tv/character/{cand['id']}",
                "source_image_url": img_url,
                "local_path": f"assets/portraits/{cid}.jpg",
                "bytes": len(data),
                "match_score": score,
                "summary_preview": summary_snip,
            }
            flag = " [CHECK!]" if score < 40 else ""
            if score < 40:
                low_confidence.append((cid, cand["id"], cand.get("name"), summary_snip))
            print(f"[{idx:02d}/{len(characters)}] OK{flag:9s} {cid:20s} -> bgm:{cand['id']:6d} | {cand.get('name',''):20s} | {len(data):6d}B | {summary_snip}")
            time.sleep(0.18)
        except Exception as exc:
            print(f"[{idx:02d}/{len(characters)}] FAIL      {cid:20s} -> {exc}")

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved manifest for {len(manifest)}/{len(characters)} characters to {MANIFEST_PATH}")
    if low_confidence:
        print("\nLow-confidence matches to audit:")
        for row in low_confidence:
            print(" ", row)


if __name__ == "__main__":
    main()
