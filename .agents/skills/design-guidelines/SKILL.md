---
name: design-guidelines
description: >-
  Canonical visual design system and UI component guidelines for
  lukasschweiger.github.io/data-to-service (Arduino-style info boxes, buttons,
  chamfered folder tabs, Section 01 hints, color tokens, SVG diagrams, and
  design-option previews). Always activate before creating or editing slides,
  interactive widgets, UI components, or __*-options.html design previews.
---

# Visual Design System & Component Guidelines (`design-guidelines`)

All slides, interactive components, and design-option previews (`__*-options.html`) in this repository follow one unified **warm-cream Swiss-editorial engineering aesthetic** matching the interactive Arduino Nano 33 BLE Sense Rev2 board model (`#fffbee` surface, crisp `1px` borders, `4px` colored left accent bars, zero clutter).

**Mandatory rule for visual options:** Whenever creating `2–3` design options (`__*-options.html`) for the user to choose from, **every option must obey all rules in this skill**. Options explore layout, visual hierarchy, and interaction flow — never deviate from the page's core box, button, tab, hint, or typography language.

---

## 1. Color Tokens & Typography

Defined in `docs/styles.css` (`:root`):
- **Surfaces:** `--bg: #fffbee` (page background & default card/box fill), `--bg-subtle: #f7f2e2` (hover/active surface & secondary bands).
- **Text:** `--text: #595959` (body copy), `--text-strong: #3d3d3d` (headings, active emphasis), `--text-muted: #8a867a` (kickers, hints, metadata).
- **Borders:** `--border: rgba(89, 89, 89, 0.16)`, `--border-strong: rgba(89, 89, 89, 0.35)`.
- **Domain Accents (Okabe-Ito-inspired muted palette):**
  - `--c-vib: #2b6f6b` (Deep teal — Phase 01 / Vibration / Strategy / Advanced)
  - `--c-press: #3d6b99` (Steel blue — Phase 02–04 / Data & ML Pipeline)
  - `--c-temp: #c06038` (Terracotta — Phase 05–06 / Evaluation, Economic Cost, ML(Q) Monitoring & Drift)
  - `--c-mag: #6b5b95` (Slate violet — Electromagnetic / Auxiliary signal)
  - `--c-snd: #88743e` (Warm ochre — Acoustic / Intermediate tier)
- **Fonts:** `Plus Jakarta Sans` (`--font-sans`) for headings/prose; `JetBrains Mono` (`--font-mono`) for tabs, kickers, buttons, hints, numbers, and metadata.
- **Language:** Swiss German orthography (`ss`, never `ß` — e.g. *schliessen*, *fliessen*, *Messgrössen*, *Stösse*).

---

## 2. Info Boxes, Callouts & Diagram Nodes (Arduino Standard — Mandatory)

Whenever an interface element displays structured information inside a box — side drawers (e.g. `#crispCycleDrawer`), sensor/concept cards (`.board-callout-card`), SVG diagram nodes, spotlight details, or summary tiles — **always follow the interactive Arduino board callout pattern**:

- **Rest state = page background (`#fffbee`) + subtle `1px` border + `4px` left color strip + crisp `2px` radius.** No pastel gradient box fills, no dark heavy drop shadows.
- **Hover / Active state = subtle warm surface shift (`#f7f2e2`) + dark border (`#3d3d3d`), keeping the `4px` left accent color.**

### HTML Info Boxes (use `.info-box` or identical tokens)
```css
background: var(--bg); /* #fffbee — matches page */
border: 1px solid rgba(89, 89, 89, 0.28);
border-left: 4px solid var(--info-accent, var(--c-vib));
border-radius: 2px;
```
On `:hover` / `.is-active` (when interactive):
```css
background: var(--bg-subtle); /* #f7f2e2 */
border-color: var(--text-strong); /* #3d3d3d */
border-left-color: var(--info-accent, var(--c-vib));
```

### SVG Callout / Diagram Nodes (e.g. Arduino `.callout-box`, CRISP-DM `.crisp-phase-node`)
1. Outer card `<rect>`: `rx="2"`, `fill="#fffbee"`, `stroke="rgba(89, 89, 89, 0.28)"`, `stroke-width="1"`.
2. Left accent strip `<rect>`: `width="4"`, exact same `y` and `height` as the outer `<rect>`, `rx="1"`, `fill="<domain-accent>"`.
3. Text optically centered `(+2 px)` in the remaining area right of the `4 px` bar.
4. On `:hover` / `.is-selected`: outer `<rect>` shifts to `fill="#f7f2e2"`, `stroke="#3d3d3d"`, `stroke-width="1.75"`.
*(Note: For compact pill badges inside curves like `Monitoring & Drift`, keep a subtle `#fffbee` pill with `1.35 px` accent stroke or the same `rx="2"` + left bar style.)*

---

## 3. Buttons & Interactive Controls

Never invent rounded gradient pills or ad-hoc button styles when an existing deck control applies:
- **Primary / Action Buttons (`.btn`, `.btn-beamer`):** Rectangular (`border-radius: 0`), `font-family: var(--font-mono)`, `background: var(--bg)`, `color: var(--text-strong)`, `border: 1px solid var(--border-strong)`, inverted `#3d3d3d` fill + `#fffbee` text on `:hover` / `.active` (or `--c-vib` fill for active `.btn-beamer.active`).
- **Selector Pills (`.btn-pill`):** Compact rectangular monospace selectors (`border: 1px solid var(--border)`, `#f7f2e2` + `#3d3d3d` on `:hover` / `.active`).
- **Close / Dismiss Controls:** Subtle circular `×` button (`.crisp-close-btn`, `.ch-close-btn`) or `✕ Übersicht` (`.ex-dive-close`) matching the chamfered tab bar.

---

## 4. Folder Tabs & In-Slide Deep Dives

- **Top Deck / Lab Tabs (`.stage-step-btn`, `.lab-substep-btn`, `.ex-dive-tab`, `.folder-tab`):** Bottom-anchored index tabs with a `45°` chamfered top-right corner (`--tab-cut: 10px`) and solid bottom `::before` bridge into the active surface (`--tab-surface`).
- **Circular Avatar Badges in Active Deep-Dive Tabs (`.ex-tab-logo--avatar` + `.ex-tab-label`):** When a full-slide deep dive represents personas instead of company logos, pair a `24×24` circular `.ex-tab-logo--avatar` (`border-radius: 50%`, `object-fit: cover`, `1 px` `--border`, `--bg` fill) beside a stacked `.ex-tab-label` (`<strong class="ex-tab-title">` + `<span class="ex-tab-sub">`).
- Follow `.agents/skills/in-slide-deep-dive/SKILL.md` for overview → folder-tab deep dives.

---

## 5. Slide Headers, Interactive Hints & Footer Citations (Section 01 Standard)

- **Title:** Clean single `<h2 class="orig-slide-title">...</h2>` — do **not** place interactive instruction hints or clutter beside the `<h2>` title.
- **Interactive Prompt:** Use `<p class="ex-dive-hint">...</p>` (`font-family: var(--font-mono); font-size: 0.74rem; text-align: center;`) positioned cleanly centered directly **above** `.orig-slide-footer`. Toggle `.has-selection` or `.is-diving` on the parent `.stage-step-panel` so `.ex-dive-hint` hides automatically when details are open.
- **No Presenter Tips on Slides:** Never place lecturer/presenter usage instructions (such as `← → / Klicker` or Presentation Mode stepping hints) onto student-facing slides; put all presenter cues exclusively in `lecturer/speaker-notes.md`.
- **Citations:** Follow the canonical Section 01 footer source pattern site-wide: always place `data-cite="..."` directly on `<span class="orig-slide-citation" data-cite="..."></span>` inside `.orig-slide-footer` (never nested inside a child `<span>` or prefixed with prose text, so the renderer displays the full `[N] Author. Title...` academic citation button rather than a compact badge). Stack multiple sources inside `<div class="ex-footer-citations"><div class="ex-footer-group">...</div></div>`.

---

## 6. SVG Diagrams, Flow Arrows & Warm Swiss Isometric Style

- Match the editorial warmth (`#fffbee` / `#595959`) — avoid default Microsoft/PowerPoint saturated blues and greys.
- Keep circular process arcs mathematically concentric around a single center (`A r r ...`), use sculpted arrowheads (`M 1.5 2 L 10 6 L 1.5 10 L 3.8 6 Z`), maintain crisp gaps around box borders and pills, and avoid heavy overlapping strokes behind labels.
- **Warm Swiss `30°` Isometric Standard (e.g. Slide 10 `.bc-dilemma-svg`):**
  - Use exact `30°` isometric projection (`cos 30° = 0.8660254`, `sin 30° = 0.5`) rendered back-to-front (painter's order).
  - Shade structural faces strictly with warm cream/parchment tiers: top highlight `#fffbee`, primary top `#f7f2e2`, left-front face `#ebe4d0` / `#e6dec8`, right-front face `#dfd6be` / `#d6ccb1`, and `#3d3d3d` / `#595959` precision strokes (`0.85–1.05 px`, `stroke-linejoin="round"`).
  - Reserve saturated muted accents (`--c-temp: #c06038`, `--c-snd: #b89b52/#88743e`, `--c-vib: #2b6f6b`, `--c-press: #3d6b99`) for semantic cost pillars, fault highlights, sensor chips, or status beacons; use crisp `#3d6b99` dashed wireframe geometry (`stroke-dasharray="4 3"`) for open/unknown problem-space targets.
  - Anchor interactive isometric scenes cleanly above Arduino-styled clickable SVG callout plaques (`.bc-dilemma-plate`: `rx="2"`, `#fffbee`, `1 px` border, `4 px` left accent strip; `:hover`/`.is-selected` shifts to `#f7f2e2` + `#3d3d3d` stroke `1.75 px` and subtle `translateY(-3px)` lift, dimming unselected stages to `opacity: 0.35`).
- **Multi-Profile Spider Map (Hollow Center Halo) & Editorial Persona Portraits (e.g. Slide 11 `.sh-svg`):**
  - Overlay multiple stakeholder profiles simultaneously on a `5`-axis concentric pentagon web (`fill-opacity: 0.09`, `stroke-width: 1.75 px` at rest; `:hover` / `.is-emphasized` rises to `fill-opacity: 0.24`, `stroke-width: 2.75 px` while non-focused profiles fade to `opacity: 0.16`).
  - Keep a `#fffbee` circular center halo (`r = 28 px`, `1 px solid rgba(89, 89, 89, 0.28)`) so radial spokes start outside an inset isometric asset (`deltaco-ft-532.svg`) without overlapping strokes.
  - Pair each persona with a `46×46` circular editorial `.svg` portrait (`#f7f2e2` fill + `1.6 px` domain-accent ring) inside `.sh-node` Arduino plaques stored under `docs/assets/slides/<slide-slug>/`.
- **Synchronized Visual Comparison Matrix (e.g. Slide 14 `.du-sampling-matrix`):**
  - Align `3` architectures across synchronized visual rows (`SIGNAL` / `NETZ`) using CSS Grid (`clamp(54px, 4.8vw, 76px) repeat(3, minmax(0, 1fr))`), collapsing cleanly to `1fr` below `860 px` with `.du-m-corner, .du-m-rowlabel` hidden.
  - Use vertical rotated monospace row labels (`.du-m-rowlabel`, `writing-mode: vertical-rl; transform: rotate(180deg);`, `--bg-subtle` fill, `1 px solid rgba(89, 89, 89, 0.2)` border, `2 px` radius), Arduino-styled `.du-m-head` column headers (`4 px` left `--du-c` strip), and clickable `.du-m-cell` SVG containers (`--bg` fill, `1 px solid rgba(89, 89, 89, 0.24)`, shifting to `--bg-subtle` + `--text-strong` border when focused and dimming non-focused columns via `.is-dimmed { opacity: 0.34; }`).
- **Interactive Diagnostic Sensor Fingerprint Row (e.g. Slide 15 `.du-sensor-card`):**
  - Structure each Arduino `.info-box` sensor card as a clickable `3`-zone horizontal CSS Grid (`minmax(158px, 1.15fr) minmax(108px, 0.95fr) minmax(118px, 0.9fr)`): sensor identity + unit, inline `.du-spark-svg` waveform (`viewBox="0 0 132 34"`), and `.du-z-col` (fault-mapping badges `.du-fault-pill` at rest; `|Z|` meter `.du-z-track` with dashed `3σ` marker at `60%` + timing/character badge `.du-z-tag` when hovered or pinned).
  - Pair with pulsing SVG target halos (`.du-hotspot`, `@keyframes duHotspotPulse`) on the physical hardware asset and hover-preview / click-to-pin linking.
- **Interactive `10×10` Fleet Matrix & Origin-Grouped Schema Bars (Slide 16 `.du-fleet-grid`):**
  - Left panel (`.info-box.du-fleet-wall-card`) renders an interactive `10×10` SVG asset grid (`#duFleetWallSvg`, `viewBox="0 0 440 278"`) where every cell displays a reusable `#duVentGlyph` ventilator symbol centered (calm/status fill) or left-aligned alongside a compact monospace state badge (`F`, `W`, `NaN`, `+3d`, `01`), plus an embedded `10⁶×` scale bar (`press` vs. `vib`) in `telemetry` mode and a read-only `.du-fleet-sample-strip` below showing one representative row.
  - Right column (`.du-fleet-right`) groups the schema table buttons (`.info-box.du-fleet-tbl-btn`, `4 px` `--du-c` left accent strip, hover-preview + click-to-pin) under `.du-fleet-group-hdr` origin banners (`SENSORIK · AUTOMATISCH` vs. `MENSCH · MANUELL`), each displaying table name/count, concise schema columns (`.du-fleet-cols`), and a framed monospace `.du-fleet-role-pill`.
- **Visual-First Interactive Stage & Comparison Matrices for Section 04 (Slides 17–20 `.ml-split2-grid`, `.ml-split-matrix`, `.ml-ens-matrix`):**
  - Slides `17–18` reuse the Slide 15/16 `2`-column pattern (`.ml-visual-card` SVG canvas + read-only `.du-fleet-sample-strip` left, `4` hover/click `.info-box.ml-opt-card` rows with `--ml-c` accent strips right, zero sliders or Play/Step toolbars).
  - Slide `19` (`2` columns: `Random Split` vs. `Chronologisch + Gap` × `Zeitachse` / `Resultat`) reuses Slide 14's `.du-m-rowlabel` + `.du-m-head` + `.du-m-cell` spotlight matrix (`.is-focused` / `.is-dimmed`); Slide `20` uses a **Single-Layer 5-Step Comparison Stage** (`.ml-b1-wrap`: dynamic `<h2>` step title + `5` chamfered `.folder-tab` tabs seamlessly bridged into `.ml-b1-folder-body`, `3` clickable Arduino `.info-box.ml-b1-col-card` columns, clean `.du-fleet-sample-strip` takeaway, wired to Presentation-Mode `_revealCtrl` clicker stepping).
- **Score-Distribution Threshold Stage & Formula-Spotlight 2×2 Matrix (Slide 21 `.cm-split-grid`):**
  - Displays the full `2`-column `.ml-split2-grid` immediately in Normal Mode for student self-study; inside **Presentation Mode (`body.is-beamer-mode`)**, starts in **Step 0** (`:not(.is-cm-expanded)`) showing only the centered, airy `2×2` Arduino Confusion Matrix (`TP/FN/FP/TN` with full names and plain-language labels) wired to `_revealCtrl` (`0 → 1`) and click-to-expand.
  - On **Step 1** (`.is-cm-expanded`), expands into a `2`-column `.ml-split2-grid` pairing the left `.info-box.ml-visual-card` (`2`-lane frameless SVG `#evCmScoreSvg` on `#f7f2e2` *Ruhe* vs. `#fffbee` *Alarm* with draggable vertical terracotta dashed threshold line `τ`, borderless `.cm-slider-clean` track, and `.ml-pill-group` presets) with the right compact `2×2` Arduino matrix (typographic borderless `.cm-axis-top` / rotated `.cm-axis-left`, `4` `.cm-cell` cards with `4 px` left accent strips) above `4` `.info-box.info-box--interactive.cm-kpi` formula-spotlight buttons (solid `#f7f2e2` + `#3d3d3d` border on numerator-share cells, dashed border on remaining denominator cells, dimming unused cells without text badge replacement).
- **Pareto-Front & Iso-Cost Service Cost Matrix (Slide 22 `.ec-split`):**
  - Sister `2`-column layout to Slide 21: left `.info-box.ml-visual-card.ec-visual-card` hosts Service-Tier `.ml-pill-group` (`Base` / `Intermediate` / `Advanced`), interactive SVG `#evEcParetoSvg` (`FP` vs. `FN` with `#f7f2e2` dominated-region shading, charcoal `#3d3d3d` Pareto front polyline, dashed `#2b6f6b` Iso-Cost tangent line, clickable `τ` points, and `F1-Opt` / `★ CHF-Opt` callouts), plus `.cm-slider-clean`.
  - Right `.ec-right` pairs a `2×2` Arduino CHF Cost Matrix (`.ec-2x2` / `.ec-cell` with inline rectangular `.ec-step-btn` `−/+` unit-cost steppers on `FN` and `FP`) above `2` `.info-box.ec-kpi` P&L summary cards (`Flotte bei τ` including `ω` pain alleviation + `vs. F1-Optimum`).
- **Live-Drift-Monitor & Quality Gate Stage (Slide 23 `.dr-split`):**
  - Sister `2`-column layout to Slides 21–22: left `.info-box.ml-visual-card.dr-card` hosts `4` milestone `.ml-pill-group` pills (`Jan Go-Live` → `Mai Data Drift` → `Aug Concept Drift` → `Sep Retrain ✓`, wired to Presentation-Mode `_revealCtrl`) above `#evDrSvg` (top: Normal vs. Defect curves shifting around fixed `τ = 0.30` against dashed Go-Live ghost baselines; bottom: `12`-month CHF timeline with terracotta `25k` Quality Gate line and clickable milestone dots).
  - Right `.dr-right` stacks the dynamic `.info-box.dr-gate-card` (status badge + `3` `.dr-mini-kpi` tiles for `PSI`, `Recall (ERP)`, `CHF / Mt.`) above `3` `.info-box.dr-loop-step` closed-loop cards highlighting the active operational phase.
- Verify every new or modified diagram visually in both Normal Mode and Presentation Mode (`P`) at `1280×800` and `1920×1080`.

---

## 7. Evolving the Design System (Undocumented Elements)

Whenever a slide or feature requires a genuinely **new UI element or visual pattern** that is not yet covered in Sections 1–6 above:
1. Build it strictly using the existing palette, borders, typography, and spacing tokens (`--bg`, `--bg-subtle`, `--border`, `--c-*`).
2. **Immediately document the new element** (selectors/structure, colors, borders, hover/active states) inside `.agents/skills/design-guidelines/SKILL.md` so the skill stays complete.
3. **Explicitly inform the user in your response** that this new element was introduced, describe the exact style used, and confirm it has been added to `design-guidelines`.
