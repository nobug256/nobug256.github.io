# nobug256 · 个人主页

纯手写的静态个人主页，**零依赖、零构建**：一个 HTML + 一份 CSS + 一份 JS，双击就能看。

## 目录

```
index.html              主站页面结构
assets/css/style.css    全部样式（含暗色/浅色主题、响应式）
assets/js/main.js       交互（主题切换、打字机、滚动动效、复制 QQ）
.gitignore              忽略本地工具日志与状态
.nojekyll               关闭 GitHub Pages 的 Jekyll 处理（按原样发布静态文件）
pcl_je/                 PCL-JE 分区：宣传页 + 文档
├─ index.html           宣传页
├─ promo.css            宣传页样式
├─ manifest.json        分区元数据（脚本生成：文档数、分组、同步日期）
└─ docs/                文档（脚本生成：渲染后的 HTML + 原始 md 镜像 + 索引）
   ├─ index.html        文档首页（由 doc/README.md 渲染）
   ├─ manifest.json     自动索引（分组 / 标题 / 路由）
   ├─ assets/           docs.css / docs.js / pygments.css
   └─ ...               逐篇文档
tools/                  文档同步工具链
├─ config.json          源目录、仓库地址、分支、去抖与重试配置
├─ sync_docs.py         渲染 + 生成索引 + git commit/push
├─ watch_docs.py        常驻监听 doc/ 变化，去抖后调用 sync_docs.py
├─ install_autostart.ps1 注册/卸载开机自启（任务计划程序）
└─ logs/                运行日志与状态（已 gitignore）
```

> `pcl_je/docs/` 下的 HTML、md 镜像、`manifest.json`、`pygments.css` 均由 `tools/sync_docs.py` 生成，不要手改；手写的只有 `pcl_je/docs/assets/docs.css`、`docs.js`、`pcl_je/index.html`、`pcl_je/promo.css`。

## 本地预览

直接用浏览器打开 `index.html`，或者起个静态服务：

```bash
python -m http.server 8080
# http://localhost:8080
```

## 功能

- 暗色 / 浅色主题切换，记住选择（`localStorage`），默认跟随系统
- 滚动进度条 + 导航自动高亮当前区块
- Hero 打字机循环文案
- 元素进入视口渐入动画（`IntersectionObserver`，带 `prefers-reduced-motion` 兜底）
- 项目卡片鼠标跟随光晕
- 一键复制 QQ 号 + 轻提示
- 移动端折叠菜单
- 无 JS 时内容依然完整可见（渐进增强）

## PCL-JE 文档分区（/pcl_je/）

- `pcl_je/index.html`：PCL-JE 宣传页（介绍 + 文档入口 + 快速开始）。
- `pcl_je/docs/`：PCL-JE 文档站，数据源是 **PCL-JE 仓库的 `doc/` 目录**（不修改源 md）。
  - 源文档改动 → `tools/sync_docs.py` 重新渲染 HTML、镜像原 md、生成 `docs/manifest.json` 索引；
  - GitHub 风格提示块 `> [!NOTE]` / `[!TIP]` / `[!IMPORTANT]` / `[!WARNING]` / `[!CAUTION]` 渲染为带颜色的提示框；
  - 标题锚点与 GitHub 规则一致，跨文档 `xxx.md#锚点` 链接会自动改写为站内链接；
  - 指向仓库源码的相对链接（`.kt` / `.toml`）自动改写为 GitHub blob 链接；
  - 左侧为可折叠、可搜索的文档目录（`<details>` 分组 + 搜索过滤），右侧为页内目录；
  - 主题与主站共用 `localStorage["nobug256-theme"]`。

### 手动同步

```powershell
# 渲染 + 提交 + 推送（默认）
python tools/sync_docs.py

# 只写文件不碰 git（调试用）
python tools/sync_docs.py --no-git

# 只校验链接 / 锚点，不写文件
python tools/sync_docs.py --check
```

依赖：`markdown-it-py`、`linkify-it-py`、`Pygments`（已安装可跳过）：

```powershell
pip install markdown-it-py linkify-it-py Pygments watchfiles
```

### 自动同步（常驻监视 + 开机自启）

```powershell
# 只跑一次
python tools/watch_docs.py --once

# 常驻监听 doc/（3 秒去抖，自动 commit + push）
python tools/watch_docs.py

# 注册开机自启（任务计划程序，pythonw 无窗口；失败时回退到启动文件夹快捷方式）
powershell -ExecutionPolicy Bypass -File tools\install_autostart.ps1

# 卸载自启
powershell -ExecutionPolicy Bypass -File tools\install_autostart.ps1 -Uninstall
```

同步脚本会：

1. 渲染全部 md 并校验站内链接与锚点（问题写入 `tools/logs/sync.log` 的 WARN）；
2. 只写入有变化的文件，并删除源文档已删除的旧产物；
3. `git add pcl_je/` 后只提交该目录（`git commit -- pcl_je`），不会带上其它未提交改动；
4. 推送 `origin main`，失败按配置重试并尝试 `fetch + rebase`；仍失败则保留本地提交，监视器每 5 分钟补推一次。

配置在 `tools/config.json`（源目录 `doc_dir`、仓库地址、分支、去抖秒数、推送重试次数等）。

## 部署到 GitHub Pages

把站点文件推到 `nobug256/nobug256.github.io` 仓库根目录即可，
推送后访问 <https://nobug256.github.io>，PCL-JE 分区在 <https://nobug256.github.io/pcl_je/>。
无需任何构建步骤；`.nojekyll` 让 GitHub Pages 原样发布这些文件（避免 Jekyll 把 `docs/` 里的 md 镜像再转成 HTML 覆盖生成页）。

> 仓库里已存在 `nobug256.github.io`，作为 User Pages 站点时根目录即站点根目录。

## 改内容的位置

| 想改什么 | 去哪 |
| --- | --- |
| 项目卡片 | `index.html` 里 `#projects` 的 `article.card.project` |
| 打字机文案 | `assets/js/main.js` 里的 `PHRASES` 数组 |
| 配色 / 圆角 / 间距 | `assets/css/style.css` 顶部的 `:root` 变量 |
| 联系方式 | `index.html` 里 `#contact` |
| PCL-JE 宣传页 | `pcl_je/index.html`（样式 `pcl_je/promo.css`） |
| 文档内容 | 不要在这里改：改 PCL-JE 仓库的 `doc/`，由同步脚本重新生成 |
| 文档排版 / 交互 | `pcl_je/docs/assets/docs.css`、`pcl_je/docs/assets/docs.js` |
| 同步行为 / 路径配置 | `tools/config.json`、`tools/sync_docs.py` |

---

© nobug256 · GitHub <https://github.com/nobug256> · Bilibili <https://space.bilibili.com/355829794>
