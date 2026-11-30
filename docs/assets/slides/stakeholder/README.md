# Slide Assets: Stakeholder-Perspektiven & Zielkonflikte (`stakeholder`)

**Slide Title:** Stakeholder-Perspektiven & Zielkonflikte  
**Slide Tab:** `Stakeholder`  
**HTML Panel Selector:** `data-slide-folder="assets/slides/stakeholder"`

## Graphic-to-Text Mapping

| File | Slide Position / Associated Text | Description | Source / License |
| :--- | :--- | :--- | :--- |
| `sandra-keller.svg` | **Top Station & Drawer** — *«01 · Werksleiterin (Kunde) — Sandra Keller»* | Circular warm-editorial portrait (`1:1`, `#c06038` ring) for the customer plant manager persona. | Own SVG |
| `marco-brunner.svg` | **Bottom-Left Station & Drawer** — *«02 · Field Service (KMU) — Marco Brunner»* | Circular warm-editorial portrait (`1:1`, `#88743e` ring) for the field service dispatcher persona. | Own SVG |
| `thomas-meier.svg` | **Bottom-Right Station & Drawer** — *«03 · Geschäftsführer (KMU) — Thomas Meier»* | Circular warm-editorial portrait (`1:1`, `#2b6f6b` ring) for the SME managing director / P&L owner persona. | Own SVG |
| `deltaco-ft-532.svg` | **Spider Map Center Halo** — *«5-Achsen-Spider-Map Zentrum»* | Tuned compact badge edition (`deltaco-ft-532-badge.svg` from `docs/assets/fan/`) of the Deltaco FT-532 desk fan in Warm Swiss `30°` isometric projection. | Own SVG |

## How to Replace an Asset
1. Keep the exact filenames listed above (`sandra-keller.svg`, `marco-brunner.svg`, `thomas-meier.svg`, `deltaco-ft-532.svg`) and match the framing (`viewBox="-23 -23 46 46"` for portraits, `viewBox="0 0 280 320"` from `docs/assets/fan/` for the fan).
2. Drop the updated `.svg` file into this folder and confirm **"Replace existing file"**.
3. Run `python .agents/skills/copyright-and-citation-audit/scripts/audit_assets.py` before pushing.
