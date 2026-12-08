"""Verify fixed 16:9 HTML presentations with headless Chromium and optionally export PDF."""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import socketserver
import sys
import tempfile
import threading
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args) -> None:
        return


def start_static_server(directory: Path) -> tuple[socketserver.TCPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(directory))
    server = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = int(server.server_address[1])
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def launch_browser(pw):
    for channel in ("chrome", "msedge"):
        try:
            return pw.chromium.launch(channel=channel)
        except Exception as exc:
            print(
                f"[verify-deck] Browser channel '{channel}' unavailable ({exc}); trying fallback.",
                file=sys.stderr,
            )
            continue
    print("[verify-deck] Falling back to bundled Playwright Chromium.", file=sys.stderr)
    return pw.chromium.launch()


def inspect_stage_and_slides(
    page, screenshots_dir: Path | None, hide_controls_for_pdf: bool = False
) -> tuple[list[dict], list[Path]]:
    slide_count = page.locator(".slide").count()
    if slide_count == 0:
        raise RuntimeError("No .slide elements found in presentation.")

    override_css = ".reveal, .reveal-scale, .reveal-left, .reveal-blur { transition: none !important; animation: none !important; }"
    if hide_controls_for_pdf:
        override_css += " .deck-controls, .edit-toggle { display: none !important; }"
    page.evaluate(
        """(css) => {
            const style = document.createElement('style');
            style.id = 'verify-capture-overrides';
            style.textContent = css;
            document.head.appendChild(style);
        }""",
        override_css,
    )

    slide_reports: list[dict] = []
    captured_paths: list[Path] = []

    for idx in range(slide_count):
        if idx > 0:
            page.keyboard.press("ArrowRight")
        page.evaluate(
            """(targetIndex) => {
                const slides = Array.from(document.querySelectorAll('.slide'));
                if (!slides[targetIndex]?.classList.contains('active')) {
                    slides.forEach((s, i) => {
                        s.classList.toggle('active', i === targetIndex);
                        s.classList.toggle('visible', i === targetIndex);
                    });
                }
            }""",
            idx,
        )
        page.wait_for_timeout(100)

        diag = page.evaluate(
            """(targetIndex) => {
                const slides = Array.from(document.querySelectorAll('.slide'));
                const slide = slides[targetIndex];
                const stage = document.getElementById('deckStage');
                const stageRect = stage ? stage.getBoundingClientRect() : slide.getBoundingClientRect();
                const inner = slide.querySelector('.slide-inner') || slide;
                const imgs = Array.from(slide.querySelectorAll('img')).map((img) => ({
                    src: img.getAttribute('src'),
                    complete: img.complete,
                    naturalWidth: img.naturalWidth,
                    naturalHeight: img.naturalHeight,
                }));
                const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0);

                let outOfBounds = [];
                for (const el of slide.querySelectorAll('*')) {
                    const style = window.getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
                    const r = el.getBoundingClientRect();
                    if (r.width === 0 || r.height === 0) continue;
                    if (
                        r.left < stageRect.left - 3 ||
                        r.top < stageRect.top - 3 ||
                        r.right > stageRect.right + 3 ||
                        r.bottom > stageRect.bottom + 3
                    ) {
                        outOfBounds.push({
                            tag: el.tagName.toLowerCase(),
                            cls: el.className || '',
                            left: Math.round(r.left - stageRect.left),
                            top: Math.round(r.top - stageRect.top),
                            right: Math.round(r.right - stageRect.left),
                            bottom: Math.round(r.bottom - stageRect.top),
                        });
                    }
                }

                return {
                    slide: targetIndex + 1,
                    scrollWidth: inner.scrollWidth,
                    clientWidth: inner.clientWidth,
                    scrollHeight: inner.scrollHeight,
                    clientHeight: inner.clientHeight,
                    overflowX: inner.scrollWidth > inner.clientWidth + 2,
                    overflowY: inner.scrollHeight > inner.clientHeight + 2,
                    imageCount: imgs.length,
                    brokenImages: brokenImgs,
                    outOfBoundsCount: outOfBounds.length,
                    outOfBoundsSample: outOfBounds.slice(0, 5),
                };
            }""",
            idx,
        )
        slide_reports.append(diag)

        if screenshots_dir is not None:
            out_path = screenshots_dir / f"slide-{idx + 1:02d}.png"
            page.screenshot(path=str(out_path))
            captured_paths.append(out_path)

    return slide_reports, captured_paths


def check_viewport_scaling(page, width: int, height: int, save_path: Path | None = None) -> dict:
    page.set_viewport_size({"width": width, "height": height})
    page.wait_for_timeout(150)
    rect = page.evaluate(
        """() => {
            const stage = document.getElementById('deckStage');
            if (!stage) return null;
            const r = stage.getBoundingClientRect();
            return {
                width: Math.round(r.width * 100) / 100,
                height: Math.round(r.height * 100) / 100,
                ratio: Math.round((r.width / r.height) * 1000) / 1000,
            };
        }"""
    )
    if rect is None:
        raise RuntimeError("Missing #deckStage element in presentation.")
    if save_path is not None:
        page.screenshot(path=str(save_path))
    return {
        "viewport": [width, height],
        "stageRect": rect,
        "ratioValid": abs(rect["ratio"] - (16.0 / 9.0)) < 0.02,
    }


def build_pdf_from_pngs(png_paths: list[Path], pdf_path: Path) -> None:
    pdf_path.parent.mkdir(parents=True, exist_ok=True)
    frames: list[Image.Image] = []
    for path in png_paths:
        with Image.open(path) as img:
            frames.append(img.convert("RGB"))
    first, rest = frames[0], frames[1:]
    first.save(pdf_path, format="PDF", save_all=True, append_images=rest, resolution=150.0)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Render and verify a 1920x1080 HTML presentation and optionally export PDF."
    )
    parser.add_argument("html", help="Path to presentation HTML file.")
    parser.add_argument("--screenshots-dir", help="Directory to save per-slide screenshots.")
    parser.add_argument("--pdf", help="Optional output PDF path.")
    args = parser.parse_args()

    html_path = Path(args.html).resolve()
    if not html_path.is_file():
        raise SystemExit(f"Presentation HTML not found: {html_path}")

    screenshots_dir = Path(args.screenshots_dir).resolve() if args.screenshots_dir else None
    temp_dir: tempfile.TemporaryDirectory[str] | None = None
    if screenshots_dir is not None:
        screenshots_dir.mkdir(parents=True, exist_ok=True)
    elif args.pdf:
        temp_dir = tempfile.TemporaryDirectory(prefix="whiteboard-deck-verify-")
        screenshots_dir = Path(temp_dir.name)

    server, port = start_static_server(html_path.parent)
    url = f"http://127.0.0.1:{port}/{html_path.name}"

    try:
        try:
            with sync_playwright() as pw:
                browser = launch_browser(pw)
                page = browser.new_page(viewport={"width": 1920, "height": 1080})
                page.goto(url, wait_until="networkidle")
                page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
                page.wait_for_timeout(250)

                slide_reports, captured_paths = inspect_stage_and_slides(
                    page, screenshots_dir, hide_controls_for_pdf=bool(args.pdf)
                )

                page.evaluate("() => document.getElementById('verify-capture-overrides')?.remove()")

                # Spot-check responsive 16:9 scaling at 1280x720 and phone 390x844
                page.keyboard.press("Home")
                page.wait_for_timeout(100)
                scale_desktop = check_viewport_scaling(page, 1280, 720)
                mobile_path = (screenshots_dir / "viewport-mobile.png") if screenshots_dir else None
                scale_mobile = check_viewport_scaling(page, 390, 844, mobile_path)

                browser.close()
        finally:
            server.shutdown()
            server.server_close()

        pdf_written = None
        if args.pdf and captured_paths:
            pdf_path = Path(args.pdf).resolve()
            build_pdf_from_pngs(captured_paths, pdf_path)
            pdf_written = str(pdf_path)
    finally:
        if temp_dir is not None:
            temp_dir.cleanup()

    has_issues = any(
        r["overflowX"] or r["overflowY"] or len(r["brokenImages"]) > 0 or r["outOfBoundsCount"] > 0
        for r in slide_reports
    ) or (not scale_desktop["ratioValid"]) or (not scale_mobile["ratioValid"])

    summary = {
        "ok": not has_issues,
        "slideCount": len(slide_reports),
        "pdf": pdf_written,
        "scaleChecks": [scale_desktop, scale_mobile],
        "slides": slide_reports,
    }
    print(json.dumps(summary, indent=2))
    return 1 if has_issues else 0


if __name__ == "__main__":
    raise SystemExit(main())
