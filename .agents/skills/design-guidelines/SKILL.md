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
- Follow `.agents/skills/in-slide-deep-dive/SKILL.md` for overview → folder-tab deep dives.

---

## 5. Slide Headers, Interactive Hints & Footer Citations (Section 01 Standard)

- **Title:** Clean single `<h2 class="orig-slide-title">...</h2>` — do **not** place interactive instruction hints or clutter beside the `<h2>` title.
- **Interactive Prompt:** Use `<p class="ex-dive-hint">...</p>` (`font-family: var(--font-mono); font-size: 0.74rem; text-align: center;`) positioned cleanly centered directly **above** `.orig-slide-footer`. Toggle `.has-selection` or `.is-diving` on the parent `.stage-step-panel` so `.ex-dive-hint` hides automatically when details are open.
- **Citations:** Place clickable `<span data-cite="..."></span>` elements inside `.orig-slide-footer`.

---

## 6. SVG Diagrams & Flow Arrows

- Match the editorial warmth (`#fffbee` / `#595959`) — avoid default Microsoft/PowerPoint saturated blues and greys.
- Keep circular process arcs mathematically concentric around a single center (`A r r ...`), use sculpted arrowheads (`M 1.5 2 L 10 6 L 1.5 10 L 3.8 6 Z`), maintain crisp gaps around box borders and pills, and avoid heavy overlapping strokes behind labels.
- Verify every new or modified diagram visually in both Normal Mode and Presentation Mode (`P`) at `1280×800` and `1920×1080`.

---

## 7. Evolving the Design System (Undocumented Elements)

Whenever a slide or feature requires a genuinely **new UI element or visual pattern** that is not yet covered in Sections 1–6 above:
1. Build it strictly using the existing palette, borders, typography, and spacing tokens (`--bg`, `--bg-subtle`, `--border`, `--c-*`).
2. **Immediately document the new element** (selectors/structure, colors, borders, hover/active states) inside `.agents/skills/design-guidelines/SKILL.md` so the skill stays complete.
3. **Explicitly inform the user in your response** that this new element was introduced, describe the exact style used, and confirm it has been added to `design-guidelines`.
