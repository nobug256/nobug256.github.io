#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PCL-JE 文档监视器

监听 PCL_JE 仓库的 doc/ 目录，变动后去抖并调用 sync_docs.py（渲染 + git commit + push）。
- 启动时先做一次全量同步；
- 优先用 watchfiles（已安装），没有时退化为 2 秒轮询；
- 每 5 分钟检查一次本地是否有未推送的提交，失败时自动补推。

用法：
    python tools/watch_docs.py            # 常驻
    python tools/watch_docs.py --once     # 只同步一次后退出
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
import traceback
from datetime import datetime
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
SITE_ROOT = TOOLS_DIR.parent
CONFIG_PATH = TOOLS_DIR / "config.json"
SYNC_SCRIPT = TOOLS_DIR / "sync_docs.py"
LOG_DIR = TOOLS_DIR / "logs"
LOG_PATH = LOG_DIR / "watch.log"
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0


def log(message: str, level: str = "INFO") -> None:
    line = "[{}] [{}] {}".format(datetime.now().strftime("%Y-%m-%d %H:%M:%S"), level, message)
    try:
        print(line, flush=True)
    except Exception:
        pass
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        with LOG_PATH.open("a", encoding="utf-8") as fp:
            fp.write(line + "\n")
    except Exception:
        pass


def load_config() -> dict:
    with CONFIG_PATH.open("r", encoding="utf-8") as fp:
        return json.load(fp)


def run_sync(tag: str = "") -> int:
    log("开始同步{}".format("（{}）".format(tag) if tag else ""))
    started = time.time()
    try:
        proc = subprocess.run(
            [sys.executable, str(SYNC_SCRIPT), "--once"],
            cwd=str(SITE_ROOT),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            creationflags=NO_WINDOW,
        )
        code = proc.returncode
        output = (proc.stdout or "") + (proc.stderr or "")
        if code != 0:
            log("同步脚本退出码 {}：{}".format(code, output.strip()[-2000:]), "ERROR")
        else:
            log("同步结束，用时 {:.1f}s".format(time.time() - started))
            for line in output.splitlines():
                if "[WARN]" in line or "[ERROR]" in line:
                    log("sync> " + line)
    except Exception as exc:
        log("调用同步脚本失败：{}".format(exc), "ERROR")
        log(traceback.format_exc(), "ERROR")
        code = 1
    return code


def retry_push(cfg: dict) -> None:
    """补推上次 push 失败的本地提交。"""
    try:
        branch = cfg.get("git_branch", "main")
        remote = cfg.get("git_remote", "origin")
        status = subprocess.run(
            ["git", "-C", str(SITE_ROOT), "status", "-sb"],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            creationflags=NO_WINDOW,
        )
        if "ahead" not in (status.stdout or ""):
            return
        log("检测到未推送的本地提交，尝试补推", "INFO")
        proc = subprocess.run(
            ["git", "-C", str(SITE_ROOT), "push", remote, branch],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
            creationflags=NO_WINDOW,
        )
        if proc.returncode == 0:
            log("补推成功", "INFO")
        else:
            log("补推失败：{}".format((proc.stderr or proc.stdout or "").strip()[:500]), "WARN")
    except Exception as exc:
        log("补推异常：{}".format(exc), "WARN")


def snapshot(doc_dir: Path) -> dict:
    snap = {}
    for path in doc_dir.rglob("*"):
        try:
            if path.is_file():
                st = path.stat()
                snap[path.relative_to(doc_dir).as_posix()] = (st.st_size, st.st_mtime_ns)
        except OSError:
            continue
    return snap


def watch_with_watchfiles(doc_dir: Path, cfg: dict) -> None:
    from watchfiles import watch

    debounce_ms = int(float(cfg.get("debounce_seconds", 3)) * 1000)
    log("使用 watchfiles 监听 {}（去抖 {}ms）".format(doc_dir, debounce_ms))
    for changes in watch(str(doc_dir), debounce=debounce_ms, step=50, recursive=True):
        if not changes:
            continue
        log("检测到 {} 处变动".format(len(changes)))
        run_sync("watchfiles")


def watch_with_polling(doc_dir: Path, cfg: dict) -> None:
    interval = 2.0
    debounce = float(cfg.get("debounce_seconds", 3))
    log("使用轮询监听 {}（{}s / 去抖 {}s）".format(doc_dir, interval, debounce))
    last = snapshot(doc_dir)
    pending_since = None
    while True:
        time.sleep(interval)
        current = snapshot(doc_dir)
        if current != last:
            last = current
            pending_since = time.time()
            continue
        if pending_since is not None and time.time() - pending_since >= debounce:
            pending_since = None
            run_sync("polling")


def main() -> int:
    parser = argparse.ArgumentParser(description="监听 PCL-JE doc 目录并自动同步到网站")
    parser.add_argument("--once", action="store_true", help="只同步一次然后退出")
    args = parser.parse_args()

    cfg = load_config()
    doc_dir = Path(cfg["doc_dir"])
    if not doc_dir.is_dir():
        log("doc 目录不存在：{}".format(doc_dir), "ERROR")
        return 2

    if args.once:
        return run_sync("--once")

    log("监视器启动 pid={}，doc_dir={}".format(os_pid(), doc_dir))
    run_sync("启动全量")

    last_push_check = time.time()
    try:
        if _has_watchfiles():
            from watchfiles import watch
            import threading

            debounce_ms = int(float(cfg.get("debounce_seconds", 3)) * 1000)
            log("使用 watchfiles 监听 {}（去抖 {}ms）".format(doc_dir, debounce_ms))
            stop_event = threading.Event()
            while not stop_event.is_set():
                try:
                    for changes in watch(
                        str(doc_dir),
                        debounce=debounce_ms,
                        step=50,
                        recursive=True,
                        rust_timeout=2000,
                        yield_on_timeout=True,
                        stop_event=stop_event,
                    ):
                        if changes:
                            log("检测到 {} 处变动".format(len(changes)))
                            run_sync("watchfiles")
                        if time.time() - last_push_check > 300:
                            last_push_check = time.time()
                            retry_push(cfg)
                except KeyboardInterrupt:
                    raise
                except Exception as exc:
                    log("watchfiles 异常，2 秒后重试：{}".format(exc), "WARN")
                    time.sleep(2)
        else:
            watch_with_polling(doc_dir, cfg)
    except KeyboardInterrupt:
        log("收到中断，监视器退出")
    return 0


def os_pid() -> int:
    try:
        import os
        return os.getpid()
    except Exception:
        return -1


def _has_watchfiles() -> bool:
    try:
        import watchfiles  # noqa: F401
        return True
    except Exception:
        return False


if __name__ == "__main__":
    sys.exit(main())
