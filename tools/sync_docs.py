#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PCL-JE 文档同步器

读取 PCL_JE 仓库的 doc/ 目录，渲染为静态 HTML 写入本网站的 pcl_je/docs/，
生成文档索引 manifest，并把 website 仓库的 pcl_je/ 提交并推送到 GitHub Pages。

用法：
    python tools/sync_docs.py              # 同步 + git 提交 + 推送
    python tools/sync_docs.py --no-push    # 同步 + 提交，不推送
    python tools/sync_docs.py --no-git     # 只写文件，不碰 git
    python tools/sync_docs.py --check      # 只校验链接，不写文件
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import os
import posixpath
import re
import subprocess
import sys
import time
import traceback
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote

TOOLS_DIR = Path(__file__).resolve().parent
SITE_ROOT = TOOLS_DIR.parent
CONFIG_PATH = TOOLS_DIR / "config.json"
LOG_DIR = TOOLS_DIR / "logs"
LOG_PATH = LOG_DIR / "sync.log"
STATE_PATH = LOG_DIR / "state.json"
LOCK_PATH = TOOLS_DIR / ".sync.lock"

ALERT_LABELS = {
    "note": "Note",
    "tip": "Tip",
    "important": "Important",
    "warning": "Warning",
    "caution": "Caution",
}

GROUP_LABELS = {
    "": "总览",
    "launcher": "启动器",
    "plugin": "插件",
    "plugin/annotation": "插件 · 注解",
    "plugin/components": "插件 · 组件",
	"ui/components": "UI · 组件",
	"ui": "UI"
}

FAVICON = (
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
    "%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E"
    "%3Cstop offset='0' stop-color='%238b5cf6'/%3E%3Cstop offset='1' stop-color='%2322d3ee'/%3E"
    "%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E"
    "%3Ctext x='32' y='45' font-size='38' font-family='Arial,sans-serif' font-weight='700' "
    "text-anchor='middle' fill='%23080a0f'%3En%3C/text%3E%3C/svg%3E"
)

ICON_SUN = (
    '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
    'stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4'
    'M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
)
ICON_MOON = (
    '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
    'stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 '
    '0 0 9.8 9.8z"/></svg>'
)
ICON_MENU = (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
    'stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
)
ICON_SEARCH = (
    '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
    'stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>'
)


# ----------------------------------------------------------------------------
# 日志 / 锁 / 配置
# ----------------------------------------------------------------------------

def log(message: str, level: str = "INFO") -> None:
    line = "[{}] [{}] {}".format(datetime.now().strftime("%Y-%m-%d %H:%M:%S"), level, message)
    try:
        print(line, flush=True)
    except Exception:
        pass
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        if LOG_PATH.exists() and LOG_PATH.stat().st_size > 1024 * 1024:
            rotated = LOG_PATH.with_suffix(".log.1")
            if rotated.exists():
                rotated.unlink()
            LOG_PATH.rename(rotated)
        with LOG_PATH.open("a", encoding="utf-8") as fp:
            fp.write(line + "\n")
    except Exception:
        pass


class SyncLock:
    """单实例锁：防止 watcher 与手动执行同时跑。"""

    def __init__(self, path: Path, stale_seconds: int = 600):
        self.path = path
        self.stale_seconds = stale_seconds
        self.acquired = False

    def __enter__(self):
        self._drop_if_stale()
        try:
            fd = os.open(str(self.path), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, str(os.getpid()).encode("ascii"))
            os.close(fd)
            self.acquired = True
        except FileExistsError:
            self.acquired = False
        return self

    def _drop_if_stale(self):
        try:
            if not self.path.exists():
                return
            age = time.time() - self.path.stat().st_mtime
            alive = False
            if os.name != "nt":
                # POSIX：kill(pid, 0) 只探测存活；Windows 的 os.kill 会直接终止进程，不能用
                pid_text = self.path.read_text(encoding="ascii", errors="ignore").strip()
                if pid_text.isdigit():
                    try:
                        os.kill(int(pid_text), 0)
                        alive = True
                    except Exception:
                        alive = False
            else:
                alive = age < self.stale_seconds
            if age > self.stale_seconds or not alive:
                self.path.unlink(missing_ok=True)
        except Exception:
            pass

    def __exit__(self, exc_type, exc, tb):
        if self.acquired:
            try:
                self.path.unlink(missing_ok=True)
            except Exception:
                pass
        return False


def load_config() -> dict:
    with CONFIG_PATH.open("r", encoding="utf-8") as fp:
        cfg = json.load(fp)
    defaults = {
        "doc_repo_path": "doc",
        "section_dir": "pcl_je",
        "git_remote": "origin",
        "git_branch": "main",
        "repo_branch": "main",
        "debounce_seconds": 3,
        "push_retries": 3,
        "push_retry_delay_seconds": 5,
    }
    for key, value in defaults.items():
        cfg.setdefault(key, value)
    return cfg


def load_state() -> dict:
    if not STATE_PATH.exists():
        return {}
    try:
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_state(state: dict) -> None:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    STATE_PATH.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


# ----------------------------------------------------------------------------
# 文本 / slug / 路径工具
# ----------------------------------------------------------------------------

_PUNCT_RE = re.compile(r"[^\w\- ]", re.UNICODE)
_ALERT_RE = re.compile(r"^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n|$)", re.IGNORECASE)
_TASK_RE = re.compile(r"^\[([ xX])\]\s+")
_BACKTICK = chr(96)


def github_slug(text: str, used: set) -> str:
    """尽量对齐 GitHub 的标题锚点算法。"""
    slug = text.strip().lower()
    slug = re.sub(r"<[^>]+>", "", slug)
    slug = _PUNCT_RE.sub("", slug)
    slug = re.sub(r"\s", "-", slug)
    if not slug:
        slug = "section"
    base = slug
    n = 1
    while slug in used:
        slug = "{}-{}".format(base, n)
        n += 1
    used.add(slug)
    return slug


def strip_inline_markdown(text: str) -> str:
    s = text.strip()
    s = re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)
    s = s.replace(_BACKTICK, "")
    s = re.sub(r"(\*\*|__|\*|_|~~)", "", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def route_for(rel: str) -> str:
    """doc 内相对路径 -> 站点路由（README.md -> 目录 index.html）。"""
    lower = rel.lower()
    if lower == "readme.md":
        return "index.html"
    if lower.endswith("/readme.md"):
        return rel[: -len("readme.md")] + "index.html"
    if lower.endswith(".md"):
        return rel[:-3] + ".html"
    return rel


def extract_title(md_text: str, fallback: str) -> str:
    m = re.search(r"^#\s+(.+?)\s*#*\s*$", md_text, re.MULTILINE)
    if m:
        title = strip_inline_markdown(m.group(1))
        if title:
            return title
    return fallback


def extract_description(md_text: str) -> str:
    in_fence = False
    for line in md_text.splitlines():
        stripped = line.strip()
        if stripped.startswith("~~~") or stripped.startswith(chr(96) * 3):
            in_fence = not in_fence
            continue
        if in_fence or not stripped:
            continue
        if stripped.startswith("#") or stripped.startswith(">") or stripped.startswith("|"):
            continue
        if stripped.startswith("---") or stripped.startswith("- ") or stripped.startswith("* "):
            continue
        text = strip_inline_markdown(stripped)
        if len(text) >= 8:
            return text[:160]
    return "PCL-JE 文档"


# ----------------------------------------------------------------------------
# markdown-it 插件规则
# ----------------------------------------------------------------------------

def _alerts_rule(state) -> None:
    tokens = state.tokens
    i = 0
    while i < len(tokens):
        if tokens[i].type != "blockquote_open":
            i += 1
            continue
        j = i + 1
        inline_pos = None
        while j < len(tokens) and tokens[j].type != "blockquote_close":
            if tokens[j].type == "inline":
                inline_pos = j
                break
            j += 1
        if inline_pos is None:
            i += 1
            continue
        inline = tokens[inline_pos]
        m = _ALERT_RE.match(inline.content or "")
        if not m:
            i += 1
            continue
        kind = m.group(1).lower()
        # 先找匹配的 blockquote_close（此时 open/close 都还是 blockquote 类型）
        depth = 0
        close_idx = None
        k = i
        while k < len(tokens):
            if tokens[k].type == "blockquote_open":
                depth += 1
            elif tokens[k].type == "blockquote_close":
                depth -= 1
                if depth == 0:
                    close_idx = k
                    break
            k += 1
        if close_idx is None:
            i += 1
            continue
        rest = inline.content[m.end():]
        inline.content = rest
        tokens[i].type = "alert_open"
        tokens[i].meta = {"kind": kind}
        tokens[close_idx].type = "alert_close"
        if not rest.strip() and inline_pos - 1 >= 0 and tokens[inline_pos - 1].type == "paragraph_open":
            end = inline_pos + 1
            if end < len(tokens) and tokens[end].type == "paragraph_close":
                del tokens[inline_pos - 1: end + 1]
        i += 1


def _render_alert_open(self, tokens, idx, options, env):
    kind = "note"
    try:
        kind = tokens[idx].meta.get("kind", "note")
    except Exception:
        pass
    label = ALERT_LABELS.get(kind, kind.capitalize())
    return '<div class="doc-alert doc-alert-{}" role="note"><p class="doc-alert-title">{}</p>\n'.format(kind, label)


def _render_alert_close(self, tokens, idx, options, env):
    return "</div>\n"


def _inline_plain_text(inline) -> str:
    parts = []
    for child in inline.children or []:
        if child.type in ("text", "code_inline", "text_special"):
            parts.append(child.content)
        elif child.type in ("softbreak", "hardbreak"):
            parts.append(" ")
    return "".join(parts).strip()


def _headings_rule(state) -> None:
    tokens = state.tokens
    env = state.env
    used = env.setdefault("used_ids", set())
    ids = env.setdefault("ids", [])
    toc = env.setdefault("toc", [])
    for i, tok in enumerate(tokens):
        if tok.type != "heading_open":
            continue
        if i + 1 >= len(tokens) or tokens[i + 1].type != "inline":
            continue
        text = _inline_plain_text(tokens[i + 1])
        slug = github_slug(text, used)
        tok.attrSet("id", slug)
        ids.append(slug)
        try:
            level = int(tok.tag[1:])
        except Exception:
            level = 1
        if level in (2, 3):
            toc.append({"level": level, "text": text, "id": slug})


def _rewrite_href(env: dict, href: str) -> str:
    if not href:
        return href
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", href) or href.startswith("//"):
        return href
    path, sep, frag = href.partition("#")
    if not path:
        return href
    cfg = env["cfg"]
    doc_rel = env["doc_rel"]
    base = posixpath.dirname(doc_rel)
    norm = posixpath.normpath(posixpath.join(base, path))
    if norm == ".":
        norm = ""
    escapes = norm == ".." or norm.startswith("../")
    routes = env["routes"]

    if escapes or norm not in routes:
        repo_path = posixpath.normpath(posixpath.join(cfg["doc_repo_path"], base, path))
        url = "{}/blob/{}/{}".format(cfg["repo_url"].rstrip("/"), cfg["repo_branch"], repo_path)
        if sep and frag:
            url += "#" + frag
        if not escapes:
            env["missing_links"].append((doc_rel, href))
        return url

    target = routes[norm]
    out = posixpath.relpath(target, posixpath.dirname(env["route"]) or ".")
    if sep and frag:
        out += "#" + frag
    return out


def _links_rule(state) -> None:
    tokens = state.tokens
    env = state.env
    for tok in tokens:
        if tok.type != "inline" or not tok.children:
            continue
        for child in tok.children:
            if child.type == "link_open":
                href = child.attrGet("href")
                if href:
                    child.attrSet("href", _rewrite_href(env, href))
            elif child.type == "image":
                src = child.attrGet("src")
                if src:
                    child.attrSet("src", _rewrite_href(env, src))


def _tasklists_rule(state) -> None:
    from markdown_it.token import Token

    tokens = state.tokens
    for i, tok in enumerate(tokens):
        if tok.type != "list_item_open":
            continue
        j = i + 1
        inline = None
        while j < len(tokens) and tokens[j].type != "list_item_close":
            if tokens[j].type == "inline" and j - 1 >= 0 and tokens[j - 1].type == "paragraph_open":
                inline = tokens[j]
                break
            j += 1
        if inline is None or not inline.children:
            continue
        first = inline.children[0]
        if first.type != "text":
            continue
        m = _TASK_RE.match(first.content or "")
        if not m:
            continue
        checked = m.group(1).lower() == "x"
        first.content = first.content[m.end():]
        box = Token("html_inline", "", 0)
        box.content = '<input type="checkbox" disabled{}> '.format(" checked" if checked else "")
        inline.children.insert(0, box)
        classes = tok.attrGet("class") or ""
        tok.attrSet("class", (classes + " task-item").strip())


def _highlight(code: str, lang: str, attrs: str = "") -> str:
    lang = (lang or "").strip().lower()
    if not lang:
        return ""
    try:
        from pygments import highlight as pyg_highlight
        from pygments.formatters import HtmlFormatter
        from pygments.lexers import get_lexer_by_name
    except Exception:
        return ""
    try:
        lexer = get_lexer_by_name(lang)
    except Exception:
        return ""
    try:
        return pyg_highlight(code, lexer, HtmlFormatter(nowrap=True))
    except Exception:
        return ""


def create_markdown():
    try:
        from markdown_it import MarkdownIt
    except Exception as exc:
        raise SystemExit("需要 markdown-it-py：pip install markdown-it-py ({})".format(exc))
    md = MarkdownIt(
        "gfm-like",
        {"html": False, "linkify": True, "typographer": False, "highlight": _highlight},
    )
    md.core.ruler.after("block", "pcl_alerts", _alerts_rule)
    md.core.ruler.after("inline", "pcl_headings", _headings_rule)
    md.core.ruler.after("inline", "pcl_links", _links_rule)
    md.core.ruler.after("inline", "pcl_tasklists", _tasklists_rule)
    md.add_render_rule("alert_open", _render_alert_open)
    md.add_render_rule("alert_close", _render_alert_close)
    return md


# ----------------------------------------------------------------------------
# Pygments 样式
# ----------------------------------------------------------------------------

def build_pygments_css() -> str:
    try:
        from pygments.formatters import HtmlFormatter
    except Exception:
        return "/* pygments not installed */\n"
    out = ["/* generated by tools/sync_docs.py - Pygments token colors */"]
    try:
        dark_defs = HtmlFormatter(style="github-dark").get_style_defs("pre code")
        light_defs = HtmlFormatter(style="friendly").get_style_defs("pre code")
    except Exception:
        return "/* pygments style error */\n"

    def scope(defs: str, theme: str) -> str:
        lines = []
        for raw in defs.splitlines():
            line = raw.strip()
            if not line or line.startswith("/*") or line.startswith("*"):
                continue
            if "{" not in line:
                continue
            lines.append('[data-theme="{}"] {}'.format(theme, line))
        return "\n".join(lines)

    out.append(scope(dark_defs, "dark"))
    out.append(scope(light_defs, "light"))
    return "\n".join(out) + "\n"


# ----------------------------------------------------------------------------
# 发现文件 & 渲染
# ----------------------------------------------------------------------------

def discover(doc_dir: Path) -> list:
    pages = []
    for path in sorted(doc_dir.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(doc_dir).as_posix()
        if rel.startswith("."):
            continue
        if path.suffix.lower() == ".md":
            text = path.read_text(encoding="utf-8", errors="replace")
            pages.append(
                {
                    "rel": rel,
                    "route": route_for(rel),
                    "title": extract_title(text, path.stem),
                    "desc": extract_description(text),
                    "group": posixpath.dirname(rel),
                    "md_text": text,
                    "mtime": path.stat().st_mtime,
                }
            )
    return pages


def build_manifest(pages: list, state: dict, doc_hash: str, synced_at: str) -> list:
    page_updated = state.get("page_updated", {})
    groups = {}
    for p in pages:
        item = {
            "title": p["title"],
            "route": p["route"],
            "source": p["rel"],
            "updated": page_updated.get(p["rel"], ""),
        }
        groups.setdefault(p["group"], []).append(item)

    preferred = ["", "launcher", "plugin", "plugin/annotation", "plugin/components"]
    keys = [k for k in preferred if k in groups]
    keys += sorted(k for k in groups if k not in preferred)

    manifest = []
    for key in keys:
        items = sorted(
            groups[key],
            key=lambda it: (
                0 if it["source"].lower().endswith("readme.md") else 1,
                it["title"].lower(),
            ),
        )
        manifest.append(
            {
                "id": key,
                "label": GROUP_LABELS.get(key, key or "文档"),
                "items": items,
            }
        )
    return manifest


def render_sidebar(manifest: list, current_route: str, prefix_to_docs: str) -> str:
    blocks = []
    for group in manifest:
        has_active = any(item["route"] == current_route for item in group["items"])
        open_attr = " open" if (has_active or group["id"] == "") else ""
        items_html = []
        for item in group["items"]:
            href = posixpath.relpath(item["route"], posixpath.dirname(current_route) or ".")
            active = " active" if item["route"] == current_route else ""
            items_html.append(
                '<li><a class="nav-item{active}" href="{href}" data-title="{title}" data-path="{source}">{title}</a></li>'.format(
                    active=active,
                    href=html.escape(href, quote=True),
                    title=html.escape(item["title"]),
                    source=html.escape(item["source"], quote=True),
                )
            )
        blocks.append(
            '<details class="nav-group"{open}><summary>{label}<span class="g-count">{count}</span></summary>'
            "<ul>{items}</ul></details>".format(
                open=open_attr,
                label=html.escape(group["label"]),
                count=len(group["items"]),
                items="".join(items_html),
            )
        )
    return "\n".join(blocks)


def render_toc(toc: list) -> str:
    if not toc:
        return '<p class="toc-empty">本页没有二级标题</p>'
    items = []
    for item in toc:
        items.append(
            '<li class="lvl-{lvl}"><a href="#{id}">{text}</a></li>'.format(
                lvl=item["level"],
                id=html.escape(item["id"], quote=True),
                text=html.escape(item["text"]),
            )
        )
    return "<ul>" + "".join(items) + "</ul>"


def render_pager(flat: list, current_route: str) -> str:
    idx = None
    for i, page in enumerate(flat):
        if page["route"] == current_route:
            idx = i
            break
    if idx is None:
        return ""
    prev_html = '<span class="spacer"></span>'
    next_html = '<span class="spacer"></span>'
    cur_dir = posixpath.dirname(current_route) or "."
    if idx > 0:
        prev = flat[idx - 1]
        href = posixpath.relpath(prev["route"], cur_dir)
        prev_html = (
            '<a class="prev" href="{href}"><span class="dir">上一篇</span><span>{title}</span></a>'
        ).format(href=html.escape(href, quote=True), title=html.escape(prev["title"]))
    if idx + 1 < len(flat):
        nxt = flat[idx + 1]
        href = posixpath.relpath(nxt["route"], cur_dir)
        next_html = (
            '<a class="next" href="{href}"><span class="dir">下一篇</span><span>{title}</span></a>'
        ).format(href=html.escape(href, quote=True), title=html.escape(nxt["title"]))
    return prev_html + next_html


def render_page(page: dict, rendered_html: str, manifest: list, flat: list, toc: list,
                ids: list, cfg: dict, synced_at: str) -> str:
    route = page["route"]
    depth = route.count("/")
    prefix = "../" * depth
    promo_href = "../" * (depth + 1) + "index.html"
    docs_index_href = prefix + "index.html"
    main_site_href = "../" * (depth + 2) + "index.html"
    md_href = posixpath.relpath(page["rel"], posixpath.dirname(route) or ".")
    github_edit = "{}/edit/{}/{}/{}".format(cfg["repo_url"].rstrip("/"), cfg["repo_branch"], cfg["doc_repo_path"], page["rel"])
    github_blob = "{}/blob/{}/{}/{}".format(cfg["repo_url"].rstrip("/"), cfg["repo_branch"], cfg["doc_repo_path"], page["rel"])

    group_label = GROUP_LABELS.get(page["group"], page["group"] or "文档")
    crumb_parts = ['<a href="{}">文档</a>'.format(html.escape(docs_index_href, quote=True))]
    if page["group"]:
        crumb_parts.append('<span class="sep">/</span><span>{}</span>'.format(html.escape(group_label)))
    crumb_parts.append('<span class="sep">/</span><span class="cur">{}</span>'.format(html.escape(page["title"])))
    crumbs = "".join(crumb_parts)

    sidebar_html = render_sidebar(manifest, route, prefix)
    toc_html = render_toc(toc)
    pager_html = render_pager(flat, route)
    title_escaped = html.escape(page["title"])
    desc_escaped = html.escape(page["desc"], quote=True)
    no_toc_class = " no-toc" if not toc else ""
    total = sum(len(g["items"]) for g in manifest)

    return """<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{title} · PCL-JE 文档</title>
<meta name="description" content="{desc}" />
<meta property="og:title" content="{title} · PCL-JE 文档" />
<meta property="og:description" content="{desc}" />
<meta property="og:type" content="article" />
<link rel="icon" href="{favicon}" />
<script>document.documentElement.classList.add("js");</script>
<link rel="stylesheet" href="{prefix}assets/docs.css" />
<link rel="stylesheet" href="{prefix}assets/pygments.css" />
</head>
<body class="doc-body{no_toc}">

<header class="doc-topbar">
  <button class="tb-btn" id="sidebarToggle" type="button" aria-label="打开文档目录">{icon_menu}</button>
  <a class="doc-brand" href="{promo_href}">
    <span class="mark">P</span>
    <span>PCL-JE <small>· 文档</small></span>
  </a>
  <nav class="doc-crumbs" aria-label="面包屑">{crumbs}</nav>
  <span class="spacer"></span>
  <div class="actions">
    <a class="tb-btn" href="{github_edit}" target="_blank" rel="noopener" title="在 GitHub 上编辑此页">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.7.5.5 5.7.5 12c0 5 3.3 9.3 7.8 10.8.6.1.8-.2.8-.6v-2c-3.2.7-3.8-1.5-3.8-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.2-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17.6 4.7 18.6 5 18.6 5c.6 1.6.2 2.8.1 3.1.8.9 1.2 1.9 1.2 3.2 0 4.5-2.7 5.5-5.3 5.8.4.4.8 1.1.8 2.2v3.3c0 .4.2.7.8.6 4.5-1.5 7.8-5.8 7.8-10.8C23.5 5.7 18.3.5 12 .5z"/></svg>
      <span class="label">GitHub 编辑</span>
    </a>
    <a class="tb-btn" href="{md_href}" title="查看 Markdown 源文件">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h9l5 5v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M14 4v5h5"/></svg>
      <span class="label">Markdown 原文</span>
    </a>
    <button class="tb-btn" id="docThemeToggle" type="button" aria-label="切换明暗主题" title="切换主题">{icon_sun}{icon_moon}</button>
  </div>
</header>

<div class="doc-shell">
  <aside class="doc-sidebar" id="docSidebar" aria-label="文档目录">
    <div class="sidebar-head">
      <span class="title">文档目录</span>
      <span class="count">{total} 篇</span>
      <button id="sidebarCollapse" type="button" title="折叠侧栏" aria-label="折叠侧栏">&#171;</button>
    </div>
    <div class="sidebar-search">
      {icon_search}
      <input id="docSearch" type="search" placeholder="搜索文档（按 / 聚焦）" autocomplete="off" />
      <button class="clear-btn" id="docSearchClear" type="button" aria-label="清空搜索">&#215;</button>
    </div>
    <nav class="doc-nav" id="docNav">
{sidebar}
      <p class="nav-empty">没有匹配的文档</p>
    </nav>
    <div class="sidebar-foot">
      共 {total} 篇 · 同步于 {synced_at}<br />
      <a href="{repo_url}" target="_blank" rel="noopener">PCL-Java-Edition ↗</a>
    </div>
  </aside>
  <button class="doc-sidebar-stub" id="sidebarStub" type="button" title="展开侧栏" aria-label="展开侧栏">&#187;</button>

  <main class="doc-main">
    <article class="doc-article">
{content}
    </article>
    <nav class="doc-pager" aria-label="上一篇 / 下一篇">{pager}</nav>
    <footer class="doc-footer">
      <span>源文件：<a href="{github_blob}" target="_blank" rel="noopener">{source}</a></span>
      <span><a href="{docs_index_href}">文档首页</a> · <a href="{promo_href}">PCL-JE</a> · <a href="{main_site_href}">主站</a></span>
    </footer>
  </main>

  <aside class="doc-toc" aria-label="本页目录">
    <p class="toc-title">本页目录</p>
    {toc}
  </aside>
</div>

<script src="{prefix}assets/docs.js"></script>
</body>
</html>
""".format(
        title=title_escaped,
        desc=desc_escaped,
        favicon=FAVICON,
        prefix=prefix,
        no_toc=no_toc_class,
        icon_menu=ICON_MENU,
        icon_search=ICON_SEARCH,
        icon_sun=ICON_SUN,
        icon_moon=ICON_MOON,
        promo_href=html.escape(promo_href, quote=True),
        docs_index_href=html.escape(docs_index_href, quote=True),
        crumbs=crumbs,
        github_edit=html.escape(github_edit, quote=True),
        github_blob=html.escape(github_blob, quote=True),
        md_href=html.escape(md_href, quote=True),
        total=total,
        sidebar=sidebar_html,
        synced_at=html.escape(synced_at),
        repo_url=html.escape(cfg["repo_url"], quote=True),
        content=rendered_html,
        pager=pager_html,
        source=html.escape("doc/" + page["rel"]),
        main_site_href=html.escape(main_site_href, quote=True),
        toc=toc_html,
    )


# ----------------------------------------------------------------------------
# 链接校验
# ----------------------------------------------------------------------------

_HREF_RE = re.compile(r'(?:href|src)="([^"]+)"')


def validate_links(outputs: dict, route_ids: dict, section_dir: str) -> list:
    problems = []
    doc_prefix = section_dir + "/docs/"
    pages = {k: v for k, v in outputs.items() if k.startswith(doc_prefix) and k.endswith(".html")}
    route_to_path = {k[len(doc_prefix):]: k for k in pages}
    for route, rel_path in sorted(route_to_path.items()):
        text = outputs[rel_path].decode("utf-8", errors="replace")
        cur_dir = posixpath.dirname(route) or "."
        for m in _HREF_RE.finditer(text):
            href = html.unescape(m.group(1))
            if not href or re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", href) or href.startswith("//"):
                continue
            path, sep, frag = href.partition("#")
            if not path:
                if frag and unquote(frag) not in route_ids.get(route, set()):
                    problems.append("{}: 锚点不存在 #{}".format(route, frag))
                continue
            target = posixpath.normpath(posixpath.join(cur_dir, path))
            target_key = posixpath.normpath(doc_prefix + target)
            exists = (target_key in outputs) or (SITE_ROOT / target_key).is_file()
            if not exists:
                problems.append("{}: 链接目标不存在 {}".format(route, href))
                continue
            if frag and target.endswith(".html") and target in route_ids:
                if unquote(frag) not in route_ids[target]:
                    problems.append("{}: 目标锚点不存在 {}#{}".format(route, target, frag))
    return problems


# ----------------------------------------------------------------------------
# git
# ----------------------------------------------------------------------------

def run_git(args: list, check: bool = True) -> subprocess.CompletedProcess:
    cmd = ["git", "-C", str(SITE_ROOT)] + args
    creationflags = 0x08000000 if os.name == "nt" else 0
    return subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        creationflags=creationflags,
        check=check,
    )


def git_snapshot(cfg: dict) -> str:
    try:
        creationflags = 0x08000000 if os.name == "nt" else 0
        proc = subprocess.run(
            ["git", "-C", cfg["doc_repo_dir"], "rev-parse", "--short", "HEAD"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            creationflags=creationflags,
        )
        if proc.returncode == 0:
            return proc.stdout.strip()
    except Exception:
        pass
    return "unknown"


def commit_and_push(cfg: dict, source_commit: str, page_count: int, push: bool) -> bool:
    section = cfg["section_dir"]
    add = run_git(["add", "--", section], check=False)
    if add.returncode != 0:
        log("git add 失败：{}".format((add.stderr or add.stdout).strip()), "ERROR")
        return False
    status = run_git(["status", "--porcelain", "--", section], check=False)
    changed_lines = [ln for ln in (status.stdout or "").splitlines() if ln.strip()]
    if not changed_lines:
        log("pcl_je/ 无变化，跳过提交", "INFO")
        return False
    message = "docs(pcl_je): sync from PCL-JE@{} ({} 篇, {} 个文件变化)".format(
        source_commit, page_count, len(changed_lines)
    )
    commit = run_git(["commit", "-m", message, "--", section], check=False)
    if commit.returncode != 0:
        log("git commit 失败：{}".format((commit.stderr or commit.stdout).strip()), "ERROR")
        return False
    log("git commit 完成：{}".format(message), "INFO")
    if not push:
        log("--no-push：跳过推送", "INFO")
        return True

    branch = cfg["git_branch"]
    remote = cfg["git_remote"]
    retries = int(cfg.get("push_retries", 3))
    delay = int(cfg.get("push_retry_delay_seconds", 5))
    for attempt in range(1, retries + 1):
        result = run_git(["push", remote, branch], check=False)
        if result.returncode == 0:
            log("git push 成功（第 {} 次尝试）".format(attempt), "INFO")
            return True
        err_text = (result.stderr or result.stdout or "").strip()
        log("git push 失败（第 {}/{} 次）：{}".format(attempt, retries, err_text.replace("\n", " | ")), "WARN")
        dirty = run_git(["status", "--porcelain"], check=False).stdout.strip()
        if dirty:
            log("工作区有未提交改动，放弃自动 rebase", "WARN")
        else:
            run_git(["fetch", remote, branch], check=False)
            rebase = run_git(["rebase", "{}/{}".format(remote, branch)], check=False)
            if rebase.returncode != 0:
                log("rebase 失败，执行 --abort：{}".format((rebase.stderr or "").strip()), "WARN")
                run_git(["rebase", "--abort"], check=False)
        if attempt < retries:
            time.sleep(delay * attempt)
    log("git push 多次失败，保留本地提交，稍后重试", "ERROR")
    return False


# ----------------------------------------------------------------------------
# 主流程
# ----------------------------------------------------------------------------

def compute_doc_hash(pages: list, extra_files: list) -> str:
    h = hashlib.sha256()
    for p in pages:
        h.update(p["rel"].encode("utf-8"))
        h.update(hashlib.sha256(p["md_text"].encode("utf-8")).digest())
    for rel, data in sorted(extra_files):
        h.update(rel.encode("utf-8"))
        h.update(hashlib.sha256(data).digest())
    return h.hexdigest()


def sync(no_git: bool = False, push: bool = True, check_only: bool = False) -> int:
    cfg = load_config()
    doc_dir = Path(cfg["doc_dir"])
    if not doc_dir.is_dir():
        log("doc 目录不存在：{}".format(doc_dir), "ERROR")
        return 2

    state = load_state()
    pages = discover(doc_dir)
    if not pages:
        log("doc 目录下没有 Markdown 文件：{}".format(doc_dir), "WARN")
        return 1

    extra_files = []
    for path in sorted(doc_dir.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(doc_dir).as_posix()
        if rel.startswith(".") or path.suffix.lower() == ".md":
            continue
        extra_files.append((rel, path.read_bytes()))

    doc_hash = compute_doc_hash(pages, extra_files)
    prev_hash = state.get("doc_hash")
    prev_commit = state.get("source_commit", "")
    synced_at = state.get("synced_at") or datetime.now().strftime("%Y-%m-%d")
    source_commit = git_snapshot(cfg) if doc_hash != prev_hash else prev_commit

    if doc_hash != prev_hash:
        synced_at = datetime.now().strftime("%Y-%m-%d")
        state["synced_at"] = synced_at
        state["doc_hash"] = doc_hash
        state["source_commit"] = source_commit
        old_updates = state.get("page_updated", {})
        old_hashes = state.get("page_hashes", {})
        new_updates = {}
        new_hashes = {}
        for p in pages:
            digest = hashlib.sha256(p["md_text"].encode("utf-8")).hexdigest()[:16]
            new_hashes[p["rel"]] = digest
            if old_hashes.get(p["rel"]) == digest and p["rel"] in old_updates:
                new_updates[p["rel"]] = old_updates[p["rel"]]
            else:
                new_updates[p["rel"]] = datetime.fromtimestamp(p["mtime"]).strftime("%Y-%m-%d")
        state["page_updated"] = new_updates
        state["page_hashes"] = new_hashes

    routes = {"README.md": "index.html"}
    for p in pages:
        routes[p["rel"]] = p["route"]
    for rel, _data in extra_files:
        routes[rel] = rel
    for p in pages:
        if p["rel"].lower().endswith("readme.md"):
            d = posixpath.dirname(p["rel"])
            if d:
                routes[d] = p["route"]

    manifest = build_manifest(pages, state, doc_hash, synced_at)
    flat = [item for group in manifest for item in group["items"]]

    md = create_markdown()
    outputs = {}
    route_ids = {}
    missing_links = []

    for p in pages:
        env = {
            "doc_rel": p["rel"],
            "route": p["route"],
            "routes": routes,
            "cfg": cfg,
            "missing_links": [],
        }
        body = md.render(p["md_text"], env)
        body = body.replace("<table>", '<div class="table-wrap"><table>').replace("</table>", "</table></div>")
        ids = env.get("ids", [])
        toc = env.get("toc", [])
        route_ids[p["route"]] = set(ids)
        page_html = render_page(p, body, manifest, flat, toc, ids, cfg, synced_at)
        outputs["{}/docs/{}".format(cfg["section_dir"], p["route"])] = page_html.encode("utf-8")
        outputs["{}/docs/{}".format(cfg["section_dir"], p["rel"])] = p["md_text"].encode("utf-8")
        for doc_rel, href in env.get("missing_links", []):
            missing_links.append((doc_rel, href))

    for rel, data in extra_files:
        outputs["{}/docs/{}".format(cfg["section_dir"], rel)] = data

    outputs["{}/docs/manifest.json".format(cfg["section_dir"])] = (
        json.dumps(
            {
                "project": "PCL-JE",
                "synced_at": synced_at,
                "source_commit": source_commit,
                "doc_hash": doc_hash,
                "page_count": len(pages),
                "groups": manifest,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    ).encode("utf-8")

    outputs["{}/manifest.json".format(cfg["section_dir"])] = (
        json.dumps(
            {
                "project": "PCL-JE",
                "title": "PCL-JE 文档",
                "repo": cfg["repo_url"],
                "docs_entry": "docs/index.html",
                "synced_at": synced_at,
                "source_commit": source_commit,
                "page_count": len(pages),
                "groups": [{"id": g["id"], "label": g["label"], "count": len(g["items"])} for g in manifest],
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    ).encode("utf-8")

    outputs["{}/docs/assets/pygments.css".format(cfg["section_dir"])] = build_pygments_css().encode("utf-8")

    broken = validate_links(outputs, route_ids, cfg["section_dir"])
    for rel, href in missing_links:
        broken.append("{}: 未找到文档内目标 {}".format(rel, href))
    if broken:
        log("链接校验发现 {} 个问题：".format(len(broken)), "WARN")
        for item in broken[:40]:
            log("  - " + item, "WARN")
    else:
        log("链接校验通过：{} 篇文档、{} 个锚点".format(len(pages), sum(len(v) for v in route_ids.values())), "INFO")
    state["broken_links"] = broken[:200]

    if check_only:
        log("--check：校验模式，不写入文件", "INFO")
        return 0

    old_generated = set(state.get("generated", []))
    new_generated = set(outputs.keys())
    changed = []
    for rel, data in sorted(outputs.items()):
        path = SITE_ROOT / rel
        if path.exists() and path.read_bytes() == data:
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        changed.append(rel)
    removed = []
    for rel in sorted(old_generated - new_generated):
        path = SITE_ROOT / rel
        if path.exists():
            path.unlink()
            removed.append(rel)
    docs_root = SITE_ROOT / cfg["section_dir"] / "docs"
    if docs_root.is_dir():
        for d in sorted((p for p in docs_root.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True):
            try:
                if not any(d.iterdir()):
                    d.rmdir()
            except Exception:
                pass
    state["generated"] = sorted(new_generated)
    save_state(state)

    log("同步完成：文档 {} 篇，更新 {} 个文件，删除 {} 个文件".format(len(pages), len(changed), len(removed)), "INFO")

    if no_git:
        log("--no-git：跳过 git 操作", "INFO")
        return 0

    commit_and_push(cfg, source_commit, len(pages), push)
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="同步 PCL-JE 文档到个人网站")
    parser.add_argument("--no-git", action="store_true", help="只写文件，不做 git 提交/推送")
    parser.add_argument("--no-push", action="store_true", help="提交但不推送")
    parser.add_argument("--check", action="store_true", help="只做链接校验，不写文件")
    parser.add_argument("--once", action="store_true", help="同默认行为（给计划任务/CI 用）")
    args = parser.parse_args()

    with SyncLock(LOCK_PATH) as lock:
        if not lock.acquired:
            log("已有同步任务在运行，跳过本次", "WARN")
            return 0
        try:
            return sync(no_git=args.no_git, push=not args.no_push, check_only=args.check)
        except Exception as exc:
            log("同步异常：{}".format(exc), "ERROR")
            log(traceback.format_exc(), "ERROR")
            return 1


if __name__ == "__main__":
    sys.exit(main())
