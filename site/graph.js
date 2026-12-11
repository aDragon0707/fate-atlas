/* ============================================================================
   Fate Grand Atlas — Zero-Dependency Interactive SVG Portrait Fate Graph
   Features: Clustered force-relaxed layout, circular cropped official portraits,
   pan/zoom/drag, scope & relation filters, 1-hop focus illumination, edge drilldown.
   ============================================================================ */

(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  const REL_META = {
    master_servant: { label: "主从契约", color: "#d4a653" },
    blood_bond:     { label: "血缘 / 师徒", color: "#4da6a9" },
    alter_ego:      { label: "同源 / 平行自我", color: "#9b7ede" },
    ideology_clash: { label: "宿敌 / 理念冲突", color: "#d65353" },
    tragic_karma:   { label: "悲剧因果 / 触媒", color: "#d98845" },
    devotion:       { label: "挚爱 / 守护", color: "#d87a98" },
  };

  const GROUP_COLORS = {
    fuyuki_masters: "#5b9bd5",
    fuyuki_servants: "#d4a653",
    spinoffs: "#53b08e",
    typemoon_core: "#a87be0",
  };

  const SCOPE_PRESETS = [
    { id: "all", label: "全系列命运总网 (50人)" },
    { id: "fuyuki", label: "冬木本传核心 (Zero + FSN)" },
    { id: "fate-zero", label: "Fate/Zero 第四次圣杯战争" },
    { id: "fsn-all", label: "Fate/stay night 第五次三线" },
    { id: "spinoffs", label: "Fate 外传主力 (FGO / Apo / 事件簿 / sF / 魔伊)" },
    { id: "typemoon", label: "广义型月基石 (空境 / 月姬 / 魔夜 & 枢纽)" },
  ];

  const SHORT_LABELS = {
    "illyasviel": "伊莉雅",
    "irisviel": "爱丽丝菲尔",
    "matou-zouken": "间桐脏砚",
    "waver-velvet": "韦伯 / 二世",
    "kayneth": "肯尼斯",
    "artoria-pendragon": "阿尔托莉雅",
    "emiya-archer": "英灵卫宫",
    "cu-chulainn": "库·丘林",
    "hassan-cursed-arm": "咒腕哈桑",
    "iskandar": "伊斯坎达尔",
    "diarmuid": "迪卢木多",
    "gilles-de-rais": "吉尔·德·莱斯",
    "angra-mainyu": "安格拉·曼纽",
    "amakusa-shirou": "天草四郎",
    "mash-kyrielight": "玛修",
    "romani-archaman": "罗曼 / 所罗门",
    "nero-claudius": "尼禄",
    "miyu-edelfelt": "美游",
    "arcueid-brunestud": "爱尔奎特",
    "zelretch": "泽尔里奇",
  };

  function getGraphLabel(node) {
    if (SHORT_LABELS[node.id]) return SHORT_LABELS[node.id];
    const clean = node.name.replace(/（.*?）/g, "").trim();
    return clean.length > 6 ? clean.split("·")[0] : clean;
  }

  function createSvgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
      }
    }
    return el;
  }

  function filterGraphData(allChars, allRelations, scope, activeTypes) {
    let charIds = new Set();
    if (scope === "all") {
      allChars.forEach((c) => charIds.add(c.id));
    } else if (scope === "fuyuki") {
      allChars
        .filter((c) => c.group === "fuyuki_masters" || c.group === "fuyuki_servants")
        .forEach((c) => charIds.add(c.id));
    } else if (scope === "fate-zero") {
      allChars
        .filter((c) => c.works.includes("fate-zero"))
        .forEach((c) => charIds.add(c.id));
    } else if (scope === "fsn-all") {
      allChars
        .filter((c) =>
          c.works.some((w) => ["fsn-fate", "fsn-ubw", "fsn-hf", "hollow-ataraxia"].includes(w))
        )
        .forEach((c) => charIds.add(c.id));
    } else if (scope === "spinoffs") {
      const spinWorks = new Set([
        "el-melloi-case-files",
        "fate-apocrypha",
        "fate-grand-order",
        "fate-extra-last-encore",
        "fate-strange-fake",
        "prisma-illya",
      ]);
      allChars
        .filter((c) => c.group === "spinoffs" || c.id === "waver-velvet" || c.id === "gilgamesh" || c.id === "artoria-pendragon" || c.id === "emiya-shirou" || c.id === "illyasviel" || c.id === "tohsaka-rin" || c.id === "cu-chulainn")
        .forEach((c) => {
          if (c.works.some((w) => spinWorks.has(w))) charIds.add(c.id);
        });
    } else if (scope === "typemoon") {
      allChars
        .filter(
          (c) =>
            c.group === "typemoon_core" ||
            ["emiya-shirou", "tohsaka-rin", "matou-zouken", "waver-velvet", "emiya-archer"].includes(c.id)
        )
        .forEach((c) => charIds.add(c.id));
    }

    const nodes = allChars.filter((c) => charIds.has(c.id)).map((c) => ({ ...c }));
    const edges = allRelations.filter(
      (r) => charIds.has(r.source) && charIds.has(r.target) && activeTypes.has(r.type)
    );
    return { nodes, edges };
  }

  function computeLayout(nodes, edges, width, height) {
    const cx = width / 2;
    const cy = height / 2;
    const count = nodes.length;
    const nodeRadius = count > 34 ? 25 : 29;

    // Group-seeded initial constellation so nodes start well-separated & meaningful
    const groupCenters = {
      fuyuki_masters:  { x: cx - width * 0.22, y: cy - height * 0.16 },
      fuyuki_servants: { x: cx + width * 0.21, y: cy - height * 0.15 },
      spinoffs:        { x: cx - width * 0.18, y: cy + height * 0.22 },
      typemoon_core:   { x: cx + width * 0.24, y: cy + height * 0.22 },
    };

    const byGroup = {};
    nodes.forEach((n) => {
      byGroup[n.group] = byGroup[n.group] || [];
      byGroup[n.group].push(n);
    });

    Object.entries(byGroup).forEach(([grp, arr]) => {
      const center = count <= 22 ? { x: cx, y: cy } : (groupCenters[grp] || { x: cx, y: cy });
      const ringR = count <= 22 ? Math.min(width, height) * 0.34 : Math.max(100, Math.sqrt(arr.length) * 58);
      arr.forEach((n, idx) => {
        const angle = (idx / Math.max(arr.length, 1)) * Math.PI * 2 - Math.PI / 2;
        const radialScale = arr.length > 9 && idx % 2 === 1 ? 0.66 : 1;
        n.x = center.x + Math.cos(angle) * ringR * radialScale;
        n.y = center.y + Math.sin(angle) * ringR * radialScale;
        n.vx = 0;
        n.vy = 0;
        n.r = n.relationCount >= 7 ? nodeRadius + 5 : n.relationCount >= 4 ? nodeRadius + 2 : nodeRadius;
      });
    });

    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const minDist = nodeRadius * 3.15;
    const idealEdge = count > 34 ? 148 : 168;
    const repulseK = count > 34 ? 11800 : 14500;

    // Deterministic force-relaxation iterations
    for (let iter = 0; iter < 150; iter++) {
      const alpha = 1 - iter / 160;

      // Pairwise repulsion & strict anti-overlap collision
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy) || 0.5;
          const force = (repulseK / (dist * dist)) * alpha;
          const ux = dx / dist;
          const uy = dy / dist;
          a.vx -= ux * force;
          a.vy -= uy * force;
          b.vx += ux * force;
          b.vy += uy * force;

          if (dist < minDist) {
            const push = (minDist - dist) * 0.32;
            a.x -= ux * push;
            a.y -= uy * push;
            b.x += ux * push;
            b.y += uy * push;
          }
        }
      }

      // Spring attraction along edges
      for (const e of edges) {
        const a = nodeMap.get(e.source);
        const b = nodeMap.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const delta = (dist - idealEdge) * 0.022 * alpha;
        const ux = dx / dist;
        const uy = dy / dist;
        a.vx += ux * delta;
        a.vy += uy * delta;
        b.vx -= ux * delta;
        b.vy -= uy * delta;
      }

      // Gentle gravity toward center + damping
      for (const n of nodes) {
        n.vx += (cx - n.x) * 0.004 * alpha;
        n.vy += (cy - n.y) * 0.004 * alpha;
        n.vx *= 0.72;
        n.vy *= 0.72;
        n.x += Math.max(-24, Math.min(24, n.vx));
        n.y += Math.max(-24, Math.min(24, n.vy));
      }
    }

    // Fit nicely inside bounding box with breathing margin
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - 56);
      maxX = Math.max(maxX, n.x + 56);
      minY = Math.min(minY, n.y - 56);
      maxY = Math.max(maxY, n.y + 66);
    }
    const spanX = Math.max(maxX - minX, 320);
    const spanY = Math.max(maxY - minY, 260);
    const scale = Math.min((width - 70) / spanX, (height - 80) / spanY, 1.12);
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    for (const n of nodes) {
      n.x = cx + (n.x - midX) * scale;
      n.y = cy + (n.y - midY) * scale;
    }

    return { nodeMap };
  }

  class FateGraph {
    constructor(container, data, callbacks) {
      this.container = container;
      this.data = data;
      this.callbacks = callbacks || {};
      this.scope = "fuyuki";
      this.activeTypes = new Set(Object.keys(REL_META));
      this.selectedCharId = null;
      this.selectedEdge = null;
      this.transform = { x: 0, y: 0, k: 1 };
      this.nodes = [];
      this.edges = [];
      this.nodeMap = new Map();
      this.draggingNode = null;
      this.panning = false;
      this.didDrag = false;
      this.pointerStart = { x: 0, y: 0 };
      this.transformStart = { x: 0, y: 0 };
    }

    mount(initialScope, focusCharId) {
      if (initialScope && SCOPE_PRESETS.some((p) => p.id === initialScope)) {
        this.scope = initialScope;
      } else if (focusCharId) {
        // Ensure focused character is visible in chosen scope
        const ch = this.data.characters.find((c) => c.id === focusCharId);
        if (ch && ch.group !== "fuyuki_masters" && ch.group !== "fuyuki_servants") {
          this.scope = "all";
        }
      }
      this.selectedCharId = focusCharId || null;

      this.container.innerHTML = `
        <div class="graph-workspace">
          <div class="graph-toolbar">
            <div class="graph-controls-left">
              <label for="graphScopeSelect" class="sr-only" style="display:none;">视图范围</label>
              <select id="graphScopeSelect" class="graph-select" aria-label="图谱范围">
                ${SCOPE_PRESETS.map(
                  (p) => `<option value="${p.id}" ${p.id === this.scope ? "selected" : ""}>${p.label}</option>`
                ).join("")}
              </select>
              <div class="rel-filter-group" id="relFilterGroup" style="display:flex;flex-wrap:wrap;gap:6px;">
                ${Object.entries(REL_META)
                  .map(
                    ([k, v]) => `
                  <button type="button" class="rel-filter-btn active" data-rel-type="${k}">
                    <span class="dot" style="background:${v.color}"></span>
                    <span>${v.label}</span>
                  </button>`
                  )
                  .join("")}
              </div>
            </div>
            <div class="graph-controls-right">
              <button type="button" class="ghost-btn small" id="graphZoomInBtn" title="放大">＋</button>
              <button type="button" class="ghost-btn small" id="graphZoomOutBtn" title="缩小">－</button>
              <button type="button" class="ghost-btn small" id="graphResetBtn" title="复位视图">复位</button>
              <button type="button" class="ghost-btn small" id="graphClearFocusBtn" title="取消聚焦">全览</button>
            </div>
          </div>

          <div class="graph-canvas-wrap" id="graphCanvasWrap">
            <div class="graph-hint">滚轮缩放 · 拖拽画布或人物头像 · 点击人物开档案抽屉 · 点击连线看因果并直达剧情分析</div>
            <div class="graph-edge-banner" id="graphEdgeBanner"></div>
            <svg class="graph-svg" id="fateGraphSvg" role="img" aria-label="Fate 人物身份与命运纠缠交互图谱"></svg>
            <div class="graph-legend">
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-masters)"></span>冬木御主与人类</span>
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-servants)"></span>冬木核心从者</span>
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-spinoffs)"></span>Fate 外传主力</span>
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-typemoon)"></span>广义型月基石</span>
            </div>
          </div>
        </div>
      `;

      this.svg = this.container.querySelector("#fateGraphSvg");
      this.wrap = this.container.querySelector("#graphCanvasWrap");
      this.edgeBanner = this.container.querySelector("#graphEdgeBanner");

      this.bindControls();
      this.rebuild();

      if (this.selectedCharId && this.nodeMap.has(this.selectedCharId)) {
        this.applyFocusVisuals(this.selectedCharId);
        this.centerOnNode(this.selectedCharId);
      }
    }

    bindControls() {
      const scopeSel = this.container.querySelector("#graphScopeSelect");
      scopeSel.addEventListener("change", () => {
        this.scope = scopeSel.value;
        this.selectedEdge = null;
        this.hideEdgeBanner();
        if (this.selectedCharId) {
          // keep selected only if present in new scope
          const { nodes } = filterGraphData(this.data.characters, this.data.relations, this.scope, this.activeTypes);
          if (!nodes.some((n) => n.id === this.selectedCharId)) this.selectedCharId = null;
        }
        this.transform = { x: 0, y: 0, k: 1 };
        this.rebuild();
      });

      this.container.querySelectorAll(".rel-filter-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const t = btn.getAttribute("data-rel-type");
          if (this.activeTypes.has(t)) {
            if (this.activeTypes.size === 1) return; // keep at least one active
            this.activeTypes.delete(t);
            btn.classList.remove("active");
          } else {
            this.activeTypes.add(t);
            btn.classList.add("active");
          }
          this.hideEdgeBanner();
          this.rebuild();
        });
      });

      this.container.querySelector("#graphZoomInBtn").addEventListener("click", () => this.zoomBy(1.22));
      this.container.querySelector("#graphZoomOutBtn").addEventListener("click", () => this.zoomBy(0.82));
      this.container.querySelector("#graphResetBtn").addEventListener("click", () => {
        this.transform = { x: 0, y: 0, k: 1 };
        this.applyTransform();
      });
      this.container.querySelector("#graphClearFocusBtn").addEventListener("click", () => {
        this.selectedCharId = null;
        this.selectedEdge = null;
        this.hideEdgeBanner();
        this.applyFocusVisuals(null);
      });

      // SVG Wheel zoom
      this.svg.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const rect = this.svg.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const factor = e.deltaY < 0 ? 1.12 : 0.89;
          const newK = Math.max(0.42, Math.min(2.6, this.transform.k * factor));
          const ratio = newK / this.transform.k;
          this.transform.x = mx - (mx - this.transform.x) * ratio;
          this.transform.y = my - (my - this.transform.y) * ratio;
          this.transform.k = newK;
          this.applyTransform();
        },
        { passive: false }
      );

      // Pan & node drag via pointer events
      this.svg.addEventListener("pointerdown", (e) => {
        const nodeG = e.target.closest(".graph-node");
        if (nodeG) {
          const cid = nodeG.getAttribute("data-char-id");
          this.draggingNode = this.nodeMap.get(cid);
          this.didDrag = false;
          this.pointerStart = { x: e.clientX, y: e.clientY };
          this.nodeStart = { x: this.draggingNode.x, y: this.draggingNode.y };
          this.svg.setPointerCapture(e.pointerId);
          return;
        }
        if (e.target.closest(".graph-edge")) return;
        this.panning = true;
        this.didDrag = false;
        this.pointerStart = { x: e.clientX, y: e.clientY };
        this.transformStart = { x: this.transform.x, y: this.transform.y };
        this.svg.setPointerCapture(e.pointerId);
      });

      this.svg.addEventListener("pointermove", (e) => {
        if (this.draggingNode) {
          const dx = e.clientX - this.pointerStart.x;
          const dy = e.clientY - this.pointerStart.y;
          if (Math.hypot(dx, dy) > 4) this.didDrag = true;
          if (this.didDrag) {
            this.draggingNode.x = this.nodeStart.x + dx / this.transform.k;
            this.draggingNode.y = this.nodeStart.y + dy / this.transform.k;
            this.updatePositionsDom();
          }
        } else if (this.panning) {
          const dx = e.clientX - this.pointerStart.x;
          const dy = e.clientY - this.pointerStart.y;
          if (Math.hypot(dx, dy) > 3) this.didDrag = true;
          this.transform.x = this.transformStart.x + dx;
          this.transform.y = this.transformStart.y + dy;
          this.applyTransform();
        }
      });

      this.svg.addEventListener("pointerup", (e) => {
        if (this.draggingNode) {
          const clickedId = this.draggingNode.id;
          const wasDrag = this.didDrag;
          this.draggingNode = null;
          if (!wasDrag) {
            this.selectNode(clickedId, true);
          }
        } else if (this.panning) {
          this.panning = false;
          if (!this.didDrag && e.target === this.svg) {
            this.selectedCharId = null;
            this.selectedEdge = null;
            this.hideEdgeBanner();
            this.applyFocusVisuals(null);
          }
        }
      });
    }

    zoomBy(factor) {
      const rect = this.svg.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const newK = Math.max(0.42, Math.min(2.6, this.transform.k * factor));
      const ratio = newK / this.transform.k;
      this.transform.x = cx - (cx - this.transform.x) * ratio;
      this.transform.y = cy - (cy - this.transform.y) * ratio;
      this.transform.k = newK;
      this.applyTransform();
    }

    applyTransform() {
      if (this.viewportG) {
        this.viewportG.setAttribute(
          "transform",
          `translate(${this.transform.x.toFixed(1)}, ${this.transform.y.toFixed(1)}) scale(${this.transform.k.toFixed(3)})`
        );
      }
    }

    centerOnNode(charId) {
      const n = this.nodeMap.get(charId);
      if (!n) return;
      const rect = this.svg.getBoundingClientRect();
      const k = Math.max(this.transform.k, 1.05);
      this.transform.k = k;
      this.transform.x = rect.width / 2 - n.x * k;
      this.transform.y = rect.height / 2 - n.y * k;
      this.applyTransform();
    }

    rebuild() {
      const rect = this.wrap.getBoundingClientRect();
      const w = Math.max(rect.width || 1100, 760);
      const h = Math.max(rect.height || 640, 560);

      const { nodes, edges } = filterGraphData(
        this.data.characters,
        this.data.relations,
        this.scope,
        this.activeTypes
      );
      this.nodes = nodes;
      this.edges = edges;
      const { nodeMap } = computeLayout(nodes, edges, w, h);
      this.nodeMap = nodeMap;

      this.svg.innerHTML = "";

      // Defs for circular portrait clips
      const defs = createSvgEl("defs");
      nodes.forEach((n) => {
        const cp = createSvgEl("clipPath", { id: `clip-${n.id}` });
        cp.appendChild(createSvgEl("circle", { cx: 0, cy: 0, r: n.r - 2 }));
        defs.appendChild(cp);
      });
      this.svg.appendChild(defs);

      this.viewportG = createSvgEl("g");
      this.edgesG = createSvgEl("g");
      this.edgeLabelsG = createSvgEl("g");
      this.nodesG = createSvgEl("g");
      this.viewportG.appendChild(this.edgesG);
      this.viewportG.appendChild(this.edgeLabelsG);
      this.viewportG.appendChild(this.nodesG);
      this.svg.appendChild(this.viewportG);

      // Render edges
      this.edgeDomList = [];
      edges.forEach((e, idx) => {
        const meta = REL_META[e.type] || { color: "#c9a25b", label: e.type };
        const path = createSvgEl("path", {
          class: "graph-edge",
          stroke: meta.color,
          "stroke-width": 1.8,
          "data-edge-idx": idx,
        });
        path.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.selectEdge(e, idx);
        });
        this.edgesG.appendChild(path);

        const lbl = createSvgEl("text", {
          class: "graph-edge-label",
          "data-edge-idx": idx,
          opacity: "0",
        });
        lbl.textContent = e.label;
        this.edgeLabelsG.appendChild(lbl);

        this.edgeDomList.push({ edge: e, path, lbl, idx });
      });

      // Render circular portrait nodes
      this.nodeDomMap = new Map();
      nodes.forEach((n) => {
        const g = createSvgEl("g", {
          class: "graph-node",
          "data-char-id": n.id,
        });

        const ringColor = GROUP_COLORS[n.group] || "#c9a25b";
        g.appendChild(
          createSvgEl("circle", {
            cx: 0,
            cy: 0,
            r: n.r + 1.5,
            fill: "#11151e",
            stroke: ringColor,
            "stroke-width": 2.6,
            class: "graph-node-ring",
          })
        );

        const img = createSvgEl("image", {
          href: n.portrait,
          x: -(n.r - 2),
          y: -(n.r - 2),
          width: (n.r - 2) * 2,
          height: (n.r - 2) * 2,
          preserveAspectRatio: "xMidYMin slice",
          "clip-path": `url(#clip-${n.id})`,
        });
        img.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", n.portrait);
        g.appendChild(img);

        const shortName = getGraphLabel(n);
        const label = createSvgEl("text", {
          x: 0,
          y: n.r + 15,
          class: "graph-node-label",
        });
        label.textContent = shortName;
        g.appendChild(label);

        this.nodesG.appendChild(g);
        this.nodeDomMap.set(n.id, g);
      });

      this.updatePositionsDom();
      this.applyTransform();
      if (this.selectedCharId && this.nodeMap.has(this.selectedCharId)) {
        this.applyFocusVisuals(this.selectedCharId);
      }
    }

    updatePositionsDom() {
      // Update nodes
      this.nodes.forEach((n) => {
        const g = this.nodeDomMap.get(n.id);
        if (g) g.setAttribute("transform", `translate(${n.x.toFixed(1)}, ${n.y.toFixed(1)})`);
      });

      // Update curved edges & labels
      this.edgeDomList.forEach(({ edge, path, lbl }) => {
        const a = this.nodeMap.get(edge.source);
        const b = this.nodeMap.get(edge.target);
        if (!a || !b) return;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const curve = Math.min(26, dist * 0.1);
        const cx = mx - (dy / dist) * curve;
        const cy = my + (dx / dist) * curve;
        path.setAttribute(
          "d",
          `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
        );
        lbl.setAttribute("x", ((mx + cx) / 2).toFixed(1));
        lbl.setAttribute("y", ((my + cy) / 2 - 4).toFixed(1));
      });
    }

    selectNode(charId, openDrawer) {
      this.selectedCharId = charId;
      this.selectedEdge = null;
      this.hideEdgeBanner();
      this.applyFocusVisuals(charId);
      if (openDrawer && this.callbacks.onSelectCharacter) {
        this.callbacks.onSelectCharacter(charId);
      }
    }

    selectEdge(edge, idx) {
      this.selectedEdge = edge;
      this.selectedCharId = null;

      const pair = new Set([edge.source, edge.target]);
      this.nodeDomMap.forEach((g, cid) => {
        g.classList.toggle("dimmed", !pair.has(cid));
        g.classList.toggle("selected", pair.has(cid));
      });
      this.edgeDomList.forEach((item) => {
        const isHit = item.idx === idx;
        item.path.classList.toggle("highlighted", isHit);
        item.path.classList.toggle("dimmed", !isHit);
        item.path.setAttribute("stroke-width", isHit ? "3.4" : "1.6");
        item.lbl.setAttribute("opacity", isHit ? "1" : "0");
      });

      const srcChar = this.nodeMap.get(edge.source);
      const dstChar = this.nodeMap.get(edge.target);
      const meta = REL_META[edge.type] || { label: edge.type, color: "#c9a25b" };
      const [ws, sec] = (edge.targetAnchor || "").split("#");

      this.edgeBanner.innerHTML = `
        <div class="edge-banner-head">
          <div class="edge-banner-title">
            <span class="rel-badge" style="background:${meta.color};margin-right:8px;">${meta.label}</span>
            ${srcChar ? srcChar.name : edge.source} ⇄ ${dstChar ? dstChar.name : edge.target} · ${edge.label}
          </div>
          <button type="button" class="close-btn" id="closeEdgeBannerBtn" aria-label="关闭关系说明">✕</button>
        </div>
        <p class="edge-banner-summary">${edge.summary}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${
            ws
              ? `<button type="button" class="primary-btn" style="padding:6px 13px;font-size:0.82rem;" id="edgeJumpPlotBtn">直达对应剧情分析 →</button>`
              : ""
          }
          <button type="button" class="ghost-btn small" data-open-char="${edge.source}">查看 ${srcChar ? srcChar.name.split("·")[0] : ""}</button>
          <button type="button" class="ghost-btn small" data-open-char="${edge.target}">查看 ${dstChar ? dstChar.name.split("·")[0] : ""}</button>
        </div>
      `;
      this.edgeBanner.classList.add("open");

      this.edgeBanner.querySelector("#closeEdgeBannerBtn").addEventListener("click", () => {
        this.hideEdgeBanner();
        this.applyFocusVisuals(null);
      });
      const jumpBtn = this.edgeBanner.querySelector("#edgeJumpPlotBtn");
      if (jumpBtn && this.callbacks.onJumpPlot) {
        jumpBtn.addEventListener("click", () => this.callbacks.onJumpPlot(ws, sec || "analysis"));
      }
      this.edgeBanner.querySelectorAll("[data-open-char]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.getAttribute("data-open-char");
          if (this.callbacks.onSelectCharacter) this.callbacks.onSelectCharacter(cid);
        });
      });
    }

    hideEdgeBanner() {
      if (this.edgeBanner) this.edgeBanner.classList.remove("open");
    }

    applyFocusVisuals(charId) {
      if (!charId) {
        this.nodeDomMap.forEach((g) => {
          g.classList.remove("dimmed", "selected");
        });
        this.edgeDomList.forEach(({ path, lbl }) => {
          path.classList.remove("dimmed", "highlighted");
          path.setAttribute("stroke-width", "1.8");
          lbl.setAttribute("opacity", "0");
        });
        return;
      }

      const neighbors = new Set([charId]);
      this.edgeDomList.forEach(({ edge, path, lbl }) => {
        const connected = edge.source === charId || edge.target === charId;
        if (connected) {
          neighbors.add(edge.source);
          neighbors.add(edge.target);
        }
        path.classList.toggle("highlighted", connected);
        path.classList.toggle("dimmed", !connected);
        path.setAttribute("stroke-width", connected ? "2.8" : "1.5");
        lbl.setAttribute("opacity", connected ? "1" : "0");
      });

      this.nodeDomMap.forEach((g, cid) => {
        g.classList.toggle("dimmed", !neighbors.has(cid));
        g.classList.toggle("selected", cid === charId);
      });
    }
  }

  window.FateGraph = FateGraph;
  window.FATE_REL_META = REL_META;
})();
