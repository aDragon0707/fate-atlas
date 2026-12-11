# Fate & TYPE-MOON 圣杯档案馆（Fate Grand Atlas）

> 全系列观影引导 · 冬木圣杯战争编年史 · 18 份深度剧情与世界观解析 · 50 位去重核心人物高清头像档案 · 可交互命运纠缠图谱与双向剧情直达链接。

本项目采用 **Markdown + JSON 单一数据源 → 纯静态零依赖交互网页** 双引擎架构，**物理隔离于私密仓库**，既可离线双击浏览、用 Obsidian 长期维护，也可在 3 分钟内零成本部署到公网分享给朋友。

---

## 快速开始（3 种使用方式）

### 1. 本地离线直接浏览（最简单）
直接双击打开：
```text
e:\fate-atlas\site\index.html
```
所有数据与 50 位官方高清头像均已本地打包（零外部 CDN、零 CORS 限制），无网状态下也能完整体验动态人物图谱、全文搜索、深浅主题切换、点击头像直达剧情分析与追番进度打卡。

### 2. 用 Obsidian 打开维护知识库
在 Obsidian 中选择 **“打开本地仓库” → 选择 `e:\fate-atlas`**，即可直接阅读：
- [[INDEX|全库总索引]]
- `content/works/*.md`（全部 18 份深度 Markdown 档案）
- `Fate-Relationship.canvas`（核心人物命运纠缠视觉画布）

### 3. 公开发布到网上分享给别人看（免费 · 3 分钟）
只需发布 `site/` 目录（或者整库配置静态托管根目录为 `site`）：

- **方案 A：GitHub Pages**
  1. 在 GitHub 新建一个公开仓库（如 `fate-atlas`），把 `e:\fate-atlas` 推送上去；
  2. 打开仓库 **Settings → Pages → Build and deployment**，或通过最简 GitHub Actions / 将 `site/` 内容推送到 `gh-pages` 分支，1 分钟后获得永久网址 `https://<你的用户名>.github.io/fate-atlas/`。
- **方案 B：Cloudflare Pages / Vercel（最省心）**
  1. 拖拽上传 `e:\fate-atlas\site\` 文件夹（或绑定 Git 仓库并将 Output Directory 设为 `site`）；
  2. 立即获得全球加速 HTTPS 网址，支持直接复制任意人物或剧情章节的 URL Hash 链接（如 `#character/artoria-pendragon`、`#work/fsn-hf/analysis`）发给朋友点开直达！

---

## 日常维护与扩充命令

当你新增人物、扩写单集拉片分析或补充新关系边后，只需依次运行：

```powershell
# 1. 拉取/校对新增人物官方头像
python scripts/fetch_portraits.py

# 2. 全量数据一致性、去重与双向零死链审计
python scripts/validate_atlas.py

# 3. 重新编译 site/ 静态站点与 Obsidian Canvas
python scripts/build_site.py
```

---

## 版权与权威考据声明

- 本项目为非商业个人学习、剧情解析与型月设定考据整理资料库。
- 角色官方设定交叉核验自 *Fate/complete material I–V*、*Fate/Zero material*、*Fate/Apocrypha material*、*FGO Material*、*TYPE-MOON Ace* 及截至 2026 年 12 月官方动画企划公告。
- 角色图像检索自 Bangumi 番组计划公开条目，所有角色与作品著作权归 **TYPE-MOON / ufotable / Aniplex / 各制作委员会** 所有。
