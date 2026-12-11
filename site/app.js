/* ============================================================================
   Fate & TYPE-MOON Grand Atlas — Main SPA Controller & Visual Storyboard Engine
   ============================================================================ */

(function () {
  const DATA = window.FATE_ATLAS_DATA;
  if (!DATA) {
    document.getElementById("appMain").innerHTML =
      '<div class="loading-shell">未能加载 atlas-data.js，请确认已运行 python scripts/build_site.py。</div>';
    return;
  }

  const REL_META = window.FATE_REL_META || {};
  const CHAR_MAP = new Map(DATA.characters.map((c) => [c.id, c]));
  const WORK_MAP = new Map(DATA.works.map((w) => [w.slug, w]));

  const STORAGE_WATCHED = "fate_atlas_watched_v1";
  const STORAGE_THEME = "fate_atlas_theme_v1";
  const STORAGE_ROUTE = "fate_atlas_route_v1";

  let watchedSlugs = new Set(loadJsonStorage(STORAGE_WATCHED, []));
  let activeWatchRouteId = localStorage.getItem(STORAGE_ROUTE) || DATA.watchGuide.routes[0].id;
  let activeCharGroup = "all";
  let activeCharFilterText = "";
  let activeGraphInstance = null;
  let currentDrawerCharId = null;

  const mainEl = document.getElementById("appMain");
  const drawerEl = document.getElementById("charDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const drawerBody = document.getElementById("drawerBody");
  const drawerHeaderMeta = document.getElementById("drawerHeaderMeta");
  const searchModal = document.getElementById("searchModal");
  const searchInput = document.getElementById("globalSearchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const searchResults = document.getElementById("searchResults");
  const toastEl = document.getElementById("toast");
  const lightboxEl = document.getElementById("posterLightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxCaption = document.getElementById("lightboxCaption");

  function loadJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveWatched() {
    try {
      localStorage.setItem(STORAGE_WATCHED, JSON.stringify([...watchedSlugs]));
    } catch {}
  }

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function copyTextSafe(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(successMsg);
    } catch {
      showToast("复制受限，请手动复制地址栏链接");
    }
    document.body.removeChild(ta);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shortCharName(c) {
    if (!c) return "";
    return c.name.replace(/（.*?）/g, "").split("·")[0].length <= 1
      ? c.name.replace(/（.*?）/g, "")
      : c.name.replace(/（.*?）/g, "").length > 6
      ? c.name.replace(/（.*?）/g, "").split("·")[0]
      : c.name.replace(/（.*?）/g, "");
  }

  function charChipHtml(cid, labelOverride) {
    const c = CHAR_MAP.get(cid);
    if (!c) return esc(cid);
    return `<button type="button" class="char-chip" data-char-id="${esc(cid)}"><img src="${esc(c.portrait)}" alt="${esc(c.name)}" loading="lazy" /><span>${esc(labelOverride || c.name.split("（")[0])}</span></button>`;
  }

  function avatarBtnHtml(cid) {
    const c = CHAR_MAP.get(cid);
    if (!c) return "";
    return `<button type="button" class="matchup-avatar-btn" data-char-id="${esc(cid)}" title="点击查看 ${esc(c.name)} 档案"><img src="${esc(c.portrait)}" alt="${esc(c.name)}" loading="lazy" /><span>${esc(shortCharName(c))}</span></button>`;
  }

  function beatAvatarHtml(cid) {
    const c = CHAR_MAP.get(cid);
    if (!c) return "";
    return `<button type="button" class="beat-avatar-btn" data-char-id="${esc(cid)}" title="${esc(c.name)}（点击查看身份档案）"><img src="${esc(c.portrait)}" alt="${esc(c.name)}" loading="lazy" /></button>`;
  }

  function chainChipHtml(cid, text, workHref) {
    const c = CHAR_MAP.get(cid);
    const img = c ? `<img src="${esc(c.portrait)}" alt="${esc(c.name)}" loading="lazy" />` : "";
    if (workHref) {
      return `<a class="chain-chip" href="${esc(workHref)}">${img}<span>${esc(text)}</span></a>`;
    }
    return `<button type="button" class="chain-chip" data-char-id="${esc(cid)}">${img}<span>${esc(text)}</span></button>`;
  }

  /* ==================== Lightbox for Official Posters ==================== */
  function openLightbox(src, caption) {
    if (!lightboxEl) return;
    lightboxImg.src = src;
    lightboxImg.alt = caption || "";
    lightboxCaption.textContent = caption || "";
    lightboxEl.classList.add("open");
    lightboxEl.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    if (!lightboxEl) return;
    lightboxEl.classList.remove("open");
    lightboxEl.setAttribute("aria-hidden", "true");
  }

  if (lightboxEl) {
    document.getElementById("lightboxCloseBtn").addEventListener("click", closeLightbox);
    lightboxEl.addEventListener("click", (e) => {
      if (e.target === lightboxEl) closeLightbox();
    });
  }

  /* ==================== Theme Switcher ==================== */
  function applyTheme(theme, instant) {
    if (instant) {
      document.documentElement.classList.add("theme-switching");
    }
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {}
    const icon = document.getElementById("themeIcon");
    const txt = document.getElementById("themeText");
    if (theme === "dark") {
      icon.textContent = "☀";
      txt.textContent = "羊皮纸浅色";
    } else {
      icon.textContent = "☾";
      txt.textContent = "黑曜石暗色";
    }
    if (instant) {
      void document.documentElement.offsetHeight;
      requestAnimationFrame(() => document.documentElement.classList.remove("theme-switching"));
    }
  }

  applyTheme(localStorage.getItem(STORAGE_THEME) || "dark", false);
  document.getElementById("themeToggleBtn").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(cur === "dark" ? "light" : "dark", true);
  });

  document.getElementById("copyShareBtn").addEventListener("click", () => {
    copyTextSafe(window.location.href, "已复制当前页面深链接，可直接分享给朋友！");
  });

  /* ==================== Special Visual Architecture Diagrams ==================== */
  function renderSpecialDiagram(type, currentSlug) {
    if (type === "grail-chronicle-map") {
      return `
        <section class="diagram-stage" aria-label="冬木圣杯战争200年因果与平行宇宙分叉总图">
          <div class="diagram-title-row">
            <h3>✦ 一图看懂：冬木圣杯战争 200 年因果链与平行世界大分裂</h3>
            <span class="visual-block-sub">点击任意节点或人物头像直达对应作品 / 身份档案</span>
          </div>
          <div class="grail-flow-root">
            <div class="flow-pill-node">
              <div class="flow-pill-era">1800 年 · 起点</div>
              <div class="flow-pill-title">御三家建杯（实为第三法通道）</div>
              <div class="beat-avatars">${beatAvatarHtml("matou-zouken")}${beatAvatarHtml("irisviel")}${beatAvatarHtml("zelretch")}</div>
            </div>
            <span class="flow-arrow-icon">➔</span>
            <div class="flow-pill-node">
              <div class="flow-pill-era">1810–1870 · 规则成型</div>
              <div class="flow-pill-title">1~2次失败 → 令咒 & 教会监督</div>
              <div class="beat-avatars">${beatAvatarHtml("matou-zouken")}${beatAvatarHtml("kotomine-kirei")}</div>
            </div>
            <span class="flow-arrow-icon">➔</span>
            <div class="flow-pill-node split-hub">
              <div class="flow-pill-era" style="color:var(--crimson);">1930s · 第三次战争分水岭 ⚡</div>
              <div class="flow-pill-title">爱因兹贝伦违规召第八职阶</div>
              <div class="beat-avatars">${beatAvatarHtml("angra-mainyu")}${beatAvatarHtml("amakusa-shirou")}</div>
            </div>
          </div>

          <div class="grail-tracks">
            <div class="grail-track">
              <div class="grail-track-label" style="color:var(--crimson);">主轴 A · 正史黑圣杯<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">召 Avenger 安格拉·曼纽</span></div>
              <div class="grail-track-chain">
                ${chainChipHtml("angra-mainyu", "圣杯永久黑化")}
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("emiya-kiritsugu", "1994 四战 Zero 大火", "#work/fate-zero")}
                <span class="flow-arrow-icon">➔</span>
                <span class="badge crimson">残余魔力缩至10年</span>
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("emiya-shirou", "2004 五战 FSN 三线", "#work/fsn-ubw")}
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("waver-velvet", "2014 凛+二世解体战争", "#work/holy-grail-chronicle/dismantling-war")}
              </div>
            </div>

            <div class="grail-track">
              <div class="grail-track-label" style="color:var(--grp-spinoffs);">分支 B · Apocrypha<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">改召 Ruler 天草四郎</span></div>
              <div class="grail-track-chain">
                ${chainChipHtml("amakusa-shirou", "无污染圣杯被劫往东欧")}
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("jeanne-darc", "罗马尼亚 7v7 圣杯大战", "#work/fate-apocrypha")}
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("sieg", "齐格化龙携杯飞入世界里侧", "#work/fate-apocrypha/analysis")}
              </div>
            </div>

            <div class="grail-track">
              <div class="grail-track-label" style="color:var(--grp-masters);">独立分支 C · FGO 迦勒底<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">无前四战，2004唯一一届</span></div>
              <div class="grail-track-chain">
                ${chainChipHtml("romani-archaman", "所罗门夺冠许愿化凡人罗曼")}
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("fujimaru-ritsuka", "2016 人理烧却 · 修复七大特异点", "#work/fate-grand-order")}
                <span class="flow-arrow-icon">➔</span>
                ${chainChipHtml("mash-kyrielight", "冠位时间神殿终战", "#work/fate-grand-order/analysis")}
              </div>
            </div>
          </div>
        </section>`;
    }

    if (type === "fsn-routes-map") {
      const routes = [
        {
          slug: "fsn-fate",
          title: "Route 1 · Fate 线",
          hero: "artoria-pendragon",
          trigger: "初夜 Saber 砍伤红A，红A长期退场休养",
          theme: "守望理想之美（剑与鞘的互相救赎）",
          climax: "归还剑鞘阿瓦隆完防乖离剑、斩杀英雄王",
          ending: "亚瑟王安眠告别 → 《Last Episode》阿瓦隆重逢",
        },
        {
          slug: "fsn-ubw",
          title: "Route 2 · UBW 线",
          hero: "tohsaka-rin",
          trigger: "士郎用令咒阻止 Saber 砍伤红A → 红A满血盯梢",
          theme: "审判理想（未来的自己跨越时空来抹杀梦想）",
          climax: "无限剑制内战打醒红A + 天克轻敌英雄王",
          ending: "红A释然退场 → 凛伴士郎赴伦敦时钟塔",
        },
        {
          slug: "fsn-hf",
          title: "Route 3 · Heaven's Feel 线",
          hero: "matou-sakura",
          trigger: "送樱回家撞见间桐脏砚 → 老虫子提前引爆黑圣杯",
          theme: "背叛抽象正义，只为拯救眼前的唯一一人",
          climax: "红A献臂 · R姐战黑呆 · 姐妹拥抱 · 士郎拳战绮礼",
          ending: "伊莉雅第三法永久关闭大圣杯 → 苍崎橙子人偶迎春",
        },
      ];
      return `
        <section class="diagram-stage" aria-label="Fate/stay night 三条平行路线可视化分岔对照图">
          <div class="diagram-title-row">
            <h3>✦ 一图分清：2004 年 2 月同一夜分岔出的三条 FSN 平行路线</h3>
            <span class="visual-block-sub">三条线不是第 1/2/3 季，点击任一列立即切换精讲</span>
          </div>
          <div class="fsn-root-banner">
            共同历史起点：2004 年 2 月初 · ${charChipHtml("emiya-shirou")} 遭枪兵灭口被 ${charChipHtml("tohsaka-rin")} 救活 → 凭剑鞘召唤 ${charChipHtml("artoria-pendragon")}
          </div>
          <div class="fsn-routes-grid">
            ${routes
              .map((r) => {
                const hc = CHAR_MAP.get(r.hero);
                return `
                <a class="fsn-route-col ${r.slug === currentSlug ? "current" : ""}" href="#work/${r.slug}">
                  <div class="fsn-route-head">
                    <img src="${esc(hc.portrait)}" alt="${esc(hc.name)}" loading="lazy" />
                    <div>
                      <div style="font-family:var(--font-serif);font-weight:700;color:var(--accent-bright);">${r.title}</div>
                      <div style="font-size:0.74rem;color:var(--text-muted);">女主核心：${esc(hc.name)} ${r.slug === currentSlug ? "· 当前查看" : ""}</div>
                    </div>
                  </div>
                  <div class="fsn-route-kv"><strong>⚡ 分岔开关：</strong>${r.trigger}</div>
                  <div class="fsn-route-kv"><strong>✦ 哲学主题：</strong>${r.theme}</div>
                  <div class="fsn-route-kv"><strong>⚔ 最高潮：</strong>${r.climax}</div>
                  <div class="fsn-route-kv"><strong>❀ 结局归宿：</strong>${r.ending}</div>
                </a>`;
              })
              .join("")}
          </div>
        </section>`;
    }

    if (type === "cosmology-layers") {
      return `
        <section class="diagram-stage" aria-label="型月宇宙四层架构可视化总图">
          <div class="diagram-title-row">
            <h3>✦ 一图贯通：型月宇宙四层法则与 Fate / 月姬世界线分界</h3>
            <span class="visual-block-sub">自顶向下看懂根源、五大魔法、抑止力双翼与宇宙互斥律</span>
          </div>
          <div class="cosmo-layers">
            <div class="cosmo-tier">
              <div class="cosmo-tier-tag">Tier 0 · 宇宙顶点<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">万事万物的起点与终点</span></div>
              <div class="grail-track-chain">
                ${chainChipHtml("ryougi-shiki", "根源之涡（「 」/ 阿卡夏记录）— 两仪式肉体直连", "#work/kara-no-kyoukai")}
                ${chainChipHtml("matou-zouken", "全天下魔术师（含冬木御三家）毕生追求的终极目标", "#work/holy-grail-chronicle")}
              </div>
            </div>
            <div class="cosmo-tier">
              <div class="cosmo-tier-tag">Tier 1 · 现存五大魔法<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">人类科技永不能及的奇迹</span></div>
              <div class="grail-track-chain">
                ${chainChipHtml("kuonji-alice", "第一法相关 · 童话系")}
                ${chainChipHtml("zelretch", "第二法 · 平行世界万华镜")}
                ${chainChipHtml("illyasviel", "第三法 · 天之杯（灵魂物质化）")}
                <span class="mini-pill">第四法 · 隐匿</span>
                ${chainChipHtml("aozaki-aoko", "第五法 · 青（时间因果借贷）", "#work/mahoutsukai-no-yoru")}
              </div>
            </div>
            <div class="cosmo-tier">
              <div class="cosmo-tier-tag">Tier 2 · 抑止力与修剪<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">世界存续防火墙</span></div>
              <div class="cosmo-split-row">
                <div class="cosmo-split-box">${charChipHtml("emiya-archer")} <strong>阿赖耶识（人类集体求生欲）</strong>：英灵座、守护者、人理修复</div>
                <span class="flow-arrow-icon" style="text-align:center;">⇄</span>
                <div class="cosmo-split-box">${charChipHtml("arcueid-brunestud")} <strong>盖亚（星球本身意志）</strong>：真祖、幻想种、精灵；每百年修剪「剪定事象」</div>
              </div>
            </div>
            <div class="cosmo-tier">
              <div class="cosmo-tier-tag">Tier 3 · 宇宙互斥天平<br/><span style="font-size:0.74rem;color:var(--text-muted);font-weight:400;">为什么两条线互不兼容</span></div>
              <div class="cosmo-split-row">
                <div class="cosmo-split-box" style="border-color:var(--accent);">
                  <strong style="color:var(--accent-bright);">Fate 世界线（人理奠基强势）</strong><br/>
                  ✔ 可以召唤英灵从者举办圣杯战争<br/>
                  ✖ 不存在“死徒二十七祖”霸权制度
                </div>
                <span class="badge crimson" style="text-align:center;">底层互斥 ⚡</span>
                <div class="cosmo-split-box" style="border-color:var(--grp-typemoon);">
                  <strong style="color:var(--grp-typemoon);">月姬世界线（死徒势力强势）</strong><br/>
                  ✔ 存在威震暗夜的「死徒二十七祖」<br/>
                  ✖ 无法召唤从者（靠埋葬机关/魔眼对抗）
                </div>
              </div>
            </div>
          </div>
        </section>`;
    }
    return "";
  }

  /* ==================== Navigation & URL Hash Router ==================== */
  function setActiveNav(navKey) {
    document.querySelectorAll(".nav-link, .mobile-tab").forEach((a) => {
      a.classList.toggle("active", a.getAttribute("data-nav") === navKey);
    });
  }

  function navigateTo(hash) {
    if (window.location.hash === hash) {
      handleRoute();
    } else {
      window.location.hash = hash;
    }
  }

  function resetScrollTop() {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function handleRoute() {
    const raw = (window.location.hash || "#guide").slice(1);
    const [pathPart, queryPart] = raw.split("?");
    const segments = pathPart.split("/").filter(Boolean);
    const params = new URLSearchParams(queryPart || "");
    const head = segments[0] || "guide";

    if (activeGraphInstance && typeof activeGraphInstance.destroy === "function") {
      activeGraphInstance.destroy();
    }
    activeGraphInstance = null;

    if (head === "guide") {
      setActiveNav("guide");
      renderGuideView();
      resetScrollTop();
    } else if (head === "chronicle") {
      setActiveNav("chronicle");
      renderChronicleView();
      resetScrollTop();
    } else if (head === "work" || head === "works") {
      setActiveNav("works");
      const slug = segments[1] && WORK_MAP.has(segments[1]) ? segments[1] : "fate-zero";
      const secId = segments[2] || null;
      renderWorkView(slug, secId);
    } else if (head === "graph") {
      setActiveNav("graph");
      renderGraphView(params.get("scope"), params.get("focus"));
      resetScrollTop();
    } else if (head === "characters") {
      setActiveNav("characters");
      renderCharactersView();
      resetScrollTop();
    } else if (head === "character") {
      setActiveNav("characters");
      renderCharactersView();
      resetScrollTop();
      const cid = segments[1];
      if (cid && CHAR_MAP.has(cid)) {
        openCharDrawer(cid);
      }
    } else if (head === "lore") {
      setActiveNav("lore");
      renderLoreView(segments[1] || null);
      if (!segments[1]) resetScrollTop();
    } else {
      setActiveNav("guide");
      renderGuideView();
      resetScrollTop();
    }
  }

  window.addEventListener("hashchange", handleRoute);

  /* ==================== View 1: Watch Guide (with Official Posters!) ==================== */
  function buildWatchProgressMarkdown(route) {
    const lines = [
      `# Fate 全系列追番进度（${route.name}）`,
      "",
      `> 导出自 Fate Grand Atlas · 更新日期：${DATA.watchGuide.meta.updated}`,
      "",
    ];
    route.steps.forEach((s) => {
      const w = WORK_MAP.get(s.workSlug);
      const checked = watchedSlugs.has(s.workSlug) ? "x" : " ";
      lines.push(`- [${checked}] **${s.order}. [[${w.title}]]**（${s.episodes}） — ${s.stage}`);
    });
    return lines.join("\n");
  }

  function renderGuideView() {
    const wg = DATA.watchGuide;
    const route = wg.routes.find((r) => r.id === activeWatchRouteId) || wg.routes[0];
    const totalSteps = route.steps.length;
    const doneSteps = route.steps.filter((s) => watchedSlugs.has(s.workSlug)).length;
    const pct = Math.round((doneSteps / Math.max(totalSteps, 1)) * 100);

    const orbitChars = [
      { id: "artoria-pendragon", cls: "center-node", style: "" },
      { id: "emiya-shirou", cls: "", style: "left:16px;top:24px;" },
      { id: "tohsaka-rin", cls: "", style: "right:18px;top:20px;" },
      { id: "matou-sakura", cls: "", style: "left:8px;bottom:22px;" },
      { id: "gilgamesh", cls: "", style: "right:14px;bottom:24px;" },
      { id: "emiya-archer", cls: "", style: "left:128px;top:0px;" },
      { id: "ryougi-shiki", cls: "", style: "left:128px;bottom:0px;" },
    ];

    mainEl.innerHTML = `
      <section class="editorial-hero">
        <div class="hero-inner">
          <div>
            <div class="eyebrow">个人追番整理笔记 · 持续补充中</div>
            <h1 class="hero-title">Fate 剧情梳理<br/>边看边理的时间线与人物笔记</h1>
            <p class="hero-desc">
              追 Fate 时很容易被平行世界、三线分岔和跨作人物马甲绕晕，于是自己顺手整理了这份图文笔记。把 <strong>${DATA.meta.counts.posters || 25} 张官方海报</strong>、<strong>阵营配对</strong>、<strong>因果故事板</strong>和 <strong>50 位人物关系图</strong>串在一起，方便边看番边随手查；整理难免有疏漏，欢迎同好一起交流指正。
            </p>
            <div class="hero-actions">
              <a class="primary-btn" href="#graph">看人物关系图谱 →</a>
              <a class="ghost-btn" href="#chronicle">看圣杯时间线</a>
              <a class="ghost-btn" href="#lore/cultivation">修炼与实力规格</a>
              <a class="ghost-btn" href="#work/fate-zero">看 Fate/Zero 梳理</a>
            </div>
          </div>
          <div class="hero-visual">
            <div class="hero-portrait-orbit">
              <div class="orbit-ring"></div>
              ${orbitChars
                .map((oc) => {
                  const c = CHAR_MAP.get(oc.id);
                  return `<button type="button" class="orbit-avatar ${oc.cls}" style="${oc.style}" data-char-id="${c.id}" title="点击查看 ${esc(c.name)} 档案"><img src="${esc(c.portrait)}" alt="${esc(c.name)}" /></button>`;
                })
                .join("")}
            </div>
            <div class="hero-stats-strip">
              <span><strong>${DATA.meta.counts.posters || 25}</strong>官方海报</span>
              <span><strong>${DATA.meta.counts.works}</strong>视觉故事板</span>
              <span><strong>${DATA.meta.counts.characters}</strong>去重人物</span>
              <span><strong>${DATA.meta.counts.relations}</strong>命运连线</span>
            </div>
          </div>
        </div>
      </section>

      <div class="page-wrap">
        <div class="section-head">
          <div>
            <h2>追番顺序参考（附官方海报封面 · 2026 整理）</h2>
            <p>按不同看番习惯整理了 3 套常见顺序；可以本地打勾记录追到哪一部，点海报看大图，点右侧直接看该作的剧情梳理与人物配对。</p>
          </div>
          <button type="button" class="ghost-btn small" id="exportWatchMdBtn" data-export-label="Copy Watch Progress as Obsidian Markdown" aria-label="Copy Watch Progress as Obsidian Markdown">
            复制追番进度 (Obsidian Markdown)
          </button>
        </div>

        <div class="route-tabs">
          ${wg.routes
            .map(
              (r) => `
            <button type="button" class="route-tab ${r.id === route.id ? "active" : ""}" data-route-id="${r.id}">
              <div class="route-tab-top">
                <span class="route-tab-name">${esc(r.name)}</span>
                <span class="badge">${esc(r.badge)}</span>
              </div>
              <div class="route-tab-desc">${esc(r.tagline)}</div>
            </button>`
            )
            .join("")}
        </div>

        <div class="progress-toolbar">
          <div class="progress-meter-wrap">
            <div class="progress-label">
              <span>当前路线适用：${esc(route.audience)}</span>
              <strong>${doneSteps} / ${totalSteps} 已看（${pct}%）</strong>
            </div>
            <div class="progress-bar-track">
              <div class="progress-bar-fill" style="width:${pct}%"></div>
            </div>
          </div>
        </div>

        <div class="watch-list">
          ${route.steps
            .map((s) => {
              const w = WORK_MAP.get(s.workSlug);
              const isDone = watchedSlugs.has(s.workSlug);
              const poster = w.posters && w.posters.length ? w.posters[0] : null;
              return `
              <div class="watch-row ${poster ? "has-poster" : ""} ${isDone ? "watched" : ""}">
                <input type="checkbox" class="watch-check" data-watch-slug="${esc(s.workSlug)}" ${isDone ? "checked" : ""} aria-label="标记已观看 ${esc(w.title)}" />
                ${
                  poster
                    ? `<img class="watch-poster-thumb" src="${esc(poster.src)}" alt="${esc(poster.label)}" data-lightbox-src="${esc(poster.src)}" data-lightbox-cap="${esc(w.title)} · ${esc(poster.label)}" loading="lazy" />`
                    : ""
                }
                <div class="watch-num">${String(s.order).padStart(2, "0")}</div>
                <div>
                  <div class="watch-stage">${esc(s.stage)}</div>
                  <div class="watch-title-row">
                    <a class="watch-title" href="#work/${esc(s.workSlug)}">${esc(w.title)}</a>
                    <span class="watch-ep">${esc(s.episodes)}</span>
                  </div>
                  <p class="watch-why">${esc(s.whyNow)}</p>
                  <div class="watch-tip">观影建议：${esc(s.watchTip)}</div>
                </div>
                <a class="ghost-btn small" href="#work/${esc(s.workSlug)}">图解与分析 →</a>
              </div>`;
            })
            .join("")}
        </div>

        <div class="section-head" style="margin-top:48px;">
          <div>
            <h2>入坑必读：5 大高频避坑法则</h2>
            <p>先扫清最容易劝退或搞混时间线的认知陷阱，再开番体验直接翻倍。</p>
          </div>
          <a class="ghost-btn small" href="#work/canon-factcheck-errata">查看全部 15 条官方勘误 →</a>
        </div>

        <div class="pitfall-list">
          ${wg.pitfalls
            .map(
              (p) => `
            <article class="pitfall-item">
              <h4>${esc(p.title)}</h4>
              <p>${p.reality.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")}</p>
            </article>`
            )
            .join("")}
        </div>
      </div>
    `;

    mainEl.querySelectorAll(".route-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeWatchRouteId = btn.getAttribute("data-route-id");
        try {
          localStorage.setItem(STORAGE_ROUTE, activeWatchRouteId);
        } catch {}
        renderGuideView();
      });
    });

    mainEl.querySelectorAll(".watch-check").forEach((cb) => {
      cb.addEventListener("change", () => {
        const slug = cb.getAttribute("data-watch-slug");
        if (cb.checked) watchedSlugs.add(slug);
        else watchedSlugs.delete(slug);
        saveWatched();
        renderGuideView();
      });
    });

    const expBtn = mainEl.querySelector("#exportWatchMdBtn");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        copyTextSafe(buildWatchProgressMarkdown(route), "已复制 Obsidian 格式追番进度清单！");
      });
    }
  }

  /* ==================== View 2: Holy Grail War Chronicle ==================== */
  function renderChronicleView() {
    const ch = DATA.chronicle;
    mainEl.innerHTML = `
      <div class="page-wrap">
        <div class="section-head">
          <div>
            <div class="eyebrow">CHRONICLE OF THE HOLY GRAIL WAR</div>
            <h2>${esc(ch.meta.title)}</h2>
            <p>${esc(ch.meta.subtitle)}</p>
          </div>
          <a class="primary-btn" href="#work/holy-grail-chronicle">进入圣杯起源专题图解 →</a>
        </div>

        <div id="xyTimelineMount"></div>

        ${renderSpecialDiagram("grail-chronicle-map", "holy-grail-chronicle")}

        <div class="timeline-spine">
          ${ch.timeline
            .map(
              (item) => `
            <article class="timeline-item ${item.branch === "divergence" ? "divergence" : ""}">
              <div class="timeline-dot"></div>
              <div class="timeline-card">
                <div class="timeline-meta">
                  <span class="timeline-era">${esc(item.era)}</span>
                  <span class="badge ${item.branch === "divergence" ? "crimson" : ""}">${esc(item.tag)}</span>
                </div>
                <h3>${esc(item.title)}</h3>
                <p class="timeline-summary">${esc(item.summary)}</p>
                <ul class="timeline-facts">
                  ${item.keyFacts.map((f) => `<li>${esc(f)}</li>`).join("")}
                </ul>
                <div class="timeline-footer">
                  <div class="cast-chips">
                    ${item.characters.map((cid) => charChipHtml(cid)).join("")}
                  </div>
                  <a class="ghost-btn small" href="#work/${esc(item.workSlug)}/${esc(item.sectionAnchor)}">直达深度剖析 →</a>
                </div>
              </div>
            </article>`
            )
            .join("")}
        </div>

        <div class="section-head">
          <div>
            <h2>平行世界树：Fate &amp; 型月 7 大世界线分支总图</h2>
            <p>明确每一部动画所在的独立平行分支，再也不会把 FGO、Apocrypha、EXTRA、魔伊和月姬混为一谈。</p>
          </div>
        </div>

        <div class="branch-grid">
          ${ch.branches
            .map(
              (b) => `
            <article class="branch-card">
              <h4>${esc(b.title)}</h4>
              <div class="branch-origin">分叉起点：${esc(b.origin)}</div>
              <p class="branch-trait">${esc(b.trait)}</p>
              <div class="branch-links">
                ${b.works
                  .map((ws) => {
                    const w = WORK_MAP.get(ws);
                    return w ? `<a class="mini-pill" href="#work/${esc(ws)}">${esc(w.title)}</a>` : "";
                  })
                  .join("")}
              </div>
            </article>`
            )
            .join("")}
        </div>
      </div>
    `;

    const xyMount = document.getElementById("xyTimelineMount");
    if (xyMount && window.FateTimelineXY) {
      window.FateTimelineXY.mount(xyMount, {
        charChipHtml: (cid) => charChipHtml(cid),
        workTitle: (slug) => {
          const w = WORK_MAP.get(slug);
          return w ? w.title : slug;
        },
      });
    }
  }

  /* ==================== View 3: Visual-First Work Storyboard & Collapsible Deep Reader ==================== */
  function renderWorkView(slug, sectionId) {
    const work = WORK_MAP.get(slug) || DATA.works[0];
    const vis = work.visual || {};
    const posters = work.posters || [];
    const heroBg = posters.length ? posters[0].src : "";
    const tiers = [
      { id: 1, title: "Tier 1 · 圣杯前史与冬木核心" },
      { id: 2, title: "Tier 2 · Fate 主流外传动画" },
      { id: 3, title: "Tier 3 · 广义型月与权威考据" },
    ];

    const matchups = vis.matchups || [];
    const beats = vis.storyboard || [];
    const blocks = work.sectionBlocks || [];

    mainEl.innerHTML = `
      <div class="works-layout">
        <aside class="works-sidebar" aria-label="全部 ${DATA.works.length} 部作品列表">
          ${tiers
            .map((t) => {
              const list = DATA.works.filter((w) => w.tier === t.id);
              return `
              <div class="tier-group">
                <div class="tier-label">${t.title}</div>
                ${list
                  .map(
                    (w) => `
                  <button type="button" class="work-nav-btn ${w.slug === work.slug ? "active" : ""}" data-work-nav="${esc(w.slug)}">
                    ${esc(w.title)}
                    <span class="work-nav-era">${esc(w.timelineEra)}</span>
                  </button>`
                  )
                  .join("")}
              </div>`;
            })
            .join("")}
        </aside>

        <article class="work-reader">
          <header class="work-header">
            <div class="work-header-top">
              <span class="badge">${esc(work.tierLabel)}</span>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <a class="ghost-btn small" href="#graph?scope=${work.slug === "fate-zero" ? "fate-zero" : work.tier === 3 ? "typemoon" : work.tier === 2 ? "spinoffs" : "fsn-all"}">在命运图谱中看本作人物网 →</a>
              </div>
            </div>
            <h1>${esc(work.title)}</h1>
            <p class="work-subtitle">${esc(work.subtitle)}</p>

            <!-- Cinematic Official Poster Gallery + 1-Line Hook -->
            ${
              posters.length
                ? `
              <div class="work-visual-hero">
                <div class="work-visual-bg" style="background-image:url('${esc(heroBg)}')"></div>
                <div class="work-visual-content">
                  <div class="poster-strip">
                    ${posters
                      .map(
                        (p) => `
                      <button type="button" class="poster-card" data-lightbox-src="${esc(p.src)}" data-lightbox-cap="${esc(work.title)} · ${esc(p.label)}" title="点击查看大图">
                        <img src="${esc(p.src)}" alt="${esc(p.label)}" loading="lazy" />
                        <div class="poster-card-label">${esc(p.label)}</div>
                      </button>`
                      )
                      .join("")}
                  </div>
                  ${vis.oneLiner ? `<div class="visual-oneliner">✦ 一句话看懂本作：${esc(vis.oneLiner)}</div>` : ""}
                </div>
              </div>`
                : ""
            }

            <div class="work-meta-grid">
              <div><span>发行 / 制作年份</span><strong>${esc(work.year)}</strong></div>
              <div><span>制作方 / 原作</span><strong>${esc(work.studio)}</strong></div>
              <div><span>载体形态</span><strong>${esc(work.format)}</strong></div>
              <div><span>世界内时间 / 分支</span><strong>${esc(work.timelineEra)} · ${esc(work.branch)}</strong></div>
            </div>
          </header>

          <!-- Special Interactive Architecture Diagram (Grail 200y / FSN 3-Route / Cosmology) -->
          ${vis.diagramType ? renderSpecialDiagram(vis.diagramType, work.slug) : ""}

          <!-- Visual Block 1: Portrait Matchups / Faction Pairs -->
          ${
            matchups.length
              ? `
            <section class="visual-block">
              <div class="visual-block-head">
                <h2>一、阵营配对与核心冲突图鉴（3 秒看懂谁和谁一队）</h2>
                <span class="visual-block-sub">点击任意圆形头像立即滑出该人物完整档案</span>
              </div>
              <div class="matchup-grid">
                ${matchups
                  .map(
                    (m) => `
                  <div class="matchup-card">
                    <div class="matchup-top">
                      <span class="matchup-tag">${esc(m.tag)}</span>
                      <span class="matchup-outcome">${esc(m.outcome)}</span>
                    </div>
                    <div class="matchup-versus">
                      <div class="matchup-side">${(m.left || []).map(avatarBtnHtml).join("")}</div>
                      <span class="matchup-connector">${esc(m.link || "⇄")}</span>
                      <div class="matchup-side">${(m.right || []).map(avatarBtnHtml).join("")}</div>
                    </div>
                    <p class="matchup-note">${esc(m.note)}</p>
                  </div>`
                  )
                  .join("")}
              </div>
            </section>`
              : ""
          }

          <!-- Visual Block 2: Connected Visual Causal Storyboard -->
          ${
            beats.length
              ? `
            <section class="visual-block">
              <div class="visual-block-head">
                <h2>二、可视化因果分幕故事板（起因 ➔ 转折 ➔ 反转 ➔ 结局）</h2>
                <span class="visual-block-sub">按编号从左到右一图理清全部因果链，不晕纯文字</span>
              </div>
              <div class="storyboard-flow">
                ${beats
                  .map(
                    (b) => `
                  <article class="beat-card tone-${esc(b.tone || "normal")}">
                    <div class="beat-step-row">
                      <span class="beat-step">${esc(b.step)}</span>
                    </div>
                    <div class="beat-avatars">${(b.actors || []).map(beatAvatarHtml).join("")}</div>
                    <h3 class="beat-title">${esc(b.title)}</h3>
                    <p class="beat-punchline">${esc(b.punchline)}</p>
                    ${b.leadsTo ? `<div class="beat-arrow-foot">${esc(b.leadsTo)}</div>` : ""}
                  </article>`
                  )
                  .join("")}
              </div>
            </section>`
              : ""
          }

          <!-- Cast Quick Strip -->
          <div class="cast-strip">
            <div class="cast-strip-label">
              <span><strong>本作登场全部核心人物（${work.mentionedCharacters.length} 位去重实体）</strong></span>
              <span>点击任意芯片看马甲归并表与命运网</span>
            </div>
            <div class="cast-chips">
              ${work.mentionedCharacters.map((cid) => charChipHtml(cid)).join("")}
            </div>
          </div>

          <!-- Collapsible Deep-Dive Text Chapters (Zero Wall-of-Text Fatigue, Auto-Open on Deep Link!) -->
          <div class="deep-dive-bar">
            <div>
              <h2>三、深度文字拆解与官方考据（按需展开精读）</h2>
              <span class="visual-block-sub">默认折叠告别文字压迫感；点击任意章节或从人物档案跳转会自动展开对应深度分析</span>
            </div>
            <button type="button" class="ghost-btn small" id="toggleAllChaptersBtn">展开全部章节</button>
          </div>

          <div class="work-toc-bar">
            ${blocks
              .map(
                (b) => `<button type="button" class="toc-pill" data-open-sec="${esc(b.id)}">${esc(b.title)}</button>`
              )
              .join("")}
          </div>

          <div id="workAccordions">
            ${blocks
              .map(
                (b) => `
              <details class="chapter-accordion" id="sec-${esc(b.id)}" data-section-id="${esc(b.id)}" ${sectionId === b.id ? "open" : ""}>
                <summary class="chapter-summary">${esc(b.title)}</summary>
                <div class="chapter-body prose">
                  ${b.html}
                </div>
              </details>`
              )
              .join("")}
          </div>

          <div class="sources-box">
            <strong>权威交叉核验资料源：</strong> ${work.sources.map(esc).join(" ｜ ")}
          </div>
        </article>
      </div>
    `;

    mainEl.querySelectorAll("[data-work-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(`#work/${btn.getAttribute("data-work-nav")}`));
    });

    mainEl.querySelectorAll("[data-open-sec]").forEach((btn) => {
      btn.addEventListener("click", () => openAndScrollSection(btn.getAttribute("data-open-sec")));
    });

    const toggleAllBtn = mainEl.querySelector("#toggleAllChaptersBtn");
    if (toggleAllBtn) {
      let allOpen = false;
      toggleAllBtn.addEventListener("click", () => {
        allOpen = !allOpen;
        mainEl.querySelectorAll(".chapter-accordion").forEach((det) => {
          det.open = allOpen;
        });
        toggleAllBtn.textContent = allOpen ? "全部收起" : "展开全部章节";
      });
    }

    if (sectionId) {
      requestAnimationFrame(() => openAndScrollSection(sectionId));
    } else {
      resetScrollTop();
    }
  }

  function openAndScrollSection(secId) {
    const el = document.getElementById(`sec-${secId}`);
    if (!el) return;
    if (el.tagName === "DETAILS") {
      el.open = true;
    }
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    el.classList.remove("section-highlight-pulse");
    void el.offsetWidth;
    el.classList.add("section-highlight-pulse");
  }

  /* ==================== View 4: Interactive Fate Graph ==================== */
  function renderGraphView(scope, focusCharId) {
    activeGraphInstance = new window.FateGraph(mainEl, DATA, {
      onSelectCharacter: (cid) => openCharDrawer(cid),
      onJumpPlot: (workSlug, secId) => {
        closeCharDrawer();
        navigateTo(`#work/${workSlug}/${secId}`);
      },
    });
    activeGraphInstance.mount(scope, focusCharId);
  }

  /* ==================== View 5: Characters Directory ==================== */
  function renderCharactersView() {
    const groups = [
      { id: "all", label: `全部核心人物 (${DATA.characters.length})` },
      { id: "fuyuki_masters", label: "冬木本传 · 御主与人类 (14)" },
      { id: "fuyuki_servants", label: "冬木本传 · 核心从者 (14)" },
      { id: "spinoffs", label: "Fate 外传主力 (14)" },
      { id: "typemoon_core", label: "广义型月基石 (8)" },
    ];

    const q = activeCharFilterText.trim().toLowerCase();
    const filtered = DATA.characters.filter((c) => {
      if (activeCharGroup !== "all" && c.group !== activeCharGroup) return false;
      if (!q) return true;
      const hay = [c.name, c.originalName, c.roleClass, c.faction, ...(c.aliases || []), c.trueIdentity]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    mainEl.innerHTML = `
      <div class="page-wrap">
        <div class="section-head">
          <div>
            <div class="eyebrow">DEDUPLICATED CHARACTER ARCHIVE</div>
            <h2>人物身份图鉴与同源实体去重库</h2>
            <p>全部 50 位跨作核心人物均已完成官方立绘核验与同源马甲归并（点击任意人物展开真实身份、马甲对照表、命运关系网与剧情分析直达入口）。</p>
          </div>
          <a class="primary-btn" href="#graph">切换动态命运图谱 →</a>
        </div>

        <div class="filter-bar">
          ${groups
            .map(
              (g) => `<button type="button" class="filter-pill ${activeCharGroup === g.id ? "active" : ""}" data-grp-filter="${g.id}">${g.label}</button>`
            )
            .join("")}
          <input type="text" class="inline-search" id="charGallerySearch" value="${esc(activeCharFilterText)}" placeholder="筛选真名 / 外号（如：红A / 呆毛王 / 宝石翁）…" />
        </div>

        <div class="char-grid">
          ${
            filtered.length
              ? filtered
                  .map(
                    (c) => `
              <button type="button" class="char-card" data-char-id="${esc(c.id)}">
                <div class="char-card-top">
                  <img class="char-card-avatar" src="${esc(c.portrait)}" alt="${esc(c.name)}" loading="lazy" />
                  <div>
                    <div class="char-card-name">${esc(c.name)}</div>
                    <div class="char-card-role">${esc(c.roleClass)}</div>
                  </div>
                </div>
                <div class="char-card-arc">${esc(c.fateArc)}</div>
                <div class="char-card-foot">
                  <span>形态归并 ${c.variants.length} 项</span>
                  <span>命运连线 ${c.relationCount} 条</span>
                  <span>关联分析 ${c.featuredAnalyses.length + c.autoAppearances.length} 处</span>
                </div>
              </button>`
                  )
                  .join("")
              : '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--text-muted);">未匹配到对应人物，试试搜索其他真名或外号。</div>'
          }
        </div>
      </div>
    `;

    mainEl.querySelectorAll("[data-grp-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeCharGroup = btn.getAttribute("data-grp-filter");
        renderCharactersView();
      });
    });

    const input = mainEl.querySelector("#charGallerySearch");
    input.addEventListener("input", () => {
      activeCharFilterText = input.value;
      const pos = input.selectionStart;
      renderCharactersView();
      const refreshed = document.getElementById("charGallerySearch");
      if (refreshed) {
        refreshed.focus();
        refreshed.setSelectionRange(pos, pos);
      }
    });
  }

  /* ==================== View 6: TYPE-MOON Cosmology, Cultivation & Power Specs ==================== */
  function renderLoreView(focusSection) {
    const sys = DATA.systems || {};
    const cultSteps = sys.cultivationPath || [];
    const ctRanks = sys.clockTowerRanks || [];
    const sm = sys.servantMetrics || {};
    const powerTiers = sys.powerTiers || [];
    const upsetCases = sys.upsetCases || [];

    mainEl.innerHTML = `
      <div class="page-wrap">
        <div class="section-head">
          <div>
            <div class="eyebrow">TYPE-MOON METAPHYSICS · CULTIVATION &amp; POWER SPECS</div>
            <h2>宇宙法则、修炼体系与实力规格</h2>
            <p>一页理顺型月四层世界观、魔术师修炼与时钟塔七阶位、从者面板与死徒位阶，以及客观克制的「实力规格与相性反转」参考。</p>
          </div>
          <a class="primary-btn" href="#work/power-and-cultivation">进入修炼与实力专题长文 →</a>
        </div>

        <nav class="lore-jump-bar" aria-label="本页快速跳转">
          <button type="button" class="toc-pill" data-lore-jump="lore-cosmology">四层宇宙架构</button>
          <button type="button" class="toc-pill" data-lore-jump="lore-cultivation">魔术修炼 &amp; 时钟塔七阶位</button>
          <button type="button" class="toc-pill" data-lore-jump="lore-metrics">从者面板 &amp; 死徒位阶</button>
          <button type="button" class="toc-pill" data-lore-jump="lore-power">客观实力规格 (Spec S–E)</button>
          <button type="button" class="toc-pill" data-lore-jump="lore-upsets">四大相性反转案例</button>
          <button type="button" class="toc-pill" data-lore-jump="lore-glossary">宇宙词典与考据</button>
        </nav>

        <div id="lore-cosmology" class="lore-anchor-block">
          ${renderSpecialDiagram("cosmology-layers", "typemoon-cosmology")}
        </div>

        ${
          cultSteps.length
            ? `
        <section id="lore-cultivation" class="systems-section lore-anchor-block" aria-label="现代魔术修炼路径与时钟塔七阶位">
          <div class="section-head" style="margin-bottom:16px;">
            <div>
              <div class="eyebrow">MAGIC CULTIVATION &amp; CLOCK TOWER RANKS</div>
              <h2>一、魔术师是怎么“修炼”变强的？× 时钟塔七阶位</h2>
              <p>型月现代魔术不是单一“打怪升级”，而是先天回路 + 世代魔术刻印 + 流派专精的残酷积累；少数极才才得以逼近固有结界与真魔法。</p>
            </div>
          </div>

          <div class="cultivation-grid">
            ${cultSteps
              .map(
                (st) => `
              <article class="cultivation-card">
                <div class="cultivation-step-badge">${esc(st.step)}</div>
                <h3>${esc(st.title)}</h3>
                <p>${esc(st.summary)}</p>
                <div class="cast-chips">
                  ${(st.examples || []).map((cid) => charChipHtml(cid)).join("")}
                </div>
              </article>`
              )
              .join("")}
          </div>

          <div class="rank-ladder-box">
            <div class="rank-ladder-head">
              <h3>时钟塔魔术协会七大阶位（荣誉与实力梯度）</h3>
              <span class="visual-block-sub">注意区分：时钟塔「冠位 Grand」是人类魔术师最高荣誉位，并非 FGO 冠位从者</span>
            </div>
            <div class="rank-ladder-list">
              ${ctRanks
                .map((r) => {
                  const pct = Math.max(18, Math.round((Number(r.level || 1) / 7) * 100));
                  return `
                <div class="rank-row">
                  <div class="rank-row-meta">
                    <div class="rank-title-line">
                      <strong>${esc(r.rank)}</strong>
                      <span class="badge">${esc(r.badge)}</span>
                    </div>
                    <div class="rank-bar-track" aria-hidden="true">
                      <div class="rank-bar-fill" style="width:${pct}%"></div>
                    </div>
                  </div>
                  <div class="rank-row-body">
                    <p>${esc(r.desc)}</p>
                    <div class="cast-chips">
                      ${(r.chars || []).map((cid) => charChipHtml(cid)).join("")}
                    </div>
                  </div>
                </div>`;
                })
                .join("")}
            </div>
          </div>
        </section>`
            : ""
        }

        ${
          sm.stats
            ? `
        <section id="lore-metrics" class="systems-section lore-anchor-block" aria-label="从者面板去伪、宝具类型与死徒位阶">
          <div class="section-head" style="margin-bottom:16px;">
            <div>
              <div class="eyebrow">SERVANT PARAMETERS &amp; DEAD APOSTLE LADDER</div>
              <h2>二、从者面板与宝具规格 × 月姬侧死徒位阶</h2>
              <p>看懂设定集里的 E~A++、破除「EX = 最强」高频误区，并把 Fate 英灵体系与月姬暗夜体系并排理清。</p>
            </div>
          </div>

          <div class="metrics-grid">
            <article class="metric-panel">
              <h3>从者六维面板（别再误解 EX！）</h3>
              <div class="metric-items">
                ${(sm.stats || [])
                  .map(
                    (item) => `
                  <div class="metric-item ${item.grade.includes("EX") ? "metric-warn" : ""}">
                    <span class="metric-key">${esc(item.grade)}</span>
                    <p>${esc(item.meaning)}</p>
                  </div>`
                  )
                  .join("")}
              </div>
            </article>

            <article class="metric-panel">
              <h3>宝具规格与冠位灵基（Grand）</h3>
              <div class="metric-items">
                ${(sm.noblePhantasms || [])
                  .map(
                    (np) => `
                  <div class="metric-item">
                    <span class="metric-key">${esc(np.type)}</span>
                    <p>${esc(np.note)}</p>
                  </div>`
                  )
                  .join("")}
              </div>
            </article>

            <article class="metric-panel">
              <h3>月姬侧 · 真祖与死徒位阶</h3>
              <div class="metric-items">
                ${(sm.deadApostleLadder || [])
                  .map(
                    (da) => `
                  <div class="metric-item">
                    <span class="metric-key">${esc(da.tier)}</span>
                    <p>${esc(da.note)}</p>
                  </div>`
                  )
                  .join("")}
              </div>
              <div style="margin-top:auto;padding-top:8px;">
                <a class="mini-pill" href="#work/tsukihime">查看《月姬》暗夜世界线梳理 →</a>
              </div>
            </article>
          </div>
        </section>`
            : ""
        }

        ${
          powerTiers.length
            ? `
        <section id="lore-power" class="systems-section lore-anchor-block" aria-label="实力规格客观参考 Spec S 到 E">
          <div class="section-head" style="margin-bottom:14px;">
            <div>
              <div class="eyebrow">OBJECTIVE SPECIFICATION TIERS · NON-RANKING REFERENCE</div>
              <h2>三、实力规格客观参考（Spec S–E · 同档不分先后）</h2>
              <p>仅按官方世界观背景的“存在尺度与常规上限”大致分层，帮你快速定位不同作品角色所处的设定量级。</p>
            </div>
          </div>

          <div class="objective-callout" role="note">
            <span class="objective-callout-tag">客观说明</span>
            <p>${esc(sys.meta && sys.meta.disclaimer ? sys.meta.disclaimer : "")}</p>
          </div>

          <div class="spec-tiers-stack">
            ${powerTiers
              .map(
                (t) => `
              <article class="spec-tier-row" style="--tier-accent:${esc(t.accent || "#c9a25b")};">
                <div class="spec-tier-head">
                  <span class="spec-code">${esc(t.code)}</span>
                  <div>
                    <h3>${esc(t.name)}</h3>
                    <p>${esc(t.desc)}</p>
                  </div>
                </div>
                <div class="cast-chips">
                  ${(t.chars || []).map((cid) => charChipHtml(cid)).join("")}
                </div>
              </article>`
              )
              .join("")}
          </div>
        </section>`
            : ""
        }

        ${
          upsetCases.length
            ? `
        <section id="lore-upsets" class="systems-section lore-anchor-block" aria-label="四大以下克上相性反转案例">
          <div class="section-head" style="margin-bottom:16px;">
            <div>
              <div class="eyebrow">COMPATIBILITY OVER RAW NUMBERS</div>
              <h2>四、为什么不能只看纸面数值？四大经典相性反转</h2>
              <p>型月战斗最好看的地方就在“弱势方靠概念天敌、情报差与战术布局掀翻上位规格”——点击头像查档案，点按钮直达对应剧情分析。</p>
            </div>
          </div>

          <div class="upset-grid">
            ${upsetCases
              .map((uc) => {
                const [ws, sec] = (uc.anchor || "").split("#");
                return `
              <article class="matchup-card upset-card">
                <div class="matchup-top">
                  <span class="matchup-tag">${esc(uc.title)}</span>
                  <span class="badge crimson">${esc(uc.badge)}</span>
                </div>
                <div class="matchup-versus">
                  <div class="matchup-side">${(uc.left || []).map(avatarBtnHtml).join("")}</div>
                  <span class="matchup-connector">⚔</span>
                  <div class="matchup-side">${(uc.right || []).map(avatarBtnHtml).join("")}</div>
                </div>
                <p class="matchup-note">${esc(uc.reason)}</p>
                ${
                  ws
                    ? `<div class="upset-foot"><a class="mini-pill" href="#work/${esc(ws)}/${esc(sec || "analysis")}">直达剧情依据 →</a></div>`
                    : ""
                }
              </article>`;
              })
              .join("")}
          </div>
        </section>`
            : ""
        }

        <section id="lore-glossary" class="systems-section lore-anchor-block">
          <div class="section-head" style="margin-bottom:16px;">
            <div>
              <div class="eyebrow">CORE GLOSSARY &amp; DEEP DOSSIERS</div>
              <h2>五、型月底层术语速查与延伸长文</h2>
              <p>看番遇到根源、抑止力、剪定事象或跨作人物马甲疑问时，直接在这里速查。</p>
            </div>
          </div>

          <div class="cosmology-grid">
            ${DATA.chronicle.cosmology
              .map(
                (item) => `
              <article class="cosmology-card">
                <div>
                  <h3>${esc(item.term)}</h3>
                  <div class="cosmology-alias">${esc(item.alias)}</div>
                </div>
                <p>${esc(item.summary)}</p>
                <div class="cast-chips" style="margin-top:6px;">
                  ${item.relatedChars.map((cid) => charChipHtml(cid)).join("")}
                </div>
                <div class="branch-links">
                  ${item.relatedWorks
                    .map((ws) => {
                      const w = WORK_MAP.get(ws);
                      return w ? `<a class="mini-pill" href="#work/${esc(ws)}">${esc(w.title)} →</a>` : "";
                    })
                    .join("")}
                </div>
              </article>`
              )
              .join("")}
          </div>

          <div class="lore-cta-row">
            <div class="lore-cta-box">
              <h3 style="margin:0;font-family:var(--font-serif);">魔术修炼体系与实力规格专题</h3>
              <p style="margin:0;font-size:0.89rem;color:var(--text-secondary);">完整梳理四条力量赛道、时钟塔七阶位、供魔与知名度补正，以及 3 条高频战力误区澄清。</p>
              <div style="margin-top:auto;padding-top:8px;">
                <a class="primary-btn" href="#work/power-and-cultivation">阅读修炼与实力专题 →</a>
              </div>
            </div>
            <div class="lore-cta-box">
              <h3 style="margin:0;font-family:var(--font-serif);">型月宇宙底层法则完整法典</h3>
              <p style="margin:0;font-size:0.89rem;color:var(--text-secondary);">系统详解五大魔法全览、魔术回路与起源、固有结界原理、两双直死之魔眼精确对照与宇宙互斥律。</p>
              <div style="margin-top:auto;padding-top:8px;">
                <a class="primary-btn" href="#work/typemoon-cosmology">阅读完整宇宙法典 →</a>
              </div>
            </div>
            <div class="lore-cta-box">
              <h3 style="margin:0;font-family:var(--font-serif);">官方权威核验 &amp; 15 条二创误区勘误</h3>
              <p style="margin:0;font-size:0.89rem;color:var(--text-secondary);">逐条拆穿“三线先后论”“樱黑化污名”“罗曼转世论”“2003月姬动画”等 15 个高频谣言，并附跨作人物去重总表。</p>
              <div style="margin-top:auto;padding-top:8px;">
                <a class="primary-btn" href="#work/canon-factcheck-errata">阅读权威勘误报告 →</a>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;

    mainEl.querySelectorAll("[data-lore-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.getAttribute("data-lore-jump"));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    if (focusSection) {
      const aliasMap = {
        cosmology: "lore-cosmology",
        cultivation: "lore-cultivation",
        ranks: "lore-cultivation",
        metrics: "lore-metrics",
        power: "lore-power",
        upsets: "lore-upsets",
        glossary: "lore-glossary",
      };
      const targetId = aliasMap[focusSection] || `lore-${focusSection}`;
      requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  /* ==================== Right Slide-Over Character Drawer ==================== */
  function openCharDrawer(charId) {
    const c = CHAR_MAP.get(charId);
    if (!c) return;
    currentDrawerCharId = charId;

    const rels = DATA.relations.filter((r) => r.source === charId || r.target === charId);

    drawerHeaderMeta.textContent = `${c.groupLabel} · ${c.faction}`;
    drawerBody.innerHTML = `
      <div class="drawer-hero">
        <img class="drawer-portrait" src="${esc(c.portrait)}" alt="${esc(c.name)}" />
        <div>
          <h3 class="drawer-name">${esc(c.name)}</h3>
          <div class="drawer-jp">${esc(c.originalName)}</div>
          <div class="drawer-role">${esc(c.roleClass)}</div>
          <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:5px;">
            ${(c.aliases || []).slice(0, 6).map((a) => `<span class="mini-pill">${esc(a)}</span>`).join("")}
          </div>
        </div>
      </div>

      <section class="drawer-section">
        <h4>真实身份与底层真相（全开放百科）</h4>
        <p class="drawer-text">${esc(c.trueIdentity)}</p>
      </section>

      <section class="drawer-section">
        <h4>人物命运弧光</h4>
        <p class="drawer-text">${esc(c.fateArc)}</p>
      </section>

      <section class="drawer-section">
        <h4>跨作品同源实体去重 / 马甲归并表（${c.variants.length}）</h4>
        ${c.variants
          .map(
            (v) => `
          <div class="variant-item">
            <div class="variant-form">${esc(v.form)}</div>
            <div class="variant-work">${esc(v.work)}</div>
            <p class="variant-note">${esc(v.note)}</p>
          </div>`
          )
          .join("")}
      </section>

      <section class="drawer-section">
        <h4>关联剧情分析与故事细节直达（自动展开对应章节）</h4>
        ${c.featuredAnalyses
          .map((fa) => {
            const w = WORK_MAP.get(fa.workSlug);
            return `
            <button type="button" class="analysis-link-btn" data-jump-work="${esc(fa.workSlug)}" data-jump-sec="${esc(fa.sectionId)}">
              <div>
                <strong>★ ${esc(fa.label)}</strong>
                <span class="analysis-link-sub">${esc(w ? w.title : fa.workSlug)} · 精选核心剖析</span>
              </div>
              <span>→</span>
            </button>`;
          })
          .join("")}
        ${c.autoAppearances
          .slice(0, 8)
          .map(
            (ap) => `
          <button type="button" class="analysis-link-btn" data-jump-work="${esc(ap.workSlug)}" data-jump-sec="${esc(ap.sectionId)}">
            <div>
              <span>${esc(ap.workTitle)} · ${esc(ap.sectionTitle)}</span>
              <span class="analysis-link-sub">自动双向索引提及</span>
            </div>
            <span>→</span>
          </button>`
          )
          .join("")}
      </section>

      <section class="drawer-section">
        <h4>命运纠缠关系网（${rels.length} 条）</h4>
        ${rels
          .map((r) => {
            const otherId = r.source === charId ? r.target : r.source;
            const meta = REL_META[r.type] || { label: r.type, color: "#c9a25b" };
            const [ws, sec] = (r.targetAnchor || "").split("#");
            return `
            <div class="rel-row">
              <div class="rel-row-top">
                <div>${charChipHtml(otherId)}</div>
                <span class="rel-badge" style="background:${meta.color}">${meta.label} · ${esc(r.label)}</span>
              </div>
              <p class="rel-summary">${esc(r.summary)}</p>
              ${
                ws
                  ? `<button type="button" class="mini-pill" data-jump-work="${esc(ws)}" data-jump-sec="${esc(sec || "analysis")}">直达剧情依据 →</button>`
                  : ""
              }
            </div>`;
          })
          .join("")}
      </section>

      <div style="font-size:0.75rem;color:var(--text-muted);display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid var(--border-subtle);">
        <span>实体主 ID：<code>${esc(c.id)}</code></span>
        ${c.bgmUrl ? `<a href="${esc(c.bgmUrl)}" target="_blank" rel="noopener">Bangumi 图像源条目 ↗</a>` : ""}
      </div>
    `;

    drawerBody.querySelectorAll("[data-jump-work]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ws = btn.getAttribute("data-jump-work");
        const sec = btn.getAttribute("data-jump-sec");
        closeCharDrawer();
        navigateTo(`#work/${ws}/${sec}`);
      });
    });

    drawerEl.classList.add("open");
    drawerBackdrop.classList.add("open");
    drawerEl.setAttribute("aria-hidden", "false");
    drawerBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeCharDrawer() {
    drawerEl.classList.remove("open");
    drawerBackdrop.classList.remove("open");
    drawerEl.setAttribute("aria-hidden", "true");
    drawerBackdrop.setAttribute("aria-hidden", "true");
  }

  document.getElementById("drawerCloseBtn").addEventListener("click", closeCharDrawer);
  drawerBackdrop.addEventListener("click", closeCharDrawer);
  document.getElementById("drawerGraphFocusBtn").addEventListener("click", () => {
    if (!currentDrawerCharId) return;
    const cid = currentDrawerCharId;
    const ch = CHAR_MAP.get(cid);
    closeCharDrawer();

    // If already on the graph view, focus live without destroying the canvas!
    if (activeGraphInstance) {
      activeGraphInstance.focusNode(cid, { animate: true, openDrawer: false });
      showToast(`已在图谱中居中聚焦：${ch ? ch.name.split("（")[0] : cid}`);
      return;
    }

    const scope =
      ch && (ch.group === "fuyuki_masters" || ch.group === "fuyuki_servants")
        ? "fuyuki"
        : ch && ch.group === "typemoon_core"
        ? "typemoon"
        : "all";
    navigateTo(`#graph?scope=${scope}&focus=${cid}`);
    showToast(`已在图谱中聚焦：${ch ? ch.name.split("（")[0] : cid}`);
  });

  /* ==================== Global Click Delegation ==================== */
  document.addEventListener("click", (e) => {
    const lbTrigger = e.target.closest("[data-lightbox-src]");
    if (lbTrigger) {
      e.preventDefault();
      openLightbox(
        lbTrigger.getAttribute("data-lightbox-src"),
        lbTrigger.getAttribute("data-lightbox-cap")
      );
      return;
    }
    const charBtn = e.target.closest("[data-char-id]");
    if (charBtn && !charBtn.classList.contains("graph-node")) {
      e.preventDefault();
      openCharDrawer(charBtn.getAttribute("data-char-id"));
      return;
    }
    const workLink = e.target.closest(".work-inline-link");
    if (workLink) {
      e.preventDefault();
      const ws = workLink.getAttribute("data-work-slug");
      const sec = workLink.getAttribute("data-section-id") || "overview";
      navigateTo(`#work/${ws}/${sec}`);
    }
  });

  /* ==================== Global Ctrl+K Command Palette Search ==================== */
  function syncClearSearchBtn() {
    if (!clearSearchBtn) return;
    clearSearchBtn.hidden = !searchInput.value.trim();
  }

  function openSearch() {
    searchModal.classList.add("open");
    searchModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    searchInput.value = "";
    syncClearSearchBtn();
    renderSearchResults("");
    setTimeout(() => searchInput.focus(), 40);
  }

  function closeSearch() {
    searchModal.classList.remove("open");
    searchModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function renderSearchResults(query) {
    const q = query.trim().toLowerCase();
    const charHits = DATA.characters
      .filter((c) => {
        if (!q) return ["artoria-pendragon", "emiya-shirou", "emiya-archer", "gilgamesh", "tohsaka-rin", "matou-sakura"].includes(c.id);
        return [c.name, c.originalName, c.roleClass, ...(c.aliases || []), c.trueIdentity]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 7);

    const workHits = DATA.works
      .filter((w) => {
        if (!q) return w.tier === 1;
        return [w.title, w.subtitle, w.tagline, w.timelineEra, w.branch].join(" ").toLowerCase().includes(q);
      })
      .slice(0, 6);

    const loreHits = DATA.chronicle.cosmology
      .filter((item) => !q || `${item.term} ${item.alias} ${item.summary}`.toLowerCase().includes(q))
      .slice(0, 4);

    const systemEntries = [];
    if (DATA.systems && q) {
      const sys = DATA.systems;
      (sys.cultivationPath || []).forEach((st) => {
        systemEntries.push({
          title: `${st.step} · ${st.title}`,
          sub: st.summary,
          hash: "#lore/cultivation",
          hay: `修炼 魔术 魔术回路 魔术刻印 起源 固有结界 ${st.step} ${st.title} ${st.summary}`,
        });
      });
      (sys.clockTowerRanks || []).forEach((r) => {
        systemEntries.push({
          title: `时钟塔阶位 · ${r.rank}`,
          sub: `${r.badge} — ${r.desc}`,
          hash: "#lore/cultivation",
          hay: `时钟塔 阶位 冠位 色位 典位 祭位 开位 长子 末子 ${r.rank} ${r.badge} ${r.desc}`,
        });
      });
      ((sys.servantMetrics && sys.servantMetrics.stats) || []).forEach((st) => {
        systemEntries.push({
          title: `从者面板 · ${st.grade}`,
          sub: st.meaning,
          hash: "#lore/metrics",
          hay: `从者 面板 六维 战力 实力规格 EX ${st.grade} ${st.meaning}`,
        });
      });
      (sys.powerTiers || []).forEach((t) => {
        systemEntries.push({
          title: `${t.code} · ${t.name}`,
          sub: t.desc,
          hash: "#lore/power",
          hay: `战力 实力 规格 分层 排行 ${t.code} ${t.name} ${t.desc}`,
        });
      });
      (sys.upsetCases || []).forEach((uc) => {
        systemEntries.push({
          title: `相性反转 · ${uc.title}`,
          sub: `${uc.badge} — ${uc.reason}`,
          hash: "#lore/upsets",
          hay: `战力 相性 克制 以下克上 反杀 ${uc.title} ${uc.badge} ${uc.reason}`,
        });
      });
    }
    const systemHits = q
      ? systemEntries.filter((e) => e.hay.toLowerCase().includes(q)).slice(0, 5)
      : [];

    let html = "";
    if (charHits.length) {
      html += `<div class="search-group-title">核心人物档案 (${charHits.length})</div>`;
      html += charHits
        .map(
          (c) => `
        <button type="button" class="search-item" data-search-char="${esc(c.id)}">
          <img src="${esc(c.portrait)}" alt="${esc(c.name)}" />
          <div>
            <div><strong>${esc(c.name)}</strong> · ${esc(c.roleClass)}</div>
            <div class="search-item-sub">${esc((c.aliases || []).slice(0, 4).join(" / "))}</div>
          </div>
        </button>`
        )
        .join("");
    }
    if (workHits.length) {
      html += `<div class="search-group-title">作品图解与分析 (${workHits.length})</div>`;
      html += workHits
        .map(
          (w) => `
        <button type="button" class="search-item" data-search-work="${esc(w.slug)}">
          <div style="width:34px;text-align:center;color:var(--accent);font-family:var(--font-serif);font-weight:700;">T${w.tier}</div>
          <div>
            <div><strong>${esc(w.title)}</strong></div>
            <div class="search-item-sub">${esc(w.subtitle)}</div>
          </div>
        </button>`
        )
        .join("");
    }
    if (systemHits.length && q) {
      html += `<div class="search-group-title">修炼体系与实力规格 (${systemHits.length})</div>`;
      html += systemHits
        .map(
          (s) => `
        <button type="button" class="search-item" data-search-hash="${esc(s.hash)}">
          <div style="width:34px;text-align:center;color:var(--accent-bright);font-weight:700;">⚔</div>
          <div>
            <div><strong>${esc(s.title)}</strong></div>
            <div class="search-item-sub">${esc(s.sub.slice(0, 72))}${s.sub.length > 72 ? "…" : ""}</div>
          </div>
        </button>`
        )
        .join("");
    }
    if (loreHits.length && q) {
      html += `<div class="search-group-title">型月世界观核心术语 (${loreHits.length})</div>`;
      html += loreHits
        .map(
          (l) => `
        <button type="button" class="search-item" data-search-lore="1">
          <div style="width:34px;text-align:center;color:var(--accent);">✦</div>
          <div>
            <div><strong>${esc(l.term)}</strong></div>
            <div class="search-item-sub">${esc(l.alias)}</div>
          </div>
        </button>`
        )
        .join("");
    }

    if (!html) {
      html = '<div style="padding:36px;text-align:center;color:var(--text-muted);">未找到相关条目，试试搜“时钟塔”“实力规格”“EX”“红A”“第三法”“空之境界”。</div>';
    }
    searchResults.innerHTML = html;

    searchResults.querySelectorAll("[data-search-char]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cid = btn.getAttribute("data-search-char");
        closeSearch();
        openCharDrawer(cid);
      });
    });
    searchResults.querySelectorAll("[data-search-work]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ws = btn.getAttribute("data-search-work");
        closeSearch();
        navigateTo(`#work/${ws}`);
      });
    });
    searchResults.querySelectorAll("[data-search-hash]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetHash = btn.getAttribute("data-search-hash");
        closeSearch();
        navigateTo(targetHash);
      });
    });
    searchResults.querySelectorAll("[data-search-lore]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeSearch();
        navigateTo("#lore/glossary");
      });
    });
  }

  document.getElementById("openSearchBtn").addEventListener("click", openSearch);
  document.getElementById("closeSearchBtn").addEventListener("click", closeSearch);
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
      searchInput.value = "";
      syncClearSearchBtn();
      renderSearchResults("");
      searchInput.focus();
    });
  }
  document.querySelectorAll("[data-quick-query]").forEach((btn) => {
    btn.addEventListener("click", () => {
      searchInput.value = btn.getAttribute("data-quick-query") || "";
      syncClearSearchBtn();
      renderSearchResults(searchInput.value);
      searchInput.focus();
    });
  });
  searchModal.addEventListener("click", (e) => {
    if (e.target === searchModal) closeSearch();
  });
  searchInput.addEventListener("input", () => {
    syncClearSearchBtn();
    renderSearchResults(searchInput.value);
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (searchModal.classList.contains("open")) closeSearch();
      else openSearch();
    } else if (e.key === "Escape") {
      closeLightbox();
      closeSearch();
      closeCharDrawer();
    }
  });

  handleRoute();
})();
