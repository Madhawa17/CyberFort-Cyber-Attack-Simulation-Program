# CyberFort — Cyber Attack Simulation Program

![CyberFort Range](web/public/assets/hero-range-banner.jpg)

CyberFort is a browser-based **cyber attack simulation platform** — a full cyber
range where students face real attacks against live virtual machines and defend
them from inside the browser, scored on what they actually do.

Its flagship simulation is a live **Denial-of-Service** lab: a student spawns a
Windows 10 target VM, watches a real rate-limited UDP flood hit it over an
isolated host-only network — streamed live into the browser — identifies the
attacker's IP, and blocks it with a Windows Firewall rule. The platform detects
the real block inside the VM and scores it. Every run is recorded to a SQLite
database and surfaced on an operations dashboard.

Around that live engine sits a guided, multi-module curriculum and a library of
attack simulations — DoS defense, phishing, DNS poisoning, malware triage,
SSH brute-force and Active Directory lateral movement — so trainees progress
from theory to hands-on defense across the major attack classes.

> **Everything runs locally and stays local.** The target VM and the attacker
> share a VirtualBox host-only network with no bridged/NAT adapter, so flood
> traffic never leaves the machine. The backend refuses to launch the attack
> if it detects the VM can still reach the internet.

---

## Screenshots

**The live lab — "See the Attack in Action".** The first lesson spawns the real
Bulwark Windows VM; the HUD shows the box state, elapsed time and score while the
isolated lab comes up.

![See the Attack in Action lesson with the live Bulwark HUD](docs/screenshots/01-see-the-attack.png)

**The target's Windows desktop, streamed into the browser** over noVNC — live and
clickable, so the student defends from the machine under attack without leaving the
page.

![The target Windows 10 desktop streamed into the site](docs/screenshots/02-target-desktop.png)

**The in-browser desktop stream connecting** as the isolated lab boots.

![noVNC desktop stream connecting](docs/screenshots/03-live-stream.png)

## What it does

- **Live attack, live defense.** The CyberFort host (this PC) is the attacker:
  it fires a capped UDP flood at the target VM and the student mitigates it from
  the target's own desktop.
- **The Windows desktop, inside the website.** The target's screen is streamed
  into the browser over VNC (TightVNC → websockify → noVNC), so the student sees
  and controls Windows without leaving the page.
- **Real scoring.** A background checker reads the VM's firewall state (via a
  PowerShell transcript) and awards points only when the real block rule for the
  attacker's IP appears.
- **A guided, multi-module course.** A data-driven curriculum (observe, video,
  reading, quiz, hands-on lab, exam, certificate) builds up to the live lab.
- **A persistent operations record.** A SQLite database logs every lab run and
  its event timeline; an **Ops Log** dashboard shows stats, a run history with
  per-session timelines, and a defender leaderboard.

## Attack simulations

CyberFort ships a catalog of attack-and-defend modules across the major threat
classes, each targeting its own virtual machine:

| Module | Target | Type | What the trainee does |
|--------|--------|------|-----------------------|
| **Bulwark** — DoS defense | Windows 10 | Defense | Block a live UDP flood with the Windows Firewall *(flagship live lab)* |
| **Anglerfish** — Phishing | Web / Email | Offense | Spot a spoofed sender and lookalike lure before submitting |
| **Hollowroot** — DNS attacks | Linux / BIND | Defense | Detect cache poisoning and lock the resolver to trusted upstreams |
| **Cindershell** — Malware triage | Windows 10 | Defense | Kill a dropper's process and remove its scheduled task |
| **Bastion Gate** — Brute-force | Ubuntu 22.04 | Defense | Catch an SSH brute-force in the logs and lock down sshd / UFW |
| **Ironclad DC** — AD lateral movement | Windows Server 2019 | Defense | Contain SMB lateral movement and kill a rogue scheduled task |

## Architecture

| Layer        | Tech                                   | Role |
|--------------|----------------------------------------|------|
| Front end    | React 18 + Vite 6                      | Single-page app served from `web/dist` |
| Backend      | Python + Flask + APScheduler           | Lab orchestration, scoring, REST API |
| Database     | SQLite (standard-library `sqlite3`)    | Durable record of every attack run |
| VMs          | VirtualBox (host-only network)         | Windows 10 target ("Bulwark") |
| Streaming    | TightVNC → websockify → noVNC          | Windows desktop in the browser |

The front end polls a flat, camelCase API under `/api/fe/*`, which maps onto the
VM-lab engine in `app.py`. The lab's live state lives in an in-memory `RANGE`
dict; `database.py` adds the durable record alongside it.

## Project layout

```
app.py          Flask app: routes, lab lifecycle, attack + checker logic
vm_lab.py       VirtualBox orchestration (boot, isolation check, attack, VNC bridge)
boxes.py        The attack-box catalog (Bulwark, Anglerfish, Hollowroot, …)
lesson.py       Guided-lesson layer over the defense box
database.py     SQLite persistence: lab_sessions + attack_events, stats, leaderboard
config.py       Environment config (VM names, IPs, timing, credentials via env vars)
web/            React front end (source in web/src, build output in web/dist)
```

## Requirements

- Python 3.10+
- Node.js 18+ (to build the front end)
- Oracle VirtualBox, with a Windows 10 VM on a **host-only** network
- TightVNC on the target VM (no VNC password — safe only because the bridge
  binds to `127.0.0.1` on a host-only network)

## Setup

1. **Backend**

   ```bash
   python -m venv .venv
   .venv\Scripts\activate          # Windows
   pip install -r requirements.txt
   ```

2. **Front end**

   ```bash
   cd web
   npm install
   npm run build                   # outputs to web/dist, served by Flask
   ```

3. **Configure your VM** — set the environment variables `config.py` reads
   (your VM's name, the host-only IPs, and guest credentials for your **own
   disposable lab VM**). Prefer env vars over editing the file:

   ```powershell
   setx CF_TARGET_VM   "windows-10 Clone"
   setx CF_TARGET_USER "your-vm-user"
   setx CF_TARGET_PASS "your-vm-password"
   ```

   > Credentials are read from `CF_*` environment variables only — none are
   > stored in the repo.

## Run

```bash
python app.py
```

Then open **http://127.0.0.1:5000**. Click into the course or spawn the Bulwark
lab, watch the flood hit the live Windows desktop, block the attacker's IP, and
check the **Ops Log** to see the run recorded.

The SQLite file `cyberfort.db` is created and seeded automatically on first run
(it is gitignored — it's a per-machine runtime artifact).

## Safety notes

- The attack is **rate-limited** (~2,000 small packets/sec) on purpose: enough
  to show a clear inbound spike while leaving the desktop usable to defend from.
- The VMs **must** be on a host-only network with no bridged/NAT adapter. The
  backend's isolation check blocks the attack otherwise.
- This is a single-machine lab. The VNC bridge binds to localhost only.
