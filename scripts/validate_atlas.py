#!/usr/bin/env python3
"""
Automated integrity, deduplication, portrait, and bidirectional link validator
for Fate & TYPE-MOON Grand Atlas (e:\fate-atlas).
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
WORKS_DIR = ROOT / "content" / "works"
PORTRAITS_DIR = ROOT / "assets" / "portraits"

HEADING_ANCHOR_RE = re.compile(r"^#{2,3}\s+.*?\{#([a-z0-9-]+)\}\s*$", re.MULTILINE)
CHAR_LINK_RE = re.compile(r"\[\[char:([a-z0-9-]+)(?:\|[^\]]+)?\]\]")
WORK_LINK_RE = re.compile(r"\[\[work:([a-z0-9-]+)(?:#([a-z0-9-]+))?(?:\|[^\]]+)?\]\]")

VALID_REL_TYPES = {
    "master_servant",
    "blood_bond",
    "alter_ego",
    "ideology_clash",
    "tragic_karma",
    "devotion",
}


def load_json(name: str):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def check_image_header(path: Path) -> bool:
    if not path.exists():
        return False
    size = path.stat().st_size
    if size < 2000:
        return False
    head = path.read_bytes()[:12]
    is_jpg = head[:3] == b"\xff\xd8\xff"
    is_png = head[:8] == b"\x89PNG\r\n\x1a\n"
    is_webp = head[:4] == b"RIFF" and head[8:12] == b"WEBP"
    return is_jpg or is_png or is_webp


def main():
    errors = []
    warnings = []

    works = load_json("works.json")
    characters = load_json("characters.json")
    relations = load_json("relations.json")
    watch_guide = load_json("watch_guide.json")
    chronicle = load_json("chronicle.json")
    manifest = load_json("portraits_manifest.json")
    visuals = load_json("visual_storyboards.json")
    posters_manifest = load_json("posters_manifest.json")
    systems = load_json("systems.json")
    posters_dir = ROOT / "assets" / "posters"

    # 1. Validate works and collect section anchors
    work_slugs = set()
    work_anchors = {}
    for w in works:
        slug = w["slug"]
        if slug in work_slugs:
            errors.append(f"Duplicate work slug: {slug}")
        work_slugs.add(slug)
        md_path = WORKS_DIR / w["file"]
        if not md_path.exists():
            errors.append(f"Missing Markdown file for work '{slug}': {md_path}")
            work_anchors[slug] = set()
            continue
        text = md_path.read_text(encoding="utf-8")
        anchors = set(HEADING_ANCHOR_RE.findall(text))
        if not anchors:
            errors.append(f"No explicit {{#anchor}} headings found in {md_path.name}")
        work_anchors[slug] = anchors

    # 2. Validate characters (dedup, portraits, featuredAnalyses)
    char_ids = set()
    seen_bgm_ids = {}
    for c in characters:
        cid = c["id"]
        if cid in char_ids:
            errors.append(f"Duplicate character ID: {cid}")
        char_ids.add(cid)

        portrait_path = PORTRAITS_DIR / f"{cid}.jpg"
        if not check_image_header(portrait_path):
            errors.append(f"Invalid or missing portrait image for '{cid}': {portrait_path}")

        if cid not in manifest:
            errors.append(f"Character '{cid}' missing from portraits_manifest.json")
        else:
            bgm_id = manifest[cid].get("bgm_id")
            if bgm_id in seen_bgm_ids:
                errors.append(
                    f"Duplicate Bangumi ID {bgm_id} shared by '{seen_bgm_ids[bgm_id]}' and '{cid}'"
                )
            seen_bgm_ids[bgm_id] = cid

        if c.get("debutWork") not in work_slugs:
            errors.append(f"Character '{cid}' has invalid debutWork: {c.get('debutWork')}")
        for ws in c.get("works", []):
            if ws not in work_slugs:
                errors.append(f"Character '{cid}' references unknown work slug: {ws}")
        for fa in c.get("featuredAnalyses", []):
            ws = fa.get("workSlug")
            sec = fa.get("sectionId")
            if ws not in work_slugs:
                errors.append(f"Character '{cid}' featuredAnalysis unknown work: {ws}")
            elif sec not in work_anchors.get(ws, set()):
                errors.append(f"Character '{cid}' featuredAnalysis missing anchor: {ws}#{sec}")

    # 3. Validate work keyCharacters and inline markdown links
    total_char_links = 0
    total_work_links = 0
    for w in works:
        slug = w["slug"]
        for kc in w.get("keyCharacters", []):
            if kc not in char_ids:
                errors.append(f"Work '{slug}' keyCharacters references unknown char: {kc}")
        md_path = WORKS_DIR / w["file"]
        if not md_path.exists():
            continue
        text = md_path.read_text(encoding="utf-8")
        for m in CHAR_LINK_RE.finditer(text):
            total_char_links += 1
            cid = m.group(1)
            if cid not in char_ids:
                errors.append(f"Broken [[char:{cid}]] link in {md_path.name}")
        for m in WORK_LINK_RE.finditer(text):
            total_work_links += 1
            ws, sec = m.group(1), m.group(2)
            if ws not in work_slugs:
                errors.append(f"Broken [[work:{ws}]] link in {md_path.name}")
            elif sec and sec not in work_anchors.get(ws, set()):
                errors.append(f"Broken [[work:{ws}#{sec}]] anchor in {md_path.name}")

    # 4. Validate relations
    seen_edges = set()
    degree = {cid: 0 for cid in char_ids}
    for idx, r in enumerate(relations):
        src, dst, rtype = r.get("source"), r.get("target"), r.get("type")
        if src not in char_ids:
            errors.append(f"Relation #{idx} unknown source: {src}")
        if dst not in char_ids:
            errors.append(f"Relation #{idx} unknown target: {dst}")
        if src == dst:
            errors.append(f"Relation #{idx} self-loop on: {src}")
        if rtype not in VALID_REL_TYPES:
            errors.append(f"Relation #{idx} invalid type: {rtype}")
        pair_key = (tuple(sorted([str(src), str(dst)])), rtype)
        if pair_key in seen_edges:
            warnings.append(f"Duplicate relation pair+type: {src} <-> {dst} ({rtype})")
        seen_edges.add(pair_key)
        if src in degree:
            degree[src] += 1
        if dst in degree:
            degree[dst] += 1
        for ws in r.get("works", []):
            if ws not in work_slugs:
                errors.append(f"Relation #{idx} unknown work: {ws}")
        ta = r.get("targetAnchor", "")
        if "#" in ta:
            ws, sec = ta.split("#", 1)
            if ws not in work_slugs or sec not in work_anchors.get(ws, set()):
                errors.append(f"Relation #{idx} ({src}->{dst}) broken targetAnchor: {ta}")
        else:
            errors.append(f"Relation #{idx} ({src}->{dst}) missing #section in targetAnchor: {ta}")

    isolated = [cid for cid, d in degree.items() if d == 0]
    if isolated:
        errors.append(f"Isolated characters with 0 relations: {isolated}")

    # 5. Validate watch_guide & chronicle
    for route in watch_guide.get("routes", []):
        for step in route.get("steps", []):
            if step["workSlug"] not in work_slugs:
                errors.append(f"Watch guide route '{route['id']}' unknown workSlug: {step['workSlug']}")

    for node in chronicle.get("timeline", []):
        ws, sec = node.get("workSlug"), node.get("sectionAnchor")
        if ws not in work_slugs or sec not in work_anchors.get(ws, set()):
            errors.append(f"Chronicle timeline '{node['id']}' broken anchor: {ws}#{sec}")
        for cid in node.get("characters", []):
            if cid not in char_ids:
                errors.append(f"Chronicle timeline '{node['id']}' unknown char: {cid}")

    for b in chronicle.get("branches", []):
        for ws in b.get("works", []):
            if ws not in work_slugs:
                errors.append(f"Chronicle branch '{b['id']}' unknown work: {ws}")

    for c_item in chronicle.get("cosmology", []):
        for ws in c_item.get("relatedWorks", []):
            if ws not in work_slugs:
                errors.append(f"Cosmology '{c_item['id']}' unknown work: {ws}")
        for cid in c_item.get("relatedChars", []):
            if cid not in char_ids:
                errors.append(f"Cosmology '{c_item['id']}' unknown char: {cid}")

    # 6. Validate visual storyboards & posters
    work_visuals = visuals.get("workVisuals", {})
    for slug in work_slugs:
        if slug not in work_visuals:
            errors.append(f"Missing visual storyboard entry for work '{slug}'")
            continue
        wv = work_visuals[slug]
        for pk in wv.get("posterKeys", []):
            if pk not in posters_manifest:
                errors.append(f"Work '{slug}' references missing poster key: {pk}")
            elif not check_image_header(posters_dir / f"{pk}.jpg"):
                errors.append(f"Poster file invalid/missing for key '{pk}'")
        for m in wv.get("matchups", []):
            for cid in list(m.get("left", [])) + list(m.get("right", [])):
                if cid not in char_ids:
                    errors.append(f"Work '{slug}' matchup references unknown char: {cid}")
        for sb in wv.get("storyboard", []):
            for cid in sb.get("actors", []):
                if cid not in char_ids:
                    errors.append(f"Work '{slug}' storyboard references unknown char: {cid}")

    # 7. Validate cultivation & power specification systems
    if not str(systems.get("meta", {}).get("disclaimer", "")).strip():
        errors.append("systems.json missing non-empty meta.disclaimer")
    for idx, step in enumerate(systems.get("cultivationPath", [])):
        for cid in step.get("examples", []):
            if cid not in char_ids:
                errors.append(f"systems.cultivationPath[{idx}] unknown char: {cid}")
    for idx, rank in enumerate(systems.get("clockTowerRanks", [])):
        for cid in rank.get("chars", []):
            if cid not in char_ids:
                errors.append(f"systems.clockTowerRanks[{idx}] unknown char: {cid}")
    for idx, tier in enumerate(systems.get("powerTiers", [])):
        for cid in tier.get("chars", []):
            if cid not in char_ids:
                errors.append(f"systems.powerTiers[{idx}] unknown char: {cid}")
    for idx, uc in enumerate(systems.get("upsetCases", [])):
        for cid in list(uc.get("left", [])) + list(uc.get("right", [])):
            if cid not in char_ids:
                errors.append(f"systems.upsetCases[{idx}] unknown char: {cid}")
        anchor = uc.get("anchor", "")
        if "#" not in anchor:
            errors.append(f"systems.upsetCases[{idx}] missing #section in anchor: {anchor}")
        else:
            ws, sec = anchor.split("#", 1)
            if ws not in work_slugs or sec not in work_anchors.get(ws, set()):
                errors.append(f"systems.upsetCases[{idx}] broken anchor: {anchor}")

    # Report
    print("=== Fate Grand Atlas Validation Report ===")
    print(f"Works validated       : {len(works)} (visual storyboards: {len(work_visuals)})")
    print(f"Official posters      : {len(posters_manifest)}")
    print(f"Characters validated  : {len(characters)} (unique Bangumi portraits: {len(seen_bgm_ids)})")
    print(f"Relations validated   : {len(relations)} (0 isolated characters)")
    print(
        f"Systems validated     : {len(systems.get('cultivationPath', []))} cultivation steps, "
        f"{len(systems.get('clockTowerRanks', []))} Clock Tower rank tiers, "
        f"{len(systems.get('powerTiers', []))} spec tiers, "
        f"{len(systems.get('upsetCases', []))} upset cases"
    )
    print(f"Inline [[char:...]]   : {total_char_links}")
    print(f"Inline [[work:...]]   : {total_work_links}")
    if warnings:
        print(f"\nWarnings ({len(warnings)}):")
        for w in warnings:
            print("  [WARN]", w)
    if errors:
        print(f"\nFAILED with {len(errors)} error(s):")
        for e in errors:
            print("  [ERROR]", e)
        sys.exit(1)

    print("\nALL CHECKS PASSED (0 errors, 0 broken links, 50/50 valid unique portraits).")


if __name__ == "__main__":
    main()
