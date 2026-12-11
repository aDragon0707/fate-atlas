#!/usr/bin/env python3
"""
Compile Fate & TYPE-MOON Grand Atlas Markdown + JSON single source of truth into:
1. site/atlas-data.js + site/assets/portraits/ + site/.nojekyll (offline & static-host ready)
2. INDEX.md (Obsidian Vault entry MOC)
3. Fate-Relationship.canvas (Obsidian JSON Canvas v1.0 visual board)
"""

import html
import json
import math
import re
import shutil
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
WORKS_DIR = ROOT / "content" / "works"
PORTRAITS_DIR = ROOT / "assets" / "portraits"
POSTERS_DIR = ROOT / "assets" / "posters"
SITE_DIR = ROOT / "site"
SITE_PORTRAITS_DIR = SITE_DIR / "assets" / "portraits"
SITE_POSTERS_DIR = SITE_DIR / "assets" / "posters"

FRONTMATTER_RE = re.compile(r"^---\s*\n.*?\n---\s*\n", re.DOTALL)
HEADING_RE = re.compile(r"^(#{2,3})\s+(.*?)(?:\s+\{#([a-z0-9-]+)\})?\s*$")
CHAR_TOKEN_RE = re.compile(r"\[\[char:([a-z0-9-]+)(?:\|([^\]]+))?\]\]")
WORK_TOKEN_RE = re.compile(r"\[\[work:([a-z0-9-]+)(?:#([a-z0-9-]+))?(?:\|([^\]]+))?\]\]")


def load_json(name: str):
    return json.loads((DATA_DIR / name).read_text(encoding="utf-8"))


def slugify_fallback(text: str, idx: int) -> str:
    clean = re.sub(r"[^a-zA-Z0-9]+", "-", text).strip("-").lower()
    return clean if clean else f"sec-{idx}"


def render_inline(
    text: str,
    char_map: dict,
    work_map: dict,
    current_work: dict,
    current_section: dict,
    reverse_mentions: dict,
) -> str:
    # Step 1: stash custom tokens before HTML-escaping
    tokens = []

    def repl_char(m):
        cid = m.group(1)
        custom_label = m.group(2)
        c = char_map[cid]
        label = custom_label or c["name"]
        # Record bidirectional reverse mention
        if current_section is not None:
            reverse_mentions.setdefault(cid, []).append(
                {
                    "workSlug": current_work["slug"],
                    "workTitle": current_work["title"],
                    "sectionId": current_section["id"],
                    "sectionTitle": current_section["title"],
                }
            )
        idx = len(tokens)
        chip = (
            f'<button type="button" class="char-chip" data-char-id="{html.escape(cid)}" '
            f'title="查看 {html.escape(c["name"])} 的身份档案与命运图谱">'
            f'<img src="assets/portraits/{html.escape(cid)}.jpg" alt="{html.escape(c["name"])}" loading="lazy" />'
            f'<span>{html.escape(label)}</span></button>'
        )
        tokens.append(chip)
        return f"\x00TOK{idx}\x00"

    def repl_work(m):
        ws = m.group(1)
        sec = m.group(2) or "overview"
        custom_label = m.group(3)
        w = work_map[ws]
        label = custom_label or w["title"]
        idx = len(tokens)
        link = (
            f'<a class="work-inline-link" href="#work/{html.escape(ws)}/{html.escape(sec)}" '
            f'data-work-slug="{html.escape(ws)}" data-section-id="{html.escape(sec)}">'
            f'{html.escape(label)}</a>'
        )
        tokens.append(link)
        return f"\x00TOK{idx}\x00"

    tmp = CHAR_TOKEN_RE.sub(repl_char, text)
    tmp = WORK_TOKEN_RE.sub(repl_work, tmp)
    tmp = html.escape(tmp)

    # Inline formatting: bold, italic, code
    tmp = re.sub(r"`([^`]+)`", r"<code>\1</code>", tmp)
    tmp = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", tmp)
    tmp = re.sub(r"\*([^*]+)\*", r"<em>\1</em>", tmp)

    # Restore tokens
    for i, raw_html in enumerate(tokens):
        tmp = tmp.replace(f"\x00TOK{i}\x00", raw_html)
    return tmp


def compile_markdown(md_text: str, char_map: dict, work_map: dict, work: dict, reverse_mentions: dict):
    body = FRONTMATTER_RE.sub("", md_text).strip()
    lines = body.splitlines()

    html_parts = []
    sections = []
    current_section = None
    in_ul = False
    in_ol = False
    para_buf = []

    def flush_para():
        nonlocal para_buf
        if para_buf:
            joined = " ".join(p.strip() for p in para_buf)
            rendered = render_inline(joined, char_map, work_map, work, current_section, reverse_mentions)
            html_parts.append(f"<p>{rendered}</p>")
            para_buf = []

    def close_lists():
        nonlocal in_ul, in_ol
        if in_ul:
            html_parts.append("</ul>")
            in_ul = False
        if in_ol:
            html_parts.append("</ol>")
            in_ol = False

    i = 0
    sec_counter = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            flush_para()
            close_lists()
            i += 1
            continue

        if stripped == "---":
            flush_para()
            close_lists()
            html_parts.append('<hr class="section-divider" />')
            i += 1
            continue

        # Markdown Table
        if stripped.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s\-:|]+\|$", lines[i + 1].strip()):
            flush_para()
            close_lists()
            headers = [c.strip() for c in stripped.strip("|").split("|")]
            i += 2
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                rows.append(cells)
                i += 1
            tbl = ['<div class="table-wrap"><table class="atlas-table"><thead><tr>']
            for h_cell in headers:
                tbl.append(
                    f"<th>{render_inline(h_cell, char_map, work_map, work, current_section, reverse_mentions)}</th>"
                )
            tbl.append("</tr></thead><tbody>")
            for row in rows:
                tbl.append("<tr>")
                for cell in row:
                    tbl.append(
                        f"<td>{render_inline(cell, char_map, work_map, work, current_section, reverse_mentions)}</td>"
                    )
                tbl.append("</tr>")
            tbl.append("</tbody></table></div>")
            html_parts.append("".join(tbl))
            continue

        # Headings (## / ###)
        hm = HEADING_RE.match(stripped)
        if hm:
            flush_para()
            close_lists()
            level = len(hm.group(1))
            raw_title = hm.group(2).strip()
            sec_counter += 1
            sec_id = hm.group(3) or slugify_fallback(raw_title, sec_counter)
            if level == 2:
                current_section = {"id": sec_id, "title": raw_title, "level": 2}
                sections.append(current_section)
            title_html = render_inline(raw_title, char_map, work_map, work, current_section, reverse_mentions)
            html_parts.append(f'<h{level} id="sec-{html.escape(sec_id)}" data-section-id="{html.escape(sec_id)}">{title_html}</h{level}>')
            i += 1
            continue

        # Unordered list item (including indented sub-items rendered cleanly)
        ul_m = re.match(r"^(\s*)[-*]\s+(.*)$", line)
        if ul_m:
            flush_para()
            if in_ol:
                html_parts.append("</ol>")
                in_ol = False
            if not in_ul:
                html_parts.append("<ul>")
                in_ul = True
            indent_cls = ' class="sub-item"' if len(ul_m.group(1)) >= 2 else ""
            item_html = render_inline(ul_m.group(2).strip(), char_map, work_map, work, current_section, reverse_mentions)
            html_parts.append(f"<li{indent_cls}>{item_html}</li>")
            i += 1
            continue

        # Ordered list item
        ol_m = re.match(r"^(\s*)\d+\.\s+(.*)$", line)
        if ol_m:
            flush_para()
            if in_ul:
                html_parts.append("</ul>")
                in_ul = False
            if not in_ol:
                html_parts.append("<ol>")
                in_ol = True
            item_html = render_inline(ol_m.group(2).strip(), char_map, work_map, work, current_section, reverse_mentions)
            html_parts.append(f"<li>{item_html}</li>")
            i += 1
            continue

        para_buf.append(stripped)
        i += 1

    flush_para()
    close_lists()

    # Also build structured per-H2 sectionBlocks for clean collapsible reading mode
    section_blocks = []
    cur_block = None
    for part in html_parts:
        m_h2 = re.match(r'^<h2 id="sec-([a-z0-9-]+)" data-section-id="([a-z0-9-]+)">(.*?)</h2>$', part)
        if m_h2:
            if cur_block:
                section_blocks.append(cur_block)
            cur_block = {
                "id": m_h2.group(2),
                "title": re.sub(r"<[^>]+>", "", m_h2.group(3)),
                "parts": [],
            }
        elif cur_block is not None:
            if part == '<hr class="section-divider" />':
                continue
            cur_block["parts"].append(part)
    if cur_block:
        section_blocks.append(cur_block)

    formatted_blocks = [
        {"id": b["id"], "title": b["title"], "html": "\n".join(b["parts"])}
        for b in section_blocks
    ]
    return "\n".join(html_parts), sections, formatted_blocks


def generate_obsidian_index(works: list, characters: list):
    lines = [
        "# Fate & TYPE-MOON 圣杯档案馆（Obsidian 本地总索引）",
        "",
        "> 本目录为单一数据源。双击 `site/index.html` 即可打开精装离线交互式网页（含人物头像墙、可拖拽命运纠缠图谱与剧情一键跳转）；在 Obsidian 中可直接浏览下方双链笔记或打开 [[Fate-Relationship.canvas]] 关系画布。",
        "",
        f"## 一、全系列 {len(works)} 份深度档案",
        "",
    ]
    for tier, label in [
        (1, "### Tier 1 · 圣杯战争编年史与冬木核心本传"),
        (2, "### Tier 2 · Fate 主流外传动画"),
        (3, "### Tier 3 · 广义型月世界观与权威考据"),
    ]:
        lines.append(label)
        for w in [x for x in works if x["tier"] == tier]:
            stem = Path(w["file"]).stem
            lines.append(f"- [[content/works/{stem}|{w['title']}]] — {w['subtitle']}（`{w['timelineEra']}`）")
        lines.append("")

    lines.append("## 二、50 位去重核心人物总览")
    lines.append("")
    for grp, glabel in [
        ("fuyuki_masters", "### 冬木本传 · 御主与人类"),
        ("fuyuki_servants", "### 冬木本传 · 核心从者"),
        ("spinoffs", "### Fate 外传 · 核心主力"),
        ("typemoon_core", "### 广义型月 · 世界观基石"),
    ]:
        lines.append(glabel)
        for c in [x for x in characters if x["group"] == grp]:
            debut_stem = Path(next(w["file"] for w in works if w["slug"] == c["debutWork"])).stem
            lines.append(
                f"- **{c['name']}**（{c['roleClass']}） · 主场 [[content/works/{debut_stem}]] · 头像：`assets/portraits/{c['id']}.jpg`"
            )
        lines.append("")

    (ROOT / "INDEX.md").write_text("\n".join(lines), encoding="utf-8")


def generate_obsidian_canvas(characters: list, relations: list):
    """Generate a clean Obsidian JSON Canvas v1.0 board of the 28 core Fuyuki + TYPE-MOON nexus characters."""
    featured_ids = [
        "emiya-shirou", "tohsaka-rin", "matou-sakura", "illyasviel", "emiya-kiritsugu",
        "kotomine-kirei", "irisviel", "matou-zouken", "waver-velvet", "artoria-pendragon",
        "emiya-archer", "gilgamesh", "cu-chulainn", "medusa", "heracles", "iskandar",
        "angra-mainyu", "jeanne-darc", "amakusa-shirou", "fujimaru-ritsuka", "mash-kyrielight",
        "romani-archaman", "enkidu", "ryougi-shiki", "aozaki-touko", "aozaki-aoko",
        "arcueid-brunestud", "zelretch"
    ]
    char_map = {c["id"]: c for c in characters}
    group_color = {
        "fuyuki_masters": "1",
        "fuyuki_servants": "3",
        "spinoffs": "5",
        "typemoon_core": "6",
    }

    nodes = []
    # Arrange cleanly in 4 thematic clusters
    clusters = {
        "fuyuki_masters": (0, 0),
        "fuyuki_servants": (1250, 0),
        "spinoffs": (0, 1150),
        "typemoon_core": (1250, 1150),
    }
    group_counters = {k: 0 for k in clusters}
    id_set = set(featured_ids)

    for cid in featured_ids:
        c = char_map[cid]
        g = c["group"]
        idx = group_counters[g]
        group_counters[g] += 1
        bx, by = clusters[g]
        col = idx % 3
        row = idx // 3
        x = bx + col * 360
        y = by + row * 280
        text = f"![[assets/portraits/{cid}.jpg|120]]\n### {c['name']}\n*{c['roleClass']}*\n\n{c['fateArc'][:78]}..."
        nodes.append(
            {
                "id": f"node-{cid}",
                "type": "text",
                "text": text,
                "x": x,
                "y": y,
                "width": 310,
                "height": 230,
                "color": group_color.get(g, "4"),
            }
        )

    edge_colors = {
        "master_servant": "3",
        "blood_bond": "5",
        "alter_ego": "6",
        "ideology_clash": "1",
        "tragic_karma": "2",
        "devotion": "4",
    }
    edges = []
    for idx, r in enumerate(relations):
        if r["source"] in id_set and r["target"] in id_set:
            edges.append(
                {
                    "id": f"edge-{idx}",
                    "fromNode": f"node-{r['source']}",
                    "toNode": f"node-{r['target']}",
                    "color": edge_colors.get(r["type"], "4"),
                    "label": r["label"],
                }
            )

    canvas = {"nodes": nodes, "edges": edges}
    (ROOT / "Fate-Relationship.canvas").write_text(
        json.dumps(canvas, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def main():
    works = load_json("works.json")
    characters = load_json("characters.json")
    relations = load_json("relations.json")
    watch_guide = load_json("watch_guide.json")
    chronicle = load_json("chronicle.json")
    manifest = load_json("portraits_manifest.json")
    visuals = load_json("visual_storyboards.json")
    posters_manifest = load_json("posters_manifest.json")
    systems = load_json("systems.json")

    char_map = {c["id"]: c for c in characters}
    work_map = {w["slug"]: w for w in works}
    reverse_mentions = {}
    work_visuals = visuals.get("workVisuals", {})

    compiled_works = []
    for w in works:
        md_path = WORKS_DIR / w["file"]
        raw_md = md_path.read_text(encoding="utf-8")
        html_content, sections, section_blocks = compile_markdown(
            raw_md, char_map, work_map, w, reverse_mentions
        )
        cw = dict(w)
        cw["sections"] = sections
        cw["sectionBlocks"] = section_blocks
        cw["html"] = html_content
        wv = work_visuals.get(w["slug"], {})
        cw["visual"] = wv
        cw["posters"] = [
            {
                "key": pk,
                "label": posters_manifest[pk]["label"],
                "src": f"assets/posters/{pk}.jpg",
            }
            for pk in wv.get("posterKeys", [])
            if pk in posters_manifest
        ]
        # Compute unique mentioned characters in order of appearance
        mentioned = []
        seen = set()
        for m in CHAR_TOKEN_RE.finditer(raw_md):
            cid = m.group(1)
            if cid not in seen:
                seen.add(cid)
                mentioned.append(cid)
        for kc in w.get("keyCharacters", []):
            if kc not in seen:
                seen.add(kc)
                mentioned.append(kc)
        cw["mentionedCharacters"] = mentioned
        compiled_works.append(cw)

    # Enrich characters with portrait metadata, relation count, and deduplicated reverse plot appearances
    rel_counts = {c["id"]: 0 for c in characters}
    for r in relations:
        rel_counts[r["source"]] = rel_counts.get(r["source"], 0) + 1
        rel_counts[r["target"]] = rel_counts.get(r["target"], 0) + 1

    compiled_characters = []
    for c in characters:
        cid = c["id"]
        cc = dict(c)
        m_info = manifest.get(cid, {})
        cc["portrait"] = f"assets/portraits/{cid}.jpg"
        cc["bgmId"] = m_info.get("bgm_id")
        cc["bgmUrl"] = m_info.get("bgm_url")
        cc["relationCount"] = rel_counts.get(cid, 0)

        # Deduplicate auto-collected plot appearances excluding featuredAnalyses duplicates
        featured_keys = {f"{fa['workSlug']}#{fa['sectionId']}" for fa in c.get("featuredAnalyses", [])}
        auto_list = []
        seen_auto = set()
        for item in reverse_mentions.get(cid, []):
            key = f"{item['workSlug']}#{item['sectionId']}"
            if key in featured_keys or key in seen_auto:
                continue
            seen_auto.add(key)
            auto_list.append(item)
        cc["autoAppearances"] = auto_list
        compiled_characters.append(cc)

    # Copy portraits & official posters into site/assets/
    SITE_DIR.mkdir(parents=True, exist_ok=True)
    SITE_PORTRAITS_DIR.mkdir(parents=True, exist_ok=True)
    SITE_POSTERS_DIR.mkdir(parents=True, exist_ok=True)
    copied = 0
    for c in characters:
        src = PORTRAITS_DIR / f"{c['id']}.jpg"
        dst = SITE_PORTRAITS_DIR / f"{c['id']}.jpg"
        if src.exists():
            shutil.copy2(src, dst)
            copied += 1

    copied_posters = 0
    for pk in posters_manifest:
        src = POSTERS_DIR / f"{pk}.jpg"
        dst = SITE_POSTERS_DIR / f"{pk}.jpg"
        if src.exists():
            shutil.copy2(src, dst)
            copied_posters += 1

    # Write site/atlas-data.js (zero-CORS file:// & static-host compatible!)
    payload = {
        "meta": {
            "title": "Fate 剧情梳理",
            "subtitle": "边看边理的 Fate & 型月剧情、时间线与人物关系笔记",
            "builtAt": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "counts": {
                "works": len(compiled_works),
                "characters": len(compiled_characters),
                "relations": len(relations),
                "posters": copied_posters,
            },
        },
        "watchGuide": watch_guide,
        "chronicle": chronicle,
        "works": compiled_works,
        "characters": compiled_characters,
        "relations": relations,
        "posters": posters_manifest,
        "systems": systems,
    }
    js_out = "window.FATE_ATLAS_DATA = " + json.dumps(payload, ensure_ascii=False) + ";\n"
    (SITE_DIR / "atlas-data.js").write_text(js_out, encoding="utf-8")
    (SITE_DIR / ".nojekyll").write_text("", encoding="utf-8")

    # Generate Obsidian MOC & Canvas
    generate_obsidian_index(works, characters)
    generate_obsidian_canvas(characters, relations)

    print(f"Built site/atlas-data.js ({len(js_out):,} chars)")
    print(f"Copied {copied} portraits & {copied_posters} official posters to site/assets/")
    print("Generated INDEX.md and Fate-Relationship.canvas for Obsidian.")


if __name__ == "__main__":
    main()
