#!/usr/bin/env python3
"""Pre-push copyright, provenance, and BibTeX citation audit for docs/."""

from __future__ import annotations

import argparse
import pathlib
import re
import sys
from html.parser import HTMLParser


REPO_ROOT = pathlib.Path(__file__).resolve().parents[4]
DOCS_DIR = REPO_ROOT / "docs"
SLIDES_DIR = DOCS_DIR / "assets" / "slides"
INDEX_HTML = DOCS_DIR / "index.html"
REFERENCES_BIB = DOCS_DIR / "references.bib"
APP_JS = DOCS_DIR / "app.js"

IMAGE_EXTS = {".svg", ".png", ".webp", ".jpg", ".jpeg", ".gif"}
RASTER_EXTS = {".png", ".webp", ".jpg", ".jpeg", ".gif"}

SAFE_RASTER_KEYWORDS = (
    "own photo",
    "own image",
    "own screenshot",
    "own graphic",
    "own svg",
    "cc by",
    "cc-by",
    "cc0",
    "public domain",
    "unsplash",
    "pexels",
    "wikimedia",
    "mit",
    "apache",
    "bildzitat",
    "art. 25",
    "art 25",
)

SAFE_SVG_KEYWORDS = SAFE_RASTER_KEYWORDS + (
    "canva",
    "nominative",
    "custom",
)

WATERMARK_PATTERNS = re.compile(
    r"\b(getty|shutterstock|adobe\s*stock|istock(?:photo)?|alamy|picrights|copytrack|dreamstime|123rf|depositphotos)\b",
    re.IGNORECASE,
)

SVG_SAFE_URL_PREFIXES = (
    "http://www.w3.org/",
    "https://www.w3.org/",
    "http://ns.adobe.com/",
    "http://purl.org/",
    "http://creativecommons.org/",
    "https://creativecommons.org/",
)


def parse_bibtex_keys(bib_text: str) -> set[str]:
    keys: set[str] = set()
    clean_lines = [
        line for line in bib_text.splitlines() if not line.lstrip().startswith("%")
    ]
    clean_text = "\n".join(clean_lines)
    for match in re.finditer(r"@([a-zA-Z]+)\s*[{(]\s*([^,\s]+)\s*,", clean_text):
        entry_type = match.group(1).lower()
        if entry_type in {"comment", "preamble", "string"}:
            continue
        keys.add(match.group(2).strip())
    return keys


def extract_fallback_bibtex(app_js_text: str) -> str:
    match = re.search(r"const\s+FALLBACK_BIBTEX\s*=\s*`([\s\S]*?)`;", app_js_text)
    return match.group(1) if match else ""


class SlidePanelParser(HTMLParser):
    """Parses index.html for data-cite keys, asset paths, and slide panel associations."""

    def __init__(self) -> None:
        super().__init__()
        self.data_cites: list[str] = []
        self.asset_refs: list[str] = []
        self.external_media: list[str] = []
        self.panel_stack: list[dict] = []
        self.div_depth = 0
        self.panels: list[dict] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        tag_l = tag.lower()

        if tag_l == "div":
            self.div_depth += 1
            classes = attr_map.get("class", "").split()
            if "stage-step-panel" in classes:
                panel = {
                    "depth": self.div_depth,
                    "slide_folder": attr_map.get("data-slide-folder", "").strip(),
                    "slide_tab": attr_map.get("data-slide-tab", "").strip(),
                    "cites": [],
                    "asset_folders": set(),
                }
                self.panel_stack.append(panel)
                self.panels.append(panel)

        if "data-cite" in attr_map:
            cite_key = attr_map["data-cite"].strip()
            if cite_key:
                self.data_cites.append(cite_key)
                if self.panel_stack:
                    self.panel_stack[-1]["cites"].append(cite_key)

        if tag_l in {"img", "image", "source", "video"}:
            ref = attr_map.get("src") or attr_map.get("href") or attr_map.get("xlink:href") or ""
            ref = ref.strip()
            if ref.startswith("assets/slides/"):
                self.asset_refs.append(ref)
                parts = ref.split("/")
                if len(parts) >= 4 and self.panel_stack:
                    self.panel_stack[-1]["asset_folders"].add("/".join(parts[:3]))
            elif ref.startswith(("http://", "https://")):
                self.external_media.append(f"<{tag_l}> {ref}")

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "div":
            if self.panel_stack and self.panel_stack[-1]["depth"] == self.div_depth:
                self.panel_stack.pop()
            self.div_depth = max(0, self.div_depth - 1)


def parse_readme_table(readme_text: str) -> tuple[bool, dict[str, str]]:
    """Extracts {filename: source_license} from markdown table in slide README.md."""
    lines = readme_text.splitlines()
    file_col = -1
    license_col = -1
    mapping: dict[str, str] = {}

    for idx, line in enumerate(lines):
        stripped = line.strip()
        if not (stripped.startswith("|") and "|" in stripped[1:]):
            continue
        cells = [c.strip() for c in stripped.strip("|").split("|")]
        if file_col == -1:
            lowered = [c.lower() for c in cells]
            for ci, name in enumerate(lowered):
                if name in {"file", "filename", "image", "asset"}:
                    file_col = ci
                if "source" in name or "license" in name or "provenance" in name:
                    license_col = ci
            continue

        # Skip markdown separator row | :--- | :--- |
        if all(re.fullmatch(r":?-{2,}:?", c.replace(" ", "")) for c in cells if c):
            continue

        if file_col != -1 and file_col < len(cells):
            fname = cells[file_col].strip("`").strip()
            if not fname:
                continue
            license_val = (
                cells[license_col].strip()
                if license_col != -1 and license_col < len(cells)
                else ""
            )
            mapping[fname] = license_val

    has_license_col = license_col != -1
    return has_license_col, mapping


def normalize_rel_path(path_str: str) -> str:
    """Normalize a workspace or CLI path to a repo-relative POSIX string."""
    cleaned = path_str.strip().replace("\\", "/")
    if not cleaned:
        return ""
    candidate = pathlib.Path(cleaned)
    if candidate.is_absolute():
        try:
            return candidate.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
        except ValueError:
            return cleaned
    while cleaned.startswith("./"):
        cleaned = cleaned[2:]
    return cleaned


def audit_single_asset(
    asset: pathlib.Path,
    rel_folder: str,
    mapping: dict[str, str],
    green: list[str],
    yellow: list[str],
    red: list[str],
) -> bool:
    """Validate provenance and technical safety for one asset file. Returns requires_cite."""
    fname = asset.name
    ext = asset.suffix.lower()
    if fname not in mapping:
        red.append(
            f"Undocumented slide graphic: {rel_folder}/{fname} is not listed in {rel_folder}/README.md."
        )
        return False

    lic = mapping[fname].strip()
    if not lic:
        red.append(
            f"Missing Source / License value for {rel_folder}/{fname} in {rel_folder}/README.md."
        )
        return False

    lic_l = lic.lower()
    requires_cite = "bildzitat" in lic_l or "data-cite" in lic_l or "art. 25" in lic_l

    raw_bytes = asset.read_bytes()
    raw_ascii = raw_bytes.decode("utf-8", errors="ignore")

    wm = WATERMARK_PATTERNS.search(raw_ascii)
    if wm:
        red.append(
            f"Stock-agency/watermark metadata ({wm.group(1)}) detected in {rel_folder}/{fname}."
        )
        return requires_cite

    if ext == ".svg":
        svg_no_comments = re.sub(r"<!--[\s\S]*?-->", "", raw_ascii)
        svg_no_meta = re.sub(
            r"<metadata\b[\s\S]*?</metadata>", "", svg_no_comments, flags=re.IGNORECASE
        )
        ref_urls = re.findall(
            r"(?:(?:xlink:)?href|src)\s*=\s*[\"'](https?://[^\"']+)[\"']|url\(\s*[\"']?(https?://[^\"')]+)[\"']?\s*\)",
            svg_no_meta,
            flags=re.IGNORECASE,
        )
        http_urls = [
            u for pair in ref_urls for u in pair if u
            and not any(u.startswith(prefix) for prefix in SVG_SAFE_URL_PREFIXES)
        ]
        if http_urls:
            red.append(
                f"External image/link URL(s) found inside SVG {rel_folder}/{fname}: {', '.join(http_urls[:2])}"
            )
            return requires_cite

        has_embedded_raster = bool(
            re.search(r"data:image/(?:png|jpeg|jpg|webp|gif)", raw_ascii, re.IGNORECASE)
        )
        has_safe_svg_kw = any(kw in lic_l for kw in SAFE_SVG_KEYWORDS)
        if not has_safe_svg_kw:
            red.append(
                f"Unrecognized or missing safe provenance for {rel_folder}/{fname} (Source / License: {lic!r})."
            )
        elif has_embedded_raster:
            yellow.append(
                f"{rel_folder}/{fname} embeds a raster bitmap inside SVG (documented as: {lic}). Verify it contains only Free/custom elements or replace with pure vector SVG."
            )
        else:
            green.append(f"{rel_folder}/{fname} ({lic})")

    elif ext in RASTER_EXTS:
        has_safe_raster_kw = any(kw in lic_l for kw in SAFE_RASTER_KEYWORDS)
        if not has_safe_raster_kw:
            red.append(
                f"Raster graphic {rel_folder}/{fname} lacks an approved public-web license in Source / License ({lic!r}). Use Own Photo, CC BY, CC0, Unsplash, Pexels, Wikimedia, or Bildzitat (Art. 25 URG)."
            )
        else:
            green.append(f"{rel_folder}/{fname} ({lic})")

    return requires_cite


def run_audit(changed_files: list[str] | None = None) -> int:
    green: list[str] = []
    yellow: list[str] = []
    red: list[str] = []

    incremental = changed_files is not None
    changed_set: set[str] = set()
    if changed_files is not None:
        changed_set = {
            norm for p in changed_files if (norm := normalize_rel_path(p))
        }
        script_rel = normalize_rel_path(str(pathlib.Path(__file__)))
        if script_rel in changed_set:
            incremental = False

    check_bib = not incremental or (
        "docs/references.bib" in changed_set or "docs/app.js" in changed_set
    )
    check_html = not incremental or ("docs/index.html" in changed_set)
    slides_index_changed = not incremental or (
        "docs/assets/slides/README.md" in changed_set
    )

    changed_folders_readme: set[str] = set()
    changed_assets_by_folder: dict[str, set[str]] = {}
    deleted_slide_refs: list[str] = []
    if incremental:
        for rel in changed_set:
            if not rel.startswith("docs/assets/slides/"):
                continue
            rest = rel[len("docs/assets/slides/") :]
            parts = rest.split("/")
            if len(parts) < 2:
                continue
            folder_name = parts[0]
            if len(parts) == 2 and parts[1].lower() == "readme.md":
                changed_folders_readme.add(folder_name)
            elif pathlib.Path(parts[-1]).suffix.lower() in IMAGE_EXTS:
                if (REPO_ROOT / rel).is_file():
                    changed_assets_by_folder.setdefault(folder_name, set()).add(parts[-1])
                else:
                    deleted_slide_refs.append(rel[len("docs/") :])

    touched_folders = changed_folders_readme | set(changed_assets_by_folder)

    if incremental and not (
        check_bib
        or check_html
        or slides_index_changed
        or touched_folders
        or deleted_slide_refs
    ):
        print("=== Copyright, Provenance & Citation Audit (incremental) ===")
        print("  [SKIP]   No slide assets, HTML, or citations changed.")
        return 0

    if not INDEX_HTML.exists():
        red.append(f"Missing HTML entrypoint: {INDEX_HTML.relative_to(REPO_ROOT)}")
        html_text = ""
    else:
        html_text = INDEX_HTML.read_text(encoding="utf-8")

    parser = SlidePanelParser()
    parser.feed(html_text)

    if deleted_slide_refs:
        referenced = set(parser.asset_refs)
        for missing_ref in sorted(deleted_slide_refs):
            if missing_ref in referenced:
                red.append(
                    f"Deleted slide asset docs/{missing_ref} is still referenced in docs/index.html."
                )

    # 1. BibTeX & Citation Integrity
    if check_bib or check_html:
        bib_keys: set[str] = set()
        if not REFERENCES_BIB.exists():
            red.append("Missing docs/references.bib bibliography file.")
        else:
            bib_keys = parse_bibtex_keys(REFERENCES_BIB.read_text(encoding="utf-8"))
            if not incremental or check_bib:
                green.append(
                    f"Parsed {len(bib_keys)} BibTeX entry(ies) from docs/references.bib."
                )

        if check_bib:
            if not APP_JS.exists():
                red.append("Missing docs/app.js.")
            else:
                fallback_bib = extract_fallback_bibtex(APP_JS.read_text(encoding="utf-8"))
                fallback_keys = parse_bibtex_keys(fallback_bib)
                missing_in_fallback = sorted(bib_keys - fallback_keys)
                if missing_in_fallback:
                    red.append(
                        "docs/app.js FALLBACK_BIBTEX is out of sync with docs/references.bib; missing keys: "
                        + ", ".join(missing_in_fallback)
                    )
                else:
                    green.append(
                        "docs/app.js FALLBACK_BIBTEX contains all keys from docs/references.bib."
                    )

        unique_cites = sorted(set(parser.data_cites))
        cite_errors = False
        for cite_key in unique_cites:
            if cite_key not in bib_keys:
                cite_errors = True
                red.append(
                    f'Citation data-cite="{cite_key}" in docs/index.html is missing from docs/references.bib.'
                )
            elif not incremental:
                green.append(f'Citation data-cite="{cite_key}" resolves in docs/references.bib.')
        if incremental and unique_cites and not cite_errors:
            green.append(
                f"All {len(unique_cites)} citation data-cite key(s) in docs/index.html resolve in docs/references.bib."
            )

    if check_html:
        for ext in parser.external_media:
            red.append(
                f"External media URL in docs/index.html ({ext}) — store verified assets locally under docs/assets/slides/."
            )

        unique_refs = sorted(set(parser.asset_refs))
        broken_refs = False
        for ref in unique_refs:
            target = DOCS_DIR / ref
            if not target.exists():
                broken_refs = True
                red.append(f"Broken slide asset reference in docs/index.html: docs/{ref}")
        if incremental and unique_refs and not broken_refs:
            green.append(
                f"All {len(unique_refs)} slide asset reference(s) in docs/index.html exist on disk."
            )

    # Map slide_folder -> panel metadata and verify declared data-slide-folder paths exist
    panel_by_folder = {
        p["slide_folder"]: p for p in parser.panels if p["slide_folder"]
    }
    if check_html:
        for folder_ref in panel_by_folder:
            if not (DOCS_DIR / folder_ref).is_dir():
                red.append(
                    f'Missing folder for data-slide-folder="{folder_ref}" in docs/index.html.'
                )

    # 2. Per-Slide Folder Provenance & Copyright Audit
    if check_html or slides_index_changed or touched_folders:
        if not SLIDES_DIR.is_dir():
            red.append("Missing docs/assets/slides/ directory.")
        else:
            slide_folders = sorted(p for p in SLIDES_DIR.iterdir() if p.is_dir())
            folders_to_index = (
                slide_folders
                if (not incremental or slides_index_changed or check_html)
                else [f for f in slide_folders if f.name in touched_folders]
            )

            index_readme = SLIDES_DIR / "README.md"
            index_readme_text = (
                index_readme.read_text(encoding="utf-8") if index_readme.exists() else ""
            )
            if not index_readme.exists():
                red.append("Missing docs/assets/slides/README.md master index.")
            elif folders_to_index:
                missing_from_index = [
                    f"{folder.name}/"
                    for folder in folders_to_index
                    if f"{folder.name}/" not in index_readme_text
                ]
                if missing_from_index:
                    for m in missing_from_index:
                        red.append(
                            f"docs/assets/slides/README.md is missing an index entry for '{m}'."
                        )
                else:
                    green.append(
                        f"Checked {len(folders_to_index)} slide asset folder(s) in docs/assets/slides/README.md."
                        if incremental
                        else f"All {len(slide_folders)} slide asset folder(s) are indexed in docs/assets/slides/README.md."
                    )

            # Verify folder ownership via data-slide-folder and clean cross-slide reuse
            folders_to_wire = (
                slide_folders
                if (not incremental or check_html)
                else [f for f in slide_folders if f.name in touched_folders]
            )
            touched_rel_folders = {
                f"assets/slides/{name}" for name in touched_folders
            }
            wiring_ok = True
            for folder in folders_to_wire:
                rel_folder = folder.relative_to(DOCS_DIR).as_posix()
                if rel_folder not in panel_by_folder:
                    wiring_ok = False
                    red.append(
                        f"Slide asset folder {rel_folder}/ is not claimed by any data-slide-folder attribute in docs/index.html."
                    )

            for panel in parser.panels:
                if not panel["asset_folders"]:
                    continue
                declared = panel["slide_folder"]
                if incremental and not check_html:
                    if (
                        declared not in touched_rel_folders
                        and not (panel["asset_folders"] & touched_rel_folders)
                    ):
                        continue
                label = panel["slide_tab"] or "(unnamed slide)"
                for ref_folder in sorted(panel["asset_folders"]):
                    if ref_folder not in panel_by_folder:
                        wiring_ok = False
                        red.append(
                            f"Slide '{label}' references {ref_folder}/ which is not owned by any data-slide-folder attribute in docs/index.html."
                        )
                if declared and declared not in panel["asset_folders"]:
                    wiring_ok = False
                    red.append(
                        f"Slide '{label}' declares data-slide-folder=\"{declared}\", but does not reference any file inside {declared}/."
                    )

            if folders_to_wire and wiring_ok:
                green.append(
                    f"Checked {len(folders_to_wire)} slide asset folder(s) wired via data-slide-folder."
                    if incremental
                    else f"All {len(slide_folders)} slide asset folder(s) are wired via data-slide-folder and referenced cleanly."
                )

            folders_to_audit_assets = (
                slide_folders
                if not incremental
                else [f for f in slide_folders if f.name in touched_folders]
            )
            for folder in folders_to_audit_assets:
                rel_folder = folder.relative_to(DOCS_DIR).as_posix()
                readme = folder / "README.md"
                all_assets = sorted(
                    f for f in folder.iterdir()
                    if f.is_file() and f.suffix.lower() in IMAGE_EXTS
                )
                audit_readme_fully = (not incremental) or (
                    folder.name in changed_folders_readme
                )
                assets_to_check = (
                    all_assets
                    if audit_readme_fully
                    else [
                        f for f in all_assets
                        if f.name in changed_assets_by_folder.get(folder.name, set())
                    ]
                )

                if not assets_to_check and not audit_readme_fully:
                    continue

                if not readme.exists():
                    red.append(f"{rel_folder}/ is missing README.md provenance table.")
                    continue

                has_license_col, mapping = parse_readme_table(
                    readme.read_text(encoding="utf-8")
                )
                if not has_license_col:
                    red.append(
                        f'{rel_folder}/README.md table is missing a "Source / License" column.'
                    )
                    continue

                requires_cite = False
                for asset in assets_to_check:
                    if audit_single_asset(asset, rel_folder, mapping, green, yellow, red):
                        requires_cite = True

                if audit_readme_fully:
                    for doc_file in sorted(mapping):
                        if not (folder / doc_file).exists():
                            yellow.append(
                                f"{rel_folder}/README.md lists '{doc_file}', which does not exist in the folder."
                            )

                if requires_cite:
                    panel = panel_by_folder.get(rel_folder)
                    if not panel:
                        red.append(
                            f"{rel_folder}/README.md references data-cite/Bildzitat, but no panel in docs/index.html has data-slide-folder=\"{rel_folder}\"."
                        )
                    elif not panel["cites"]:
                        red.append(
                            f"Slide '{panel['slide_tab'] or rel_folder}' requires a data-cite=\"...\" citation in docs/index.html per {rel_folder}/README.md."
                        )
                    else:
                        green.append(
                            f"{rel_folder}/ citation requirement satisfied via data-cite=\"{', '.join(panel['cites'])}\"."
                        )

    header = (
        "=== Copyright, Provenance & Citation Audit (incremental) ==="
        if incremental
        else "=== Copyright, Provenance & Citation Audit ==="
    )
    print(header)
    for item in green:
        print(f"  [GREEN]  {item}")
    for item in yellow:
        print(f"  [YELLOW] {item}")
    for item in red:
        print(f"  [RED]    {item}")
    print(f"Summary: GREEN={len(green)}, YELLOW={len(yellow)}, RED={len(red)}")

    return 1 if red else 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Audit slide assets, provenance tables, and BibTeX citations in docs/."
    )
    parser.add_argument(
        "--changed-files",
        nargs="*",
        default=None,
        help="Optional repo-relative changed file paths for incremental pre-push auditing.",
    )
    args = parser.parse_args()
    return run_audit(changed_files=args.changed_files)


if __name__ == "__main__":
    sys.exit(main())
