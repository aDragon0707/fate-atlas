/* ============================================================================
   Fate Grand Atlas — Mobile-First Interactive SVG Portrait Fate Graph
   Powered by TDD-verified FateGraphCore (site/graph-core.js):
   - Auto fit-to-viewport on mount, scope change, and resize (390px & desktop)
   - Smooth 1-finger pan + 2-finger pinch-to-zoom (touch-action: none)
   - Pulsing golden focus beacon + non-blocking bottom Focus Action Bar
   ============================================================================ */

(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const Core = window.FateGraphCore;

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
    { id: "fuyuki", label: "冬木本传 (28人)" },
    { id: "all", label: "全系列总网 (50人)" },
    { id: "fate-zero", label: "Fate/Zero 四战" },
    { id: "fsn-all", label: "FSN 五战三线" },
    { id: "spinoffs", label: "Fate 外传主力" },
    { id: "typemoon", label: "广义型月基石" },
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
    const charIds = new Set();
    if (scope === "all") {
      allChars.forEach((c) => charIds.add(c.id));
    } else if (scope === "fuyuki") {
      allChars
        .filter((c) => c.group === "fuyuki_masters" || c.group === "fuyuki_servants")
        .forEach((c) => charIds.add(c.id));
    } else if (scope === "fate-zero") {
      allChars.filter((c) => c.works.includes("fate-zero")).forEach((c) => charIds.add(c.id));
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
        .filter(
          (c) =>
            c.group === "spinoffs" ||
            ["waver-velvet", "gilgamesh", "artoria-pendragon", "emiya-shirou", "illyasviel", "tohsaka-rin", "cu-chulainn"].includes(c.id)
        )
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

    const nodes = allChars.filter((c) => charIds.has(c.id));
    const edges = allRelations.filter(
      (r) => charIds.has(r.source) && charIds.has(r.target) && activeTypes.has(r.type)
    );
    return { nodes, edges };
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

      // Multi-touch pointer state
      this.activePointers = new Map();
      this.draggingNode = null;
      this.panning = false;
      this.didDrag = false;
      this.pointerStart = { x: 0, y: 0 };
      this.nodeStart = { x: 0, y: 0 };
      this.transformStart = { x: 0, y: 0 };
      this.animFrame = null;
      this.resizeObserver = null;
    }

    getViewportSize() {
      const rect = this.wrap ? this.wrap.getBoundingClientRect() : { width: window.innerWidth, height: 520 };
      return {
        w: Math.max(rect.width || window.innerWidth || 360, 200),
        h: Math.max(rect.height || 420, 240),
      };
    }

    mount(initialScope, focusCharId) {
      if (initialScope && SCOPE_PRESETS.some((p) => p.id === initialScope)) {
        this.scope = initialScope;
      }
      if (focusCharId) {
        const { nodes } = filterGraphData(this.data.characters, this.data.relations, this.scope, this.activeTypes);
        if (!nodes.some((n) => n.id === focusCharId)) {
          this.scope = "all";
        }
      }
      this.selectedCharId = focusCharId || null;

      this.container.innerHTML = `
        <div class="graph-workspace">
          <div class="graph-toolbar">
            <div class="graph-controls-top">
              <select id="graphScopeSelect" class="graph-select" aria-label="图谱范围">
                ${SCOPE_PRESETS.map(
                  (p) => `<option value="${p.id}" ${p.id === this.scope ? "selected" : ""}>${p.label}</option>`
                ).join("")}
              </select>
              <div class="graph-controls-right">
                <button type="button" class="ghost-btn small" id="graphZoomInBtn" title="放大" aria-label="放大">＋</button>
                <button type="button" class="ghost-btn small" id="graphZoomOutBtn" title="缩小" aria-label="缩小">－</button>
                <button type="button" class="ghost-btn small" id="graphResetBtn" title="适配全貌">全貌</button>
                <button type="button" class="ghost-btn small" id="graphClearFocusBtn" title="取消聚焦">重置</button>
              </div>
            </div>
            <div class="rel-filter-group" id="relFilterGroup">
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

          <div class="graph-canvas-wrap" id="graphCanvasWrap">
            <div class="graph-hint">单指拖拽平移 · 双指捏合/滚轮缩放 · 点头像聚焦关系网 · 点连线直达剧情</div>
            <div class="graph-edge-banner" id="graphEdgeBanner"></div>
            <svg class="graph-svg" id="fateGraphSvg" role="img" aria-label="Fate 人物身份与命运纠缠交互图谱"></svg>
            <div class="graph-focus-bar" id="graphFocusBar" hidden></div>
            <div class="graph-legend" id="graphLegend">
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-masters)"></span>冬木御主</span>
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-servants)"></span>冬木从者</span>
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-spinoffs)"></span>外传主力</span>
              <span class="legend-item"><span class="legend-ring" style="color:var(--grp-typemoon)"></span>广义型月</span>
            </div>
          </div>
        </div>
      `;

      this.svg = this.container.querySelector("#fateGraphSvg");
      this.wrap = this.container.querySelector("#graphCanvasWrap");
      this.edgeBanner = this.container.querySelector("#graphEdgeBanner");
      this.focusBar = this.container.querySelector("#graphFocusBar");
      this.scopeSelect = this.container.querySelector("#graphScopeSelect");

      this.bindControls();
      this.rebuild();

      if (this.selectedCharId && this.nodeMap.has(this.selectedCharId)) {
        this.focusNode(this.selectedCharId, { animate: false, openDrawer: false });
      }

      if (typeof ResizeObserver !== "undefined") {
        this.resizeObserver = new ResizeObserver(() => {
          if (!this.selectedCharId && this.nodes.length) {
            this.fitToViewport(false);
          }
        });
        this.resizeObserver.observe(this.wrap);
      }
    }

    destroy() {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      if (this.resizeObserver) this.resizeObserver.disconnect();
    }

    /** Public method used by "在图谱中聚焦" button without needlessly rebuilding graph! */
    focusNode(charId, opts) {
      const options = opts || {};
      if (!this.nodeMap.has(charId)) {
        // Auto-expand scope to "all" so the character is guaranteed visible
        this.scope = "all";
        if (this.scopeSelect) this.scopeSelect.value = "all";
        this.rebuild();
      }
      const target = this.nodeMap.get(charId);
      if (!target) return;

      this.selectedCharId = charId;
      this.selectedEdge = null;
      this.hideEdgeBanner();
      this.applyFocusVisuals(charId);
      this.renderFocusBar(target);

      const { w, h } = this.getViewportSize();
      const targetCam = Core.computeFocusCamera(target, w, h, this.transform.k);
      if (options.animate !== false) {
        this.animateTransformTo(targetCam, 260);
      } else {
        this.transform = targetCam;
        this.applyTransform();
      }

      if (options.openDrawer && this.callbacks.onSelectCharacter) {
        this.callbacks.onSelectCharacter(charId);
      }
    }

    clearFocus(animate) {
      this.selectedCharId = null;
      this.selectedEdge = null;
      this.hideEdgeBanner();
      this.hideFocusBar();
      this.applyFocusVisuals(null);
      this.fitToViewport(animate !== false);
    }

    fitToViewport(animate) {
      const { w, h } = this.getViewportSize();
      const pad = w <= 520 ? 16 : 28;
      const fitted = Core.computeFitTransform(this.nodes, w, h, { padding: pad, maxScale: 1.12 });
      if (animate) {
        this.animateTransformTo(fitted, 240);
      } else {
        this.transform = fitted;
        this.applyTransform();
      }
    }

    animateTransformTo(goal, durationMs) {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      const start = { ...this.transform };
      const t0 = performance.now();
      const dur = Math.max(durationMs || 220, 60);
      const step = (now) => {
        const u = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - u, 3);
        this.transform = {
          x: start.x + (goal.x - start.x) * ease,
          y: start.y + (goal.y - start.y) * ease,
          k: start.k + (goal.k - start.k) * ease,
        };
        this.applyTransform();
        if (u < 1) {
          this.animFrame = requestAnimationFrame(step);
        } else {
          this.animFrame = null;
        }
      };
      this.animFrame = requestAnimationFrame(step);
    }

    bindControls() {
      this.scopeSelect.addEventListener("change", () => {
        this.scope = this.scopeSelect.value;
        this.selectedEdge = null;
        this.hideEdgeBanner();
        const { nodes } = filterGraphData(this.data.characters, this.data.relations, this.scope, this.activeTypes);
        if (this.selectedCharId && !nodes.some((n) => n.id === this.selectedCharId)) {
          this.selectedCharId = null;
          this.hideFocusBar();
        }
        this.rebuild();
      });

      this.container.querySelectorAll(".rel-filter-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const t = btn.getAttribute("data-rel-type");
          if (this.activeTypes.has(t)) {
            if (this.activeTypes.size === 1) return;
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

      this.container.querySelector("#graphZoomInBtn").addEventListener("click", () => this.zoomBy(1.25));
      this.container.querySelector("#graphZoomOutBtn").addEventListener("click", () => this.zoomBy(0.8));
      this.container.querySelector("#graphResetBtn").addEventListener("click", () => this.fitToViewport(true));
      this.container.querySelector("#graphClearFocusBtn").addEventListener("click", () => this.clearFocus(true));

      // Desktop Wheel zoom (anchored cleanly at cursor)
      this.svg.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          if (this.animFrame) {
            cancelAnimationFrame(this.animFrame);
            this.animFrame = null;
          }
          const rect = this.svg.getBoundingClientRect();
          const mx = e.clientX - rect.left;
          const my = e.clientY - rect.top;
          const factor = e.deltaY < 0 ? 1.14 : 0.88;
          this.transform = Core.applyZoomAtPoint(this.transform, factor, mx, my);
          this.applyTransform();
        },
        { passive: false }
      );

      // Multi-touch + Mouse Pointer Gesture Engine
      const localPt = (e) => {
        const rect = this.svg.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
      };

      this.svg.addEventListener("pointerdown", (e) => {
        if (this.animFrame) {
          cancelAnimationFrame(this.animFrame);
          this.animFrame = null;
        }
        const pt = localPt(e);
        this.activePointers.set(e.pointerId, pt);
        try {
          this.svg.setPointerCapture(e.pointerId);
        } catch {}

        // If 2 fingers down -> enter pinch-zoom mode and cancel single-finger drag
        if (this.activePointers.size >= 2) {
          this.draggingNode = null;
          this.panning = false;
          this.didDrag = true;
          return;
        }

        const nodeG = e.target.closest(".graph-node");
        if (nodeG) {
          const cid = nodeG.getAttribute("data-char-id");
          this.draggingNode = this.nodeMap.get(cid);
          this.didDrag = false;
          this.pointerStart = pt;
          this.nodeStart = { x: this.draggingNode.x, y: this.draggingNode.y };
          return;
        }

        if (e.target.closest(".graph-edge")) return;
        this.panning = true;
        this.didDrag = false;
        this.pointerStart = pt;
        this.transformStart = { ...this.transform };
      });

      this.svg.addEventListener("pointermove", (e) => {
        if (!this.activePointers.has(e.pointerId)) return;
        const nextPt = localPt(e);

        // Two-finger pinch-to-zoom + midpoint pan
        if (this.activePointers.size >= 2) {
          const entries = [...this.activePointers.entries()];
          const [idA, prevA] = entries[0];
          const [idB, prevB] = entries[1];
          const nextA = e.pointerId === idA ? nextPt : prevA;
          const nextB = e.pointerId === idB ? nextPt : prevB;
          this.transform = Core.applyPinchZoom(this.transform, prevA, prevB, nextA, nextB);
          this.applyTransform();
          this.activePointers.set(e.pointerId, nextPt);
          return;
        }

        this.activePointers.set(e.pointerId, nextPt);

        if (this.draggingNode) {
          const dx = nextPt.x - this.pointerStart.x;
          const dy = nextPt.y - this.pointerStart.y;
          if (Math.hypot(dx, dy) > 7) this.didDrag = true;
          if (this.didDrag) {
            this.draggingNode.x = this.nodeStart.x + dx / this.transform.k;
            this.draggingNode.y = this.nodeStart.y + dy / this.transform.k;
            this.updatePositionsDom();
          }
        } else if (this.panning) {
          const dx = nextPt.x - this.pointerStart.x;
          const dy = nextPt.y - this.pointerStart.y;
          if (Math.hypot(dx, dy) > 4) this.didDrag = true;
          this.transform = Core.applyPan(this.transformStart, dx, dy);
          this.applyTransform();
        }
      });

      const endPointer = (e) => {
        const hadPointer = this.activePointers.has(e.pointerId);
        this.activePointers.delete(e.pointerId);
        try {
          this.svg.releasePointerCapture(e.pointerId);
        } catch {}

        if (this.activePointers.size === 1) {
          // Transition smoothly from 2-finger pinch back to 1-finger pan
          const remainingPt = [...this.activePointers.values()][0];
          this.panning = true;
          this.draggingNode = null;
          this.pointerStart = remainingPt;
          this.transformStart = { ...this.transform };
          return;
        }

        if (!hadPointer) return;

        if (this.draggingNode) {
          const clickedId = this.draggingNode.id;
          const wasDrag = this.didDrag;
          this.draggingNode = null;
          if (!wasDrag) {
            const isMobile = window.innerWidth <= 768;
            const alreadyFocused = this.selectedCharId === clickedId;
            // Mobile: 1st tap focuses + shows floating Focus Bar; 2nd tap or desktop click opens full drawer!
            this.focusNode(clickedId, {
              animate: true,
              openDrawer: !isMobile || alreadyFocused,
            });
          }
        } else if (this.panning) {
          this.panning = false;
          if (!this.didDrag && e.target === this.svg) {
            this.selectedCharId = null;
            this.selectedEdge = null;
            this.hideEdgeBanner();
            this.hideFocusBar();
            this.applyFocusVisuals(null);
          }
        }
      };

      this.svg.addEventListener("pointerup", endPointer);
      this.svg.addEventListener("pointercancel", endPointer);
    }

    zoomBy(factor) {
      const { w, h } = this.getViewportSize();
      const target = Core.applyZoomAtPoint(this.transform, factor, w / 2, h / 2);
      this.animateTransformTo(target, 160);
    }

    applyTransform() {
      if (this.viewportG) {
        this.viewportG.setAttribute(
          "transform",
          `translate(${this.transform.x.toFixed(1)}, ${this.transform.y.toFixed(1)}) scale(${this.transform.k.toFixed(3)})`
        );
      }
    }

    rebuild() {
      const { nodes: rawNodes, edges } = filterGraphData(
        this.data.characters,
        this.data.relations,
        this.scope,
        this.activeTypes
      );
      this.nodes = Core.computeLayout(rawNodes, edges);
      this.edges = edges;
      this.nodeMap = new Map(this.nodes.map((n) => [n.id, n]));

      this.svg.innerHTML = "";

      const defs = createSvgEl("defs");
      this.nodes.forEach((n) => {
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

      // Render edges (plus transparent wider hit-target stroke for easier mobile tap!)
      this.edgeDomList = [];
      this.edges.forEach((e, idx) => {
        const meta = REL_META[e.type] || { color: "#c9a25b", label: e.type };
        const path = createSvgEl("path", {
          class: "graph-edge",
          stroke: meta.color,
          "stroke-width": 1.9,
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

      // Render circular portrait nodes + pulsing beacon ring
      this.nodeDomMap = new Map();
      this.nodes.forEach((n) => {
        const g = createSvgEl("g", {
          class: "graph-node",
          "data-char-id": n.id,
        });

        const ringColor = GROUP_COLORS[n.group] || "#c9a25b";
        g.appendChild(
          createSvgEl("circle", {
            cx: 0,
            cy: 0,
            r: n.r + 7,
            fill: "none",
            stroke: "#e3bf78",
            "stroke-width": 2.4,
            class: "graph-beacon-ring",
          })
        );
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

        const label = createSvgEl("text", {
          x: 0,
          y: n.r + 15,
          class: "graph-node-label",
        });
        label.textContent = getGraphLabel(n);
        g.appendChild(label);

        this.nodesG.appendChild(g);
        this.nodeDomMap.set(n.id, g);
      });

      this.updatePositionsDom();
      this.fitToViewport(false);

      if (this.selectedCharId && this.nodeMap.has(this.selectedCharId)) {
        this.applyFocusVisuals(this.selectedCharId);
        this.renderFocusBar(this.nodeMap.get(this.selectedCharId));
      }
    }

    updatePositionsDom() {
      this.nodes.forEach((n) => {
        const g = this.nodeDomMap.get(n.id);
        if (g) g.setAttribute("transform", `translate(${n.x.toFixed(1)}, ${n.y.toFixed(1)})`);
      });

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

    renderFocusBar(node) {
      if (!this.focusBar || !node) return;
      const nb = Core.getNeighborhood(node.id, this.edges);
      this.focusBar.innerHTML = `
        <div class="focus-bar-left">
          <img src="${node.portrait}" alt="${node.name}" />
          <div>
            <div class="focus-bar-name">聚焦：${getGraphLabel(node)}</div>
            <div class="focus-bar-meta">${nb.edgeIndices.size} 条关联命运线已点亮</div>
          </div>
        </div>
        <div class="focus-bar-actions">
          <button type="button" class="primary-btn" style="padding:6px 12px;font-size:0.8rem;" id="focusBarOpenDrawerBtn">看档案</button>
          <button type="button" class="ghost-btn small" id="focusBarClearBtn">看全貌</button>
        </div>
      `;
      this.focusBar.hidden = false;
      this.focusBar.querySelector("#focusBarOpenDrawerBtn").addEventListener("click", () => {
        if (this.callbacks.onSelectCharacter) this.callbacks.onSelectCharacter(node.id);
      });
      this.focusBar.querySelector("#focusBarClearBtn").addEventListener("click", () => {
        this.clearFocus(true);
      });
    }

    hideFocusBar() {
      if (this.focusBar) this.focusBar.hidden = true;
    }

    selectEdge(edge, idx) {
      this.selectedEdge = edge;
      this.selectedCharId = null;
      this.hideFocusBar();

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
            ${srcChar ? getGraphLabel(srcChar) : edge.source} ⇄ ${dstChar ? getGraphLabel(dstChar) : edge.target} · ${edge.label}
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
          <button type="button" class="ghost-btn small" data-open-char="${edge.source}">看 ${srcChar ? getGraphLabel(srcChar) : ""}</button>
          <button type="button" class="ghost-btn small" data-open-char="${edge.target}">看 ${dstChar ? getGraphLabel(dstChar) : ""}</button>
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
        this.nodeDomMap.forEach((g) => g.classList.remove("dimmed", "selected"));
        this.edgeDomList.forEach(({ path, lbl }) => {
          path.classList.remove("dimmed", "highlighted");
          path.setAttribute("stroke-width", "1.9");
          lbl.setAttribute("opacity", "0");
        });
        return;
      }

      const nb = Core.getNeighborhood(charId, this.edges);
      this.edgeDomList.forEach(({ path, lbl, idx }) => {
        const connected = nb.edgeIndices.has(idx);
        path.classList.toggle("highlighted", connected);
        path.classList.toggle("dimmed", !connected);
        path.setAttribute("stroke-width", connected ? "2.9" : "1.5");
        lbl.setAttribute("opacity", connected ? "1" : "0");
      });

      this.nodeDomMap.forEach((g, cid) => {
        g.classList.toggle("dimmed", !nb.nodeIds.has(cid));
        g.classList.toggle("selected", cid === charId);
      });
    }
  }

  window.FateGraph = FateGraph;
  window.FATE_REL_META = REL_META;
})();
