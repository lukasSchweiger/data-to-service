# Slide Assets: Stakeholder-Personas & Value Proposition Profile (`stakeholder`)

**Slide Title:** Stakeholder-Personas: Value Proposition Profile  
**Slide Tab:** `Stakeholder`  
**HTML Panel Selector:** `data-slide-folder="assets/slides/stakeholder"`

## Graphic-to-Text Mapping

| File | Slide Position / Associated Text | Description | Source / License |
| :--- | :--- | :--- | :--- |
| `anna-lage.svg` | **Top Station & Drawer** — *«01 · Werksleiterin (Kunde) — Anna Lage»* | Circular warm-editorial portrait (`1:1`, `#c06038` ring) for the customer plant manager persona (*Anlage*). | Own SVG |
| `walter-oerker.svg` | **Bottom-Left Station & Drawer** — *«02 · Servicetechniker (KMU) — Walter Oerker»* | Circular warm-editorial portrait (`1:1`, `#88743e` ring) for the field service technician persona (*Worker*). | Own SVG |
| `martin-arge.svg` | **Bottom-Right Station & Drawer** — *«03 · Geschäftsführer (KMU) — Martin Arge»* | Circular warm-editorial portrait (`1:1`, `#2b6f6b` ring) for the SME managing director / P&L owner persona (*Marge*). | Own SVG |
| `deltaco-ft-532.svg` | **Spider Map Center Halo** — *«5-Achsen-Spider-Map Zentrum»* | Tuned compact badge edition (`deltaco-ft-532-badge.svg` from `docs/assets/fan/`) of the Deltaco FT-532 desk fan in Warm Swiss `30°` isometric projection. | Own SVG |

## How to Replace an Asset
1. Keep the exact filenames listed above (`anna-lage.svg`, `walter-oerker.svg`, `martin-arge.svg`, `deltaco-ft-532.svg`) and match the framing (`viewBox="-23 -23 46 46"` for portraits, `viewBox="0 0 280 320"` from `docs/assets/fan/` for the fan).
2. Drop the updated `.svg` file into this folder and confirm **"Replace existing file"**.
3. Run `python .agents/skills/copyright-and-citation-audit/scripts/audit_assets.py` before pushing.
