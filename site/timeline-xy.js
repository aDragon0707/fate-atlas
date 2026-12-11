/* ============================================================================
   Fate Chronicle XY Coordinate Dot Timeline (UMD)
   X-Axis: Nonlinear chronological eras (1800 -> 2030s+)
   Y-Axis: 5 Parallel Worldline Tracks (Fuyuki / Apo-sF / FGO / Prisma-EXTRA / TYPE-MOON)
   Each event is a clickable glowing coordinate dot with curved causal bridges
   and an interactive detail inspector card below.
   ============================================================================ */

(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.FateTimelineXY = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const TRACKS = [
    { id: "fuyuki",   label: "冬木正史轴",       short: "冬木正史", color: "#d4a653", group: "main" },
    { id: "apo_sf",   label: "Apocrypha / sF",  short: "Apo / sF", color: "#53b08e", group: "spinoff" },
    { id: "fgo",      label: "FGO 迦勒底轴",     short: "FGO 轴",   color: "#5b9bd5", group: "spinoff" },
    { id: "alt",      label: "魔伊 & EXTRA",    short: "魔伊/月面", color: "#d87a98", group: "spinoff" },
    { id: "typemoon", label: "广义型月基石",      short: "广义型月", color: "#a87be0", group: "lore" },
  ];

  const ERAS = [
    { index: 0,  label: "1800" },
    { index: 1,  label: "1810" },
    { index: 2,  label: "1870" },
    { index: 3,  label: "1930s⚡" },
    { index: 4,  label: "1980s" },
    { index: 5,  label: "1994" },
    { index: 6,  label: "1995-99" },
    { index: 7,  label: "2003" },
    { index: 8,  label: "2004" },
    { index: 9,  label: "2009" },
    { index: 10, label: "2014-16" },
    { index: 11, label: "2030s+" },
  ];

  const EVENTS = [
    {
      id: "xy-founding",
      xIndex: 0,
      track: "fuyuki",
      era: "约 1800 年",
      shortLabel: "御三家建杯",
      labelPos: "top",
      pivotal: false,
      title: "御三家建杯与「天之杯」诞生",
      summary: "爱因兹贝伦、远坂、玛奇里（间桐）在第二魔法使泽尔里奇见证下构筑冬木大圣杯，真正目标是借七骑英灵撕开根源之涡、重现第三法。",
      highlights: ["“万能许愿机”只是诱饵", "羽斯缇萨化作大圣杯炉心", "玛奇里青年时仍怀救世初心"],
      characters: ["matou-zouken", "zelretch", "irisviel"],
      workSlug: "holy-grail-chronicle",
      sectionAnchor: "origin-three-families",
    },
    {
      id: "xy-war1",
      xIndex: 1,
      track: "fuyuki",
      era: "约 1810 年",
      shortLabel: "1战失败",
      labelPos: "bottom",
      pivotal: false,
      title: "第一次圣杯战争：无规则内讧",
      summary: "缺少令咒与细则，从者拒听差遣、御三家反目，促成战后玛奇里完善「三划令咒」与七职阶制度。",
      highlights: ["首次试运行无果而终", "催生令咒强制服从系统"],
      characters: ["matou-zouken"],
      workSlug: "holy-grail-chronicle",
      sectionAnchor: "first-and-second-wars",
    },
    {
      id: "xy-war2",
      xIndex: 2,
      track: "fuyuki",
      era: "约 1870 年",
      shortLabel: "2战·教会介入",
      labelPos: "top",
      pivotal: false,
      title: "第二次圣杯战争：规则与监督确立",
      summary: "全员玉碎惨烈收场；为隐蔽神秘引入圣堂教会作为中立监督者，确立约 60 年一届周期。",
      highlights: ["圣堂教会正式入场监督", "确立大圣杯 + 小圣杯双层结构"],
      characters: ["matou-zouken", "kotomine-kirei"],
      workSlug: "holy-grail-chronicle",
      sectionAnchor: "first-and-second-wars",
    },
    {
      id: "xy-war3",
      xIndex: 3,
      track: "fuyuki",
      era: "1930 年代",
      shortLabel: "3战⚡大分裂",
      labelPos: "top",
      pivotal: true,
      title: "第三次圣杯战争：宇宙分叉分水岭",
      summary: "爱因兹贝伦违规召第八职阶：正史线召出 Avenger 安格拉·曼纽导致大圣杯永久黑化；平行线改召 Ruler 天草四郎，引发大圣杯失窃开启 Apocrypha。",
      highlights: ["正史：黑泥污染大圣杯，许愿只剩毁灭", "平行分支：达尼克劫走无污染大圣杯运往罗马尼亚"],
      characters: ["angra-mainyu", "amakusa-shirou", "matou-zouken"],
      workSlug: "holy-grail-chronicle",
      sectionAnchor: "third-war-divergence",
    },
    {
      id: "xy-mahoyo",
      xIndex: 4,
      track: "typemoon",
      era: "1980 年代末",
      shortLabel: "魔法使之夜",
      labelPos: "top",
      pivotal: false,
      title: "《魔法使之夜》：第五魔法「青」与苍崎姐妹决裂",
      summary: "三咲町游乐园夜战，苍崎青子觉醒第五魔法「青」击退姐姐苍崎橙子；橙子败走创立伽蓝之堂，青子日后点亮《月姬》。",
      highlights: ["型月现代魔术基准线起点", "ufotable 剧场版已于 2026.11 日本公映"],
      characters: ["aozaki-aoko", "aozaki-touko", "kuonji-alice"],
      workSlug: "mahoutsukai-no-yoru",
      sectionAnchor: "outline",
    },
    {
      id: "xy-zero",
      xIndex: 5,
      track: "fuyuki",
      era: "1994 年 11 月",
      shortLabel: "4战 Fate/Zero",
      labelPos: "top",
      pivotal: true,
      title: "第四次圣杯战争（《Fate/Zero》）：冬木大火",
      summary: "切嗣惊觉圣杯已黑化，强令 Saber 斩毁小圣杯引发冬木大火并救下孤儿士郎；因魔力未耗尽，五战周期从 60 年剧缩为 10 年。",
      highlights: ["英雄王受肉、绮礼黑泥重构心脏潜伏十年", "剑鞘阿瓦隆埋入士郎体内", "韦伯幸存蜕变为埃尔梅罗二世"],
      characters: ["emiya-kiritsugu", "artoria-pendragon", "kotomine-kirei", "gilgamesh", "iskandar", "waver-velvet"],
      workSlug: "fate-zero",
      sectionAnchor: "outline",
    },
    {
      id: "xy-knk",
      xIndex: 6,
      track: "typemoon",
      era: "1995–1999 年",
      shortLabel: "空之境界",
      labelPos: "top",
      pivotal: false,
      title: "《空之境界》：根源之涡与苍崎橙子人偶术",
      summary: "直连根源的两仪式与平凡人黑桐干也相遇；苍崎橙子在《矛盾螺旋》展现的完美人偶替身魔术，直接成为十年后拯救 HF 线士郎的伏笔。",
      highlights: ["直死之魔眼与根源之涡直白呈现", "橙子人偶术跨作闭环 FSN HF 结局"],
      characters: ["ryougi-shiki", "kokutou-mikiya", "aozaki-touko"],
      workSlug: "kara-no-kyoukai",
      sectionAnchor: "outline",
    },
    {
      id: "xy-elmelloi",
      xIndex: 7,
      track: "fuyuki",
      era: "2003–2004 初",
      shortLabel: "二世事件簿",
      labelPos: "top",
      pivotal: false,
      title: "《君主·埃尔梅罗二世事件簿》：时钟塔战间期",
      summary: "四战幸存者韦伯成为时钟塔君主，携内弟子格蕾破解魔眼收集列车疑案，遥望极东第五次圣杯战争重启倒计时。",
      highlights: ["时钟塔十二君主与魔术体系教科书", "完美衔接 Zero 与 FSN"],
      characters: ["waver-velvet", "gray", "iskandar", "tohsaka-rin"],
      workSlug: "el-melloi-case-files",
      sectionAnchor: "outline",
    },
    {
      id: "xy-fsn",
      xIndex: 8,
      track: "fuyuki",
      era: "2004 年 2 月",
      shortLabel: "5战 FSN 三线⚡",
      labelPos: "top",
      pivotal: true,
      title: "第五次圣杯战争（《Fate/stay night》Fate / UBW / HF）",
      summary: "同一夜分岔出三条平行路线：Fate（剑鞘守望与阿瓦隆重逢）、UBW（与未来红A审判理想）、HF（背叛抽象正义救樱，伊莉雅关闭大圣杯）。",
      highlights: ["三条路线互为平行，非 1/2/3 季先后关系", "HF 线借苍崎橙子人偶令士郎迎春重生", "同年 10 月《Hollow Ataraxia》四日残响收尾"],
      characters: ["emiya-shirou", "artoria-pendragon", "tohsaka-rin", "matou-sakura", "emiya-archer", "illyasviel"],
      workSlug: "fsn-hf",
      sectionAnchor: "outline",
    },
    {
      id: "xy-apocrypha",
      xIndex: 8.35,
      track: "apo_sf",
      era: "2000 年代",
      shortLabel: "Apocrypha 7v7",
      labelPos: "top",
      pivotal: false,
      title: "《Fate/Apocrypha》：罗马尼亚十四骑圣杯大战",
      summary: "承接第三次劫杯分支：天草四郎企图用未污染大圣杯发动第三法强制救世，贞德与齐格为捍卫人类自由意志迎战，齐格化龙携杯入世界里侧。",
      highlights: ["没有黑泥污染，却面临文明停滞被剪定的危机", "莫德雷德、迦尔纳、阿喀琉斯高光群像"],
      characters: ["jeanne-darc", "sieg", "amakusa-shirou", "mordred", "karna"],
      workSlug: "fate-apocrypha",
      sectionAnchor: "outline",
    },
    {
      id: "xy-fgo-2004",
      xIndex: 8,
      track: "fgo",
      era: "2004 年（独立线）",
      shortLabel: "FGO 唯一冬木战",
      labelPos: "bottom",
      pivotal: false,
      title: "FGO 平行线：唯一一次无污染冬木圣杯战争",
      summary: "切勿与 FSN 混淆！此世界线 2004 年是冬木唯一一届圣杯战争，马里斯比利携所罗门夺冠建立迦勒底，所罗门许愿化为凡人罗曼医生。",
      highlights: ["没有前四战、没有安格拉·曼纽黑泥污染", "为 2016 人理烧却埋下终极泪点伏笔"],
      characters: ["romani-archaman", "fujimaru-ritsuka"],
      workSlug: "fate-grand-order",
      sectionAnchor: "outline",
    },
    {
      id: "xy-prisma",
      xIndex: 8,
      track: "alt",
      era: "2000 年代（无四战）",
      shortLabel: "魔伊 & 雪下誓言",
      labelPos: "bottom",
      pivotal: false,
      title: "《魔法少女☆伊莉雅》&《雪下的誓言》",
      summary: "切嗣与爱丽提前毁掉圣杯保住家人，却牵扯出平行世界美游与“为了妹妹一夜打穿圣杯战”的极致卫宫士郎；终章 FINALE 定档 2027。",
      highlights: ["无四战温柔冬木 vs 濒死冰封平行冬木", "美游线士郎与 HF 线士郎形成极致镜像"],
      characters: ["illyasviel", "miyu-edelfelt", "emiya-shirou"],
      workSlug: "prisma-illya",
      sectionAnchor: "outline",
    },
    {
      id: "xy-tsukihime",
      xIndex: 8,
      track: "typemoon",
      era: "2000 / 2010s",
      shortLabel: "月姬（死徒线）",
      labelPos: "top",
      pivotal: false,
      title: "《月姬》：真祖爱尔奎特与死徒二十七祖互斥世界线",
      summary: "受童年青子赠予魔眼杀眼镜的远野志贵邂逅真祖公主爱尔奎特。因死徒二十七祖强势压制人理奠基，该世界线无法像 Fate 那样召唤英灵。",
      highlights: ["与 Fate 构成“死徒 vs 人理”底层互斥双极", "推荐 2021 重制版，避开 2003 旧版动画"],
      characters: ["arcueid-brunestud", "tohno-shiki", "aozaki-aoko", "zelretch"],
      workSlug: "tsukihime",
      sectionAnchor: "analysis",
    },
    {
      id: "xy-sf",
      xIndex: 9,
      track: "apo_sf",
      era: "2009 年",
      shortLabel: "strange Fake",
      labelPos: "bottom",
      pivotal: false,
      title: "《Fate/strange Fake》：雪原市伪圣杯战争（2026 TV 第1季）",
      summary: "美国盗版复制冬木系统引发真假 13 骑大混战；英雄王与真恩奇都跨越四千年震天重逢，罕见融合英灵与死徒元素。",
      highlights: ["2023 序章 + 2026 年 1 月 TV 第1季 13 话", "二世弟子弗拉特卷入、复仇者阿尔喀德斯登场"],
      characters: ["gilgamesh", "enkidu", "heracles", "waver-velvet"],
      workSlug: "fate-strange-fake",
      sectionAnchor: "outline",
    },
    {
      id: "xy-dismantle",
      xIndex: 10,
      track: "fuyuki",
      era: "约 2014 年",
      shortLabel: "大圣杯解体战",
      labelPos: "top",
      pivotal: false,
      title: "大圣杯解体战争：冬木两百年诅咒永久落幕",
      summary: "Fate 与 UBW 线约十年后，远坂凛携手恩师君主·埃尔梅罗二世重返冬木，击败魔术协会觊觎派彻底解体大圣杯。",
      highlights: ["规模不亚于正统圣杯战争", "冬木圣杯系统自此永久终结"],
      characters: ["tohsaka-rin", "waver-velvet"],
      workSlug: "holy-grail-chronicle",
      sectionAnchor: "dismantling-war",
    },
    {
      id: "xy-fgo-2016",
      xIndex: 10,
      track: "fgo",
      era: "2015–2016 年",
      shortLabel: "FGO 人理烧却",
      labelPos: "bottom",
      pivotal: true,
      title: "FGO 动画全主线：人理烧却、卡美洛、巴比伦尼亚与所罗门",
      summary: "魔神王盖提亚焚毁三千年人类史；最后凡人御主立香与玛修携手贤王吉尔伽美什、梅林杀穿特异点，罗曼以 Ars Nova 自我抹消换回人类明天。",
      highlights: ["First Order → 卡美洛 → 巴比伦尼亚 → 终章所罗门", "贤王与罗曼医生弧光封神"],
      characters: ["fujimaru-ritsuka", "mash-kyrielight", "romani-archaman", "gilgamesh", "merlin"],
      workSlug: "fate-grand-order",
      sectionAnchor: "analysis",
    },
    {
      id: "xy-extra",
      xIndex: 11,
      track: "alt",
      era: "2030 年代以后",
      shortLabel: "EXTRA 月面",
      labelPos: "top",
      pivotal: false,
      title: "《Fate/EXTRA Last Encore》：月面灵子圣杯战争",
      summary: "1970s 地球魔力枯竭后，人类意识上传月球超级计算机 SE.RA.PH；败者怨念聚成的“死面”白野与红衣皇帝尼禄攀登七层炽天之槛。",
      highlights: ["独立于冬木的赛博月面分支", "动画为 PSP 原作坏结局千年后的续篇"],
      characters: ["nero-claudius", "tohsaka-rin", "emiya-archer"],
      workSlug: "fate-extra-last-encore",
      sectionAnchor: "outline",
    },
  ];

  // Solid same-track trajectories + dashed cross-track causal bridges
  const LINKS = [
    // Fuyuki Main Track
    { from: "xy-founding", to: "xy-war1", style: "solid", color: "#d4a653" },
    { from: "xy-war1",     to: "xy-war2", style: "solid", color: "#d4a653" },
    { from: "xy-war2",     to: "xy-war3", style: "solid", color: "#d4a653" },
    { from: "xy-war3",     to: "xy-zero", style: "solid", color: "#c44444" },
    { from: "xy-zero",     to: "xy-elmelloi", style: "solid", color: "#d4a653" },
    { from: "xy-elmelloi", to: "xy-fsn",  style: "solid", color: "#d4a653" },
    { from: "xy-fsn",      to: "xy-dismantle", style: "solid", color: "#d4a653" },
    // Cross-track branch splits & bridges
    { from: "xy-war3",     to: "xy-apocrypha", style: "branch", color: "#53b08e" },
    { from: "xy-fsn",      to: "xy-sf",        style: "branch", color: "#53b08e" },
    { from: "xy-fgo-2004", to: "xy-fgo-2016",  style: "solid",  color: "#5b9bd5" },
    { from: "xy-zero",     to: "xy-prisma",    style: "dashed", color: "#d87a98" },
    { from: "xy-mahoyo",   to: "xy-knk",       style: "solid",  color: "#a87be0" },
    { from: "xy-mahoyo",   to: "xy-tsukihime", style: "dashed", color: "#a87be0" },
    { from: "xy-knk",      to: "xy-fsn",       style: "dashed", color: "#a87be0" },
  ];

  function getSchema() {
    return { tracks: TRACKS, eras: ERAS, events: EVENTS, links: LINKS };
  }

  function computePlotGeometry(svgW, svgH) {
    const width = svgW || 1120;
    const height = svgH || 400;
    const plotLeft = 148;
    const plotRight = width - 46;
    const plotTop = 44;
    const plotBottom = height - 48;
    const xStep = (plotRight - plotLeft) / (ERAS.length - 1);
    const yStep = (plotBottom - plotTop) / (TRACKS.length - 1);

    const trackIndexMap = new Map(TRACKS.map((t, i) => [t.id, i]));
    const trackColorMap = new Map(TRACKS.map((t) => [t.id, t.color]));

    const eraCoords = ERAS.map((e) => ({
      ...e,
      x: plotLeft + e.index * xStep,
    }));

    const trackCoords = TRACKS.map((t, i) => ({
      ...t,
      y: plotTop + i * yStep,
    }));

    const points = EVENTS.map((ev) => {
      const ti = trackIndexMap.get(ev.track);
      return {
        ...ev,
        cx: plotLeft + ev.xIndex * xStep,
        cy: plotTop + ti * yStep,
        color: trackColorMap.get(ev.track) || "#d4a653",
      };
    });

    const pointMap = new Map(points.map((p) => [p.id, p]));
    const curves = LINKS.map((lk) => {
      const a = pointMap.get(lk.from);
      const b = pointMap.get(lk.to);
      if (!a || !b) return null;
      const dx = b.cx - a.cx;
      const d =
        Math.abs(a.cy - b.cy) < 1
          ? `M ${a.cx.toFixed(1)} ${a.cy.toFixed(1)} L ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`
          : `M ${a.cx.toFixed(1)} ${a.cy.toFixed(1)} C ${(a.cx + dx * 0.45).toFixed(1)} ${a.cy.toFixed(1)}, ${(a.cx + dx * 0.55).toFixed(1)} ${b.cy.toFixed(1)}, ${b.cx.toFixed(1)} ${b.cy.toFixed(1)}`;
      return { ...lk, d };
    }).filter(Boolean);

    return { width, height, plotLeft, plotRight, plotTop, plotBottom, eraCoords, trackCoords, points, curves };
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * Mount interactive XY coordinate timeline inside `container`.
   * helpers: { charChipHtml(cid), workTitle(slug) }
   */
  function mount(container, helpers) {
    const geom = computePlotGeometry(1100, 390);
    let activeTrackFilter = "all";
    let activeEventId = "xy-war3"; // Start highlighted on the iconic 1930s Divergence dot!

    function getVisibleEvents() {
      if (activeTrackFilter === "all") return geom.points;
      if (activeTrackFilter === "main") return geom.points.filter((p) => p.track === "fuyuki");
      if (activeTrackFilter === "spinoff") return geom.points.filter((p) => ["apo_sf", "fgo", "alt"].includes(p.track));
      return geom.points.filter((p) => p.track === "typemoon");
    }

    function render() {
      const visible = getVisibleEvents();
      const visibleIds = new Set(visible.map((v) => v.id));
      if (!visibleIds.has(activeEventId) && visible.length) {
        activeEventId = visible[0].id;
      }
      const curIdx = Math.max(0, visible.findIndex((p) => p.id === activeEventId));
      const cur = visible[curIdx] || geom.points[0];
      const curTrack = TRACKS.find((t) => t.id === cur.track);

      container.innerHTML = `
        <section class="xy-timeline-card" aria-label="Fate & 型月 XY 坐标点状交互时间轴">
          <div class="xy-head">
            <div>
              <h3>✦ XY 坐标点状时间轴（横轴 = 年代 · 纵轴 = 平行世界线）</h3>
              <p class="xy-sub">点击任意坐标圆点查看因果与人物；虚线代表跨世界线分叉或设定直连（手机端可左右滑动全图，或直接点下方“上一/下一节点”巡游）</p>
            </div>
            <div class="xy-filter-pills">
              <button type="button" class="mini-pill ${activeTrackFilter === "all" ? "xy-pill-active" : ""}" data-xy-filter="all">全部 5 轨 (${geom.points.length})</button>
              <button type="button" class="mini-pill ${activeTrackFilter === "main" ? "xy-pill-active" : ""}" data-xy-filter="main">仅冬木正史</button>
              <button type="button" class="mini-pill ${activeTrackFilter === "spinoff" ? "xy-pill-active" : ""}" data-xy-filter="spinoff">平行外传</button>
              <button type="button" class="mini-pill ${activeTrackFilter === "lore" ? "xy-pill-active" : ""}" data-xy-filter="lore">广义型月</button>
            </div>
          </div>

          <div class="xy-scroll-wrap" id="xyScrollWrap">
            <svg class="xy-svg" viewBox="0 0 ${geom.width} ${geom.height}" width="${geom.width}" height="${geom.height}" role="img" aria-label="Fate 1800到2030年代平行世界线XY点状时间轴">
              <!-- Vertical X-Axis Era Gridlines & Labels -->
              ${geom.eraCoords
                .map(
                  (ec) => `
                <line x1="${ec.x.toFixed(1)}" y1="${geom.plotTop - 16}" x2="${ec.x.toFixed(1)}" y2="${geom.plotBottom + 14}" class="xy-grid-v" />
                <text x="${ec.x.toFixed(1)}" y="${geom.height - 14}" class="xy-axis-x">${esc(ec.label)}</text>`
                )
                .join("")}

              <!-- Horizontal Y-Axis Worldline Rails & Track Labels -->
              ${geom.trackCoords
                .map(
                  (tc) => `
                <line x1="${geom.plotLeft - 8}" y1="${tc.y.toFixed(1)}" x2="${geom.plotRight + 14}" y2="${tc.y.toFixed(1)}" stroke="${tc.color}" stroke-opacity="0.22" stroke-width="1.5" />
                <rect x="8" y="${(tc.y - 12).toFixed(1)}" width="4" height="24" rx="2" fill="${tc.color}" />
                <text x="18" y="${(tc.y + 4).toFixed(1)}" class="xy-axis-y" fill="${tc.color}">${esc(tc.label)}</text>`
                )
                .join("")}

              <!-- Causal & Branch Trajectories -->
              ${geom.curves
                .map((c) => {
                  const dim = activeTrackFilter !== "all" && (!visibleIds.has(c.from) || !visibleIds.has(c.to));
                  const dash = c.style === "dashed" ? 'stroke-dasharray="5 5"' : c.style === "branch" ? 'stroke-dasharray="8 4"' : "";
                  return `<path d="${c.d}" fill="none" stroke="${c.color}" stroke-width="${c.style === "solid" ? 2.4 : 2}" ${dash} opacity="${dim ? 0.14 : 0.72}" />`;
                })
                .join("")}

              <!-- Interactive Event Coordinate Dots -->
              ${geom.points
                .map((pt) => {
                  const isActive = pt.id === cur.id;
                  const isDim = activeTrackFilter !== "all" && !visibleIds.has(pt.id);
                  const r = isActive ? 10 : pt.pivotal ? 8 : 6.5;
                  const labelY = pt.labelPos === "bottom" ? pt.cy + r + 15 : pt.cy - r - 8;
                  return `
                  <g class="xy-dot-node ${isActive ? "active" : ""} ${isDim ? "dimmed" : ""}" data-xy-event="${esc(pt.id)}" tabindex="0" role="button" aria-label="${esc(pt.era)} ${esc(pt.shortLabel)}">
                    ${isActive ? `<circle cx="${pt.cx.toFixed(1)}" cy="${pt.cy.toFixed(1)}" r="17" fill="${pt.color}" opacity="0.22" class="xy-pulse-halo" />` : ""}
                    <circle cx="${pt.cx.toFixed(1)}" cy="${pt.cy.toFixed(1)}" r="${r + 8}" fill="transparent" />
                    <circle cx="${pt.cx.toFixed(1)}" cy="${pt.cy.toFixed(1)}" r="${r}" fill="${isActive ? pt.color : "var(--bg-page)"}" stroke="${pt.color}" stroke-width="${isActive ? 3 : 2.4}" />
                    <text x="${pt.cx.toFixed(1)}" y="${labelY.toFixed(1)}" class="xy-dot-label ${isActive ? "active" : ""}">${esc(pt.shortLabel)}</text>
                  </g>`;
                })
                .join("")}
            </svg>
          </div>

          <!-- Selected Event Detail Inspector + Mobile-Friendly Stepper -->
          <div class="xy-inspector">
            <div class="xy-inspector-top">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="timeline-era">${esc(cur.era)}</span>
                <span class="badge" style="border-color:${curTrack.color};color:${curTrack.color};">${esc(curTrack.label)}</span>
                ${cur.pivotal ? '<span class="badge crimson">关键转折点</span>' : ""}
              </div>
              <div class="xy-stepper">
                <button type="button" class="ghost-btn small" id="xyPrevBtn" aria-label="上一事件">◀ 上一点</button>
                <span class="xy-step-count">${curIdx + 1} / ${visible.length}</span>
                <button type="button" class="ghost-btn small" id="xyNextBtn" aria-label="下一事件">下一点 ▶</button>
              </div>
            </div>

            <h4 class="xy-inspector-title">${esc(cur.title)}</h4>
            <p class="xy-inspector-summary">${esc(cur.summary)}</p>

            <div class="xy-highlights">
              ${cur.highlights.map((h) => `<span class="xy-hl-chip">✦ ${esc(h)}</span>`).join("")}
            </div>

            <div class="xy-inspector-foot">
              <div class="cast-chips">
                ${cur.characters.map((cid) => helpers.charChipHtml(cid)).join("")}
              </div>
              <a class="primary-btn" style="padding:7px 14px;font-size:0.84rem;" href="#work/${esc(cur.workSlug)}/${esc(cur.sectionAnchor)}">直达《${esc(helpers.workTitle(cur.workSlug))}》图解 →</a>
            </div>
          </div>
        </section>
      `;

      // Bind interactions
      container.querySelectorAll("[data-xy-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeTrackFilter = btn.getAttribute("data-xy-filter");
          render();
        });
      });

      container.querySelectorAll("[data-xy-event]").forEach((g) => {
        const select = () => {
          activeEventId = g.getAttribute("data-xy-event");
          render();
        };
        g.addEventListener("click", select);
        g.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            select();
          }
        });
      });

      container.querySelector("#xyPrevBtn").addEventListener("click", () => {
        const nextIdx = (curIdx - 1 + visible.length) % visible.length;
        activeEventId = visible[nextIdx].id;
        render();
        scrollActiveDotIntoView(visible[nextIdx].cx);
      });

      container.querySelector("#xyNextBtn").addEventListener("click", () => {
        const nextIdx = (curIdx + 1) % visible.length;
        activeEventId = visible[nextIdx].id;
        render();
        scrollActiveDotIntoView(visible[nextIdx].cx);
      });
    }

    function scrollActiveDotIntoView(cx) {
      const wrap = container.querySelector("#xyScrollWrap");
      if (!wrap || wrap.scrollWidth <= wrap.clientWidth) return;
      const targetLeft = Math.max(0, cx - wrap.clientWidth * 0.5);
      wrap.scrollTo({ left: targetLeft, behavior: "smooth" });
    }

    render();
  }

  return {
    getSchema,
    computePlotGeometry,
    mount,
  };
});
