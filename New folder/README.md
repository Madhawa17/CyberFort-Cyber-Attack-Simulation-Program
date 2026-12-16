# CyberFort — Coursera Cyber Range & Live VM Operations

Production-ready plain HTML + CSS + vanilla JS front end for **CyberFort**, synthesizing the Coursera 3-pane course player (`cyberfort_coursera_preview.html`) and Academy Range specialization hub (`concepts/edgerunner_coursera_academy_range.html`) with a class-driven DOM wired to Flask's `/api/range/status` polling endpoint.

## File Structure

- `index.html` — Multi-screen prototype prioritizing the **Active Lab (Defense — "Bulwark")** signature view:
  1. **Active Lab · Bulwark (Defense)** — Coursera 3-pane layout: left syllabus + Today's Goal card, center HUD + alert banner + first-class noVNC VM monitor + 6-step guided lesson panel + QA state simulator, and slim right utility rail (Logs / Notes / Files drawer), plus inline Video Briefing and Field Playbook reading stages.
  2. **The Range** — Specialization hero banner with Certification Progress card, syllabus track, and filterable grid of 6 Defense/Offense box cards (`Bulwark`, `Nightjar`, `Bastion Gate`, `Glasshouse`, `Ironclad DC`, `Vaultline`).
  3. **Offense Lab · Nightjar** — Kali attacker live desktop + Objectives & Flags panel with progress bar and flag token submission.
  4. **Stage 1** — Containerized beginner drills with link back to The Range.
  5. **Design System & States** — Color tokens (default `volt` theme + toggleable `cyan` SOC theme), typography, component gallery, and annotated system states.
- `styles/tokens.css` — Design tokens (`volt` and `cyan` themes), spacing scale, tight console radii, typography (`Chakra Petch`, `Inter`, `JetBrains Mono`), and `prefers-reduced-motion` support.
- `styles/components.css` — Class-driven reusable components (kinetic headers, buttons, badges, status chips, HUD tiles, VM monitor + boot/error/stopped overlays, 6-step progress rail, checkpoint input, command block with copy, video slot, flag rows, toast).
- `styles/layout.css` — Responsive grids (3-pane course shell & lab split stack cleanly on narrower viewports).
- `app.js` — Class-driven vanilla JS controller (`window.CyberFortRange.applyRangeStatus(payload)`) that automatically polls `/api/range/status` every 3 seconds when served via HTTP and falls back cleanly to local interactive simulation when opened directly.
- `backend/app.py` — Flask REST API (`/api/range/status`, `/api/range/spawn`, `/api/range/stop`, `/api/range/step`, `/api/range/checkpoint`, `/api/range/mitigate`, `/api/range/flag`, `/api/range/simulate-state`, `/api/boxes`, `/api/stage1`) that also serves `index.html`, `styles/`, `app.js`, and `frontend/public/assets/` when `frontend/dist` is not built.
