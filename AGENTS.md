# Workspace Rules (`AGENTS.md`)

## Branching, Pull Requests & Squash-Merge Policy

All changes to `main` MUST arrive via Pull Request using **Squash and merge** with full commit messages preserved:

1. **Never push directly to `main`:** Always work on a topic branch (`feat/...`, `fix/...`, `chore/...`, `docs/...`). Direct pushes to `main` are blocked both locally by `.agents/scripts/pre_push_check.py` and remotely by the GitHub branch ruleset on `main`.
2. **Open a Pull Request:** Push the branch (`git push -u origin <branch>`) and create a PR into `main` with a Conventional Commit title:
   ```powershell
   gh pr create --base main --title "<type>(<scope>): <description>" --body "..."
   ```
3. **Squash and merge (keeping all commit messages):** Merge using:
   ```powershell
   gh pr merge --squash --delete-branch
   ```
   Do **not** pass `--body` to `gh pr merge --squash`, so GitHub uses the repository's `PR_TITLE` + `COMMIT_MESSAGES` default and keeps every individual commit message in the merge commit body.

## Pre-Push Copyright, Provenance & Citation Audit

Because `docs/` is deployed publicly to **GitHub Pages**, every slide graphic and bibliographic citation must pass a provenance and citation check before pushing:

1. **Before running `git push`** (and whenever slide graphics in `docs/assets/slides/` or citations in `docs/index.html` / `docs/references.bib` are added or modified), `.git/hooks/pre-push` automatically runs `python .agents/scripts/pre_push_check.py`, checking only files changed since the remote ref. Run the full audit manually at any time:
   ```powershell
   python .agents/skills/copyright-and-citation-audit/scripts/audit_assets.py
   ```
2. **Activate the `.agents/skills/copyright-and-citation-audit/SKILL.md` skill** if any `RED` or `YELLOW` findings appear, or when evaluating third-party figures/photos for public web publication.
3. **Never run `git push`** when `audit_assets.py` exits with code `1` (`RED` issues present). Resolve missing `README.md` `Source / License` entries, unapproved raster images, or broken `data-cite` keys first.

## Per-Slide Replaceable Asset Folders (`docs/assets/slides/`)

Whenever a slide in `docs/index.html` includes photos, portraits, logos, icons, static illustrations, or photo placeholders, **never** leave inline HTML/SVG placeholder boxes — always create a number-free semantic folder `docs/assets/slides/<slide-slug>/` with real replaceable files so the user can overwrite them in-place without touching HTML or CSS *(dynamic JS-driven charts and interactive widgets remain inline)*:

1. **Formats:** Use `.svg` for icons, logos, and vector graphics; use `.jpg` (or `.png` / `.webp`) for photos and drop-in photo placeholders (generate clean `#f7f2e2` / `#595959` `.jpg` placeholders up front).
2. **HTML wiring:** Reference assets via `<img src="assets/slides/<slide-slug>/...">` (or `<image href="...">`) and declare `data-slide-folder="assets/slides/<slide-slug>"` on the slide's `.stage-step-panel`.
3. **Folder provenance:** Create `docs/assets/slides/<slide-slug>/README.md` with a `File` + `Source / License` table (e.g., `Own Photo`, `Own SVG`, `Nominative Case-Study Logo`).
4. **Master index:** Register the folder in the `Current Slide Folders` table in `docs/assets/slides/README.md`.

## Visual Design System & Component Guidelines

Whenever creating or editing slides, UI components, SVG diagrams, or **design-option previews (`__*-options.html`)**, **activate `.agents/skills/design-guidelines/SKILL.md`** and strictly follow the page's unified design language:

1. **Info Boxes & Diagram Callout Nodes (Arduino Standard):** Every info box (HTML cards/drawers using `.info-box` or `.board-callout-card`, and SVG nodes) MUST use the **interactive Arduino board style** — `#fffbee` (`var(--bg)`) page background fill, `1px solid rgba(89, 89, 89, 0.28)` border, `4px` colored left accent strip (`--c-vib`, `--c-press`, `--c-temp`, etc.), and crisp `2px` radius; hover/active states shift to `#f7f2e2` (`var(--bg-subtle)`) with `#3d3d3d` (`var(--text-strong)`) border. Avoid pastel fills inside boxes.
2. **Buttons & Controls:** Reuse the deck's rectangular monospace `.btn`, `.btn-beamer`, `.btn-pill`, and minimal close buttons (`×` / `✕ Übersicht`).
3. **Folder Tabs:** Reuse the `45°` chamfered folder tabs (`.stage-step-btn`, `.lab-substep-btn`, `.ex-dive-tab`, `.folder-tab`) with seamless `::before` bottom bridge.
4. **Slide Headers & Interactive Hints (Section 01 Standard):** Keep `<h2 class="orig-slide-title">` clean with no inline hint beside it; place `<p class="ex-dive-hint">...</p>` centered directly above `.orig-slide-footer` and toggle `.has-selection` on the slide panel so the hint hides while details are open.
5. **Design Options Rule:** When asked to create multiple visual options, keep every option faithful to these rules (explore layout, flow, and interaction — never break the component style).
6. **Language:** Always use Swiss German orthography (`ss`, never `ß`).
7. **New / Undocumented Elements:** Whenever you add a new UI element or visual pattern to the page that is not yet documented in `design-guidelines`, document its exact style in `.agents/skills/design-guidelines/SKILL.md` and **explicitly tell the user in your reply** that it has been added in that style.

## Reusable In-Slide Deep-Dive Pattern

- **Activate `.agents/skills/in-slide-deep-dive/SKILL.md`** whenever adding interactive drill-down / deep-dive views to a slide in `docs/index.html`, so new slides reuse `docs/case-deep-dive.js`, the chamfered folder-tab UI, active-tab headers, footer citations, and presenter keyboard navigation consistently.

## Synchronized Lecturer Speaker Notes

Whenever slides, deep dives, labs, or live demos in `docs/index.html` are added, modified, simplified, reordered, or removed, keep the printable/tablet lecturer handout in `lecturer/` synchronized:

1. **Activate `.agents/skills/lecturer-notes-sync/SKILL.md`** and update `lecturer/speaker-notes.md` (including moving any trimmed slide prose, bridges, or discussion prompts into speaker notes rather than losing them).
2. **Rebuild and validate** the standalone A4/tablet HTML printout before committing or pushing (checked incrementally on changed files by `.git/hooks/pre-push`, or across the full deck via `--check` / `python .agents/scripts/pre_push_check.py --all`):
   ```powershell
   python lecturer/build_notes.py
   python lecturer/build_notes.py --check
   ```
3. **Never run `git push`** when `build_notes.py --check` exits with code `1` (`RED` missing slide coverage or stale `lecturer/speaker-notes.html`).

## Conventional Commits

Every commit message MUST follow [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) (`<type>(<optional-scope>): <description>`, lowercase after the colon), matching `MEMORY.md`:

- `feat:` new features (e.g., `feat(web): refine Slide 5 extended-tier reveal and unified .btn styling`)
- `fix:` bug fixes
- `docs:` documentation and memory updates
- `chore:` project structure, config, hooks, or build tasks
- `refactor:` code restructuring without behavior changes
