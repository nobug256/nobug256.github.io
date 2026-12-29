# nobug256 · 个人主页

纯手写的静态个人主页，**零依赖、零构建**：一个 HTML + 一份 CSS + 一份 JS，双击就能看。

## 目录

```
index.html              页面结构
assets/css/style.css    全部样式（含暗色/浅色主题、响应式）
assets/js/main.js       交互（主题切换、打字机、滚动动效、复制 QQ）
```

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

## 部署到 GitHub Pages

把这三个文件和 `assets/` 一起推到 `nobug256/nobug256.github.io` 仓库根目录即可，
推送后访问 <https://nobug256.github.io>。无需任何构建步骤。

> 仓库里已存在 `nobug256.github.io`，作为 User Pages 站点时根目录即站点根目录。

## 改内容的位置

| 想改什么 | 去哪 |
| --- | --- |
| 项目卡片 | `index.html` 里 `#projects` 的 `article.card.project` |
| 打字机文案 | `assets/js/main.js` 里的 `PHRASES` 数组 |
| 配色 / 圆角 / 间距 | `assets/css/style.css` 顶部的 `:root` 变量 |
| 联系方式 | `index.html` 里 `#contact` |

---

© nobug256 · GitHub <https://github.com/nobug256> · Bilibili <https://space.bilibili.com/355829794>
