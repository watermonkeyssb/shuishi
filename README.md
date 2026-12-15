# 水師 SHUISHI · 三只爬虫，三张网

一个静态数据站，也是一个能真跑的爬虫项目。

三只爬虫：

1. **动画网**：Bangumi 1980–1999 动画，国家不限
2. **视频网**：B 站视频搜索，主题可换（默认 `blender`，可切 `stm32`）
3. **电影网**：豆瓣电影 Top250

抓取结果统一进 SQLite，再导出成 `data/*.json`；站点是纯 HTML/CSS/JS，没有后端。

## 预览

<img src="preview.png" alt="桌面版首页" width="720">

三张网数据页：

<img src="preview-data.png" alt="三张网数据页" width="720">

右下角或页头的「外观」可以实时改版式、明暗、强调色、宽度与文章视图：

<img src="preview-appearance.png" alt="外观与布局面板" width="720">

移动端（390px）：

<img src="preview-mobile.png" alt="移动端首页" width="300">

---

## 结构

```
shuishi/
├─ index.html             # 简介：三张网、数字、最近文章、最近运行
├─ articles.html          # 文章
├─ projects.html          # 项目：站点周边工具
├─ crawlers.html          # 爬虫：三只爬虫 + 共同底座
├─ logs.html              # 日志：动画 + 电影 + 网站 + 爬虫 runs
├─ editor.html            # 网页编辑：搜索作品、写简评、提交 GitHub
├─ projects.html           # 项目：可添加项目名称/时间/简介/标签/GitHub
├─ how.html               # 做法：爬虫、导出、封面、日志、编辑器、部署
├─ data.html              # 三张网：浏览抓取结果
├─ friends.html           # 友站
├─ data/                  # 爬虫导出的 JSON
│  ├─ index.json
│  ├─ anime.json
│  ├─ bilibili.json
│  ├─ douban.json
│  ├─ logs.json
│  ├─ projects.json      # 项目页新增项目
│  ├─ anime-log.json     # 动画日志（手动维护）
│  └─ movie-log.json     # 电影日志（手动维护）
├─ assets/posters/douban/  # 豆瓣海报（可压缩内嵌进 douban.json）
├─ crawlers/
│  ├─ crawl.py            # 三只爬虫 + 统一导出
│  └─ state.db            # SQLite（首次运行生成）
└─ assets/
   ├─ style.css
   ├─ site.js             # 外观、导航、文章交互
   ├─ home.js             # 首页数字 / 最近运行
   ├─ logs.js             # 日志页标签
   ├─ watch-log.js       # 动画 / 电影日志渲染
   ├─ editor.js          # 网页编辑器（Bangumi / 豆瓣 / IMDb + GitHub API）
   ├─ projects.js        # 项目页：添加项目 + GitHub API
   ├─ data.js             # 数据页渲染
   └─ favicon.svg
```

## 三只爬虫

### 1. 动画网 · Bangumi 1980–1999

按年份请求 Bangumi 的条目接口，每年分页抓完，去重后入库。

- 默认 API 基址是 `https://fxbgm.tv`（第三方 Bangumi 前端，同源代理官方 API；在官方 API 被网络阻断时可用）
- 官方 API 可直连时：`--api-base https://api.bgm.tv`
- 排除 NSFW；保留评分、评分人数、排名、平台、标签、简介、封面和原站链接

```bash
python crawlers/crawl.py anime --years 1980-1999 --delay 0.8
```

### 2. 视频网 · B 站搜索，主题可换

先用 `/x/frontend/finger/spi` 拿匿名 `buvid3/buvid4`，再调官方搜索接口；不需要登录。

```bash
python crawlers/crawl.py bilibili --topic blender --pages 3
python crawlers/crawl.py bilibili --topic stm32 --pages 3
```

`--topic` 就是关键词。想抓别的，直接换：

```bash
python crawlers/crawl.py bilibili --topic "blender 几何节点" --pages 2
```

默认每个主题抓 3 页、约 50–60 条；主题会合并进 `data/bilibili.json`，不会覆盖另一个主题。

### 3. 电影网 · 豆瓣 Top250

抓 `movie.douban.com/top250` 的十页，每页 25 条。保留排名、评分、评价人数、导演、年份、国家、类型和短评。

```bash
python crawlers/crawl.py douban --pages 10
```

豆瓣海报默认下载到 `assets/posters/douban/`。为了让 GitHub Pages 只需更新一个 JSON，可以压成 WebP data URI：

```bash
node crawlers/fetch_posters.mjs
python crawlers/embed_posters.py
```

### 共同底座

- `Fetcher`：UA、限速、指数退避重试、超时
- SQLite：`items` 表按 `(dataset, id)` 去重，`runs` 表记录每次运行
- 导出：`data/*.json` + `data/index.json` + `data/logs.json`
- 失败不会清空旧数据；日志里留 `warn` / `fail`

一次跑完三只：

```bash
python crawlers/crawl.py all
```

只重新导出、不重新抓：

```bash
python crawlers/crawl.py export
```

## 跑站点

依赖：Python 3.10+、`lxml`。

```bash
python -m http.server 8080 --directory shuishi
# 打开 http://127.0.0.1:8080
```

建议用 HTTP 打开，因为数据页和日志页要 `fetch` JSON。

## 数据格式

`data/index.json` 给首页和数据页用：

```json
{
  "totals": { "items": 4661, "anime": 4306, "bilibili": 105, "douban": 250 },
  "datasets": [
    { "key": "anime", "label": "Bangumi 动画", "count": 3306, "file": "data/anime.json" },
    { "key": "bilibili", "label": "B 站视频", "count": 52, "file": "data/bilibili.json", "topics": [...] },
    { "key": "douban", "label": "豆瓣电影", "count": 250, "file": "data/douban.json" }
  ],
  "last_run": { "...": "..." }
}
```

每条记录的字段：

```json
{
  "id": "5864",
  "title": "雪孩子",
  "subtitle": "1980 · 剧场版",
  "url": "https://bgm.tv/subject/5864",
  "cover": "https://lain.bgm.tv/...",
  "score": 7.5,
  "year": 1980,
  "extra": { "tags": ["国产", "童年"], "platform": "剧场版", "votes": 1085 }
}
```

## 站点：六个一级菜单 + 一个数据页

一级菜单固定为 **简介 / 文章 / 项目 / 爬虫 / 日志 / 友站**。数据浏览页 `data.html` 从爬虫页、简介和页脚进入，不占一级菜单。

- 简介：三张网入口、实时数字、最近文章、最近运行
- 日志：四个分区——动画日志、电影日志、网站日志、爬虫真实 runs / 7 日柱状图 / 状态筛选；默认打开动画日志
- 三张网：按来源分栏、搜索、排序、翻页；豆瓣用本地海报，Bangumi / B 站用远程封面，失败时回退字体占位
- 网站日志并入 `logs.html#changelog`，复制一条 `<li class="log-entry">` 就能记一笔
- 动画日志在 `data/anime-log.json`，电影日志在 `data/movie-log.json`；字段：`title` / `alias` / `season` / `poster` / `release` / `start` / `finish` / `review` / `score` / `score_imdb` / `link` / `director` / `studio`

## 加一条动画 / 电影记录

动画打开 `data/anime-log.json`，电影打开 `data/movie-log.json`，在 `items` 里加一条：

```json
{
  "title": "末日时在做什么？有没有空？可以来拯救吗？",
  "alias": "末日三问",
  "season": "",
  "poster": "https://lain.fxbgm.tv/r/800/pic/cover/l/a0/5f/185943_VDh22.jpg",
  "release": "2017-04-11",
  "start": "",
  "finish": "2026-09-27",
  "review": "看完之后写一句。",
  "score": 7.6,
  "link": "https://bgm.lat/subject/185943",
  "director": "和田純一",
  "studio": "サテライト×C2C"
}
```

电影示例：

```json
{
  "title": "肖申克的救赎",
  "poster": "assets/posters/douban/1292052.jpg",
  "release": "1994",
  "start": "2026-11-01",
  "finish": "2026-11-03",
  "review": "看完之后写一句。",
  "score": 9.7,
  "link": "https://movie.douban.com/subject/1292052/"
}
```

`alias` 是简称/别称，会显示在正式名后面的括号里；`season` 用来标系列季数；`poster` 可以填外链或本地海报路径；`release` 填发行日期；`start` / `finish` 用 `YYYY-MM-DD`；`director` / `studio` 填监督和制作会社。多季但监督或公司不同时，加 `credits` 数组逐季标：`[{"label":"第一季","director":"…","studio":"…"}]`。保存后刷新 `logs.html`，按看完时间倒序显示。

## 在网页上编辑日志

打开 `editor.html`：

1. 输入作品名、别名、监督或制作公司，点「搜索」。
   - 候选卡片带海报预览；点一个有海报的，再自动填入。
   - 动画：只查 Bangumi，补海报、发行、监督、制作会社、评分。
   - 电影：片名、导演、主演都走豆瓣移动端 JSONP 接口（不再用 Bangumi 和 allorigins 做搜索），再用 OMDb 补 IMDb；选中后补评分和主演。
2. 补看完日期和简评，点「加入 / 更新」。编辑器和未发布的本地修改会自动存 localStorage，刷新后可恢复。也支持按已有记录的监督、公司、别名搜索。
3. 填 GitHub Token，点「保存到 GitHub」。

Token 只需要一次配置：GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens，仓库选 `watermonkeyssb/shuishi`，权限 **Contents: Read and write**。Token 默认只存在当前浏览器会话；编辑器可勾选「长期记住」（localStorage），公共电脑不要勾选。也可以下载 JSON 手动提交。

## 搜索动画 / 电影日志

动画 / 电影日志页有搜索框，可按标题、别名、监督、导演、公司、年份和简评过滤；旁边的下拉框可以只显示某个监督/导演的作品。也可以直接用编辑器里左侧的「搜索名称」。

## 在项目页添加项目

打开 `projects.html`，点「＋ 添加项目」：

- 项目名称
- 时间
- 简介
- 标签（逗号分隔）
- GitHub 链接
- GitHub Token（与日志编辑器共用；勾选长期记住会存 localStorage）

点「添加并发布」会提交 `data/projects.json`；也可以「下载 JSON」手动提交。新项目卡片会出现在项目列表最前面，带 NEW 标记。

## 改 UI 和布局

和之前一样，三层：

1. 页头 / 右下角「外观」面板：版式（杂志、极简、终端）、明暗、强调色、内容宽度、文章视图、动效；存 `localStorage`
2. HTML 的 `data-*`：`data-preset`、`data-theme`、`data-accent`、`data-width`、`data-view`、`data-motion`
3. CSS 变量：`--accent-base`、`--bg`、`--surface`、`--ink`、`--line`、`--maxw`、`--radius`、`--font-display` 等，在 `assets/style.css` 顶部

加一个版式：复制 `html[data-preset="xxx"]`，再在 `site.js` 的 `PRESETS` 和 `ALLOWED.preset` 里加 `xxx`。

## 公网部署

站点没有构建步骤，`shuishi/` 里就是最终文件。上传时**不要**带 `crawlers/state.db`（运行数据库，站点不需要）。

### 方案 A：Cloudflare Pages（最快）

1. 登录 `dash.cloudflare.com` → **Workers & Pages** → **Create** → **Pages** → **Upload assets**。
2. 项目名填 `shuishi`（被占用就换一个）；把 `shuishi/` 里的全部文件拖进去。
3. 点 **Deploy**。地址是 `https://shuishi.pages.dev`（以实际项目名为准）。
4. 以后更新：重新拖一次，或命令行 `wrangler pages deploy shuishi --project-name shuishi`。
5. 自定义域名：项目 → **Custom domains** → 绑定。

### 方案 B：GitHub Pages

1. 新建一个 **public** 仓库，例如 `shuishi`。
2. 把 `shuishi/` 里的文件上传到仓库**根目录**（不要多套一层文件夹）。
3. 仓库 **Settings → Pages → Build and deployment**：
   - Source 选 **Deploy from a branch**
   - Branch 选 `main`，目录选 `/(root)`
   - 保存
4. 约 1 分钟后访问 `https://<你的用户名>.github.io/shuishi/`。
5. 以后 push 到 `main` 就会自动更新。

`.nojekyll` 已经在发布包里；如果手动上传，记得在根目录放一个空文件 `.nojekyll`。

### 方案 C：自己的 nginx

```nginx
server {
  listen 80;
  server_name example.com;
  root /var/www/shuishi;
  index index.html;
  location / { try_files $uri $uri/ =404; }
}
```

### 定时更新

```cron
0 4 * * 3 cd /srv/shuishi && /usr/bin/python3 crawlers/crawl.py all >> crawlers/crawl.log 2>&1
```

抓完会自动重写 `data/*.json`；把新的 `data/` 和页面重新发布即可。


## 边界与合规

- 先看目标站的 robots.txt 和 ToS；本项目只抓公开列表/搜索页，不登录、不绕验证码、不碰付费墙。
- 限速是默认行为，不要为了快把 `--delay` 调到 0。
- 封面和文字版权归原站/原作者；页面只做索引和摘要，每条都链回原站，不复制全文。
- 豆瓣海报下载到 `assets/posters/douban/`，JSON 只存路径；Bangumi 封面走 `lain.fxbgm.tv` 镜像，B 站封面直接用视频封面；加载失败都会回退字体占位。
- 如果公开部署，建议把封面下载到自己的存储并压缩（先确认许可），或直接不显示封面。
- Bangumi 数据经 `fxbgm.tv` 镜像获取；它是第三方前端，不是 Bangumi 官方。官方 API 可直连时优先用官方。
- B 站匿名指纹只用于让搜索接口返回正常结果，不是登录态。
- 站内文章、友站、邮箱、GitHub 链接仍是示例内容，上线前替换。

---

数据是真的，代码也是真的；跑一次 `crawl.py all`，首页、日志和「三张网」都会跟着变。
