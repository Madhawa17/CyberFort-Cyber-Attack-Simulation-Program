# CyberFort — Stage 1 starter project

A minimal, working version of the browser-based cyber range we designed:
student clicks **Start Lab**, gets an isolated target + attacker container
pair, an ICMP flood fires automatically after 2 minutes, and a background
checker detects when the student blocks it with `iptables`.

This is Stage 1 of the 3-stage plan (containers only — no real Windows/Linux
VMs or Guacamole yet). It is meant to be read end to end, extended, and put
on your CV/GitHub with a screenshot or short demo clip.

## Requirements

- **Linux host** (Docker's `internal` networks and `iptables`/`hping3` raw
  sockets behave most reliably on Linux — a cloud VM or a local Ubuntu
  machine, not Windows/macOS Docker Desktop).
- Docker + Docker Compose installed, with your user in the `docker` group
  (or run everything with `sudo`).
- Python 3.10+.

## ⚠ Run this only on a disposable/test machine

This project intentionally builds containers with `NET_ADMIN`/`NET_RAW` and
runs real flood traffic (`hping3`) inside them. The lab network is created
with `internal: true` so it cannot reach the outside internet, but don't run
this on your main machine, a shared server, or anything with real data on it.
A cheap throwaway VM or a spare laptop is the right place for it.

## Setup

```bash
# 1. Build the target and attacker images
docker-compose build

# 2. Install the Python dependencies
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# 3. Run the orchestrator (needs access to the Docker socket)
python app.py
```

Open `http://localhost:5000`, click **Start Lab**.

## What happens when you click Start Lab

1. An isolated Docker network is created for you alone (`internal: true` —
   no outbound internet).
2. A target container (`nginx` + `iptables` + `tcpdump`) and an attacker
   container (`hping3`) start inside that network only.
3. After **2 minutes**, the orchestrator execs
   `timeout 90 hping3 --icmp --flood <target-ip>` into the attacker
   container. The flood self-stops after 90 seconds even if you do nothing.
4. The stage hint (shown in the UI once the stage goes "active") tells you
   to find the attacker's IP from inside the target and block it:
   ```bash
   docker exec -it cf_target_xxxxxxxx bash
   tcpdump -n icmp            # watch the flood, note the source IP
   iptables -A INPUT -s <attacker-ip> -j DROP
   ```
5. A background thread polls the target's `iptables -L INPUT -n` every 5
   seconds. The moment it sees a `DROP` rule matching the attacker's IP, the
   stage flips to **solved**, you get the points, and the UI updates without
   a page reload.
6. The whole lab (both containers + the network) is destroyed automatically
   after 30 minutes, or immediately if you click **Stop Lab**.

## Project layout

```
cyberfort-stage1/
├── app.py                 # the whole orchestrator: API + attack + checker
├── docker-compose.yml     # builds/tags the target and attacker images
├── requirements.txt
├── target/Dockerfile      # the "victim" container
├── attacker/Dockerfile    # the "attacker" container
├── templates/index.html   # the lab UI
└── static/                # style.css + app.js (polls /api/lab/status)
```

## The Range — real VirtualBox VMs, HackTheBox-style

The Range runs challenges on real machines instead of containers, driven
through `VBoxManage`, at `http://localhost:5000/range`. The Stage 1 container
lab is unchanged and still lives at `/`. There are two kinds of **box**:

- **offense** — you break into the Windows target from your Kali box and read
  two flag files planted fresh at spawn (`user.txt`, `root.txt`). You paste the
  flag strings into the portal; it verifies them and marks the box **owned**.
  The *way in* (an exposed share, weak RDP creds, an unpatched service…) is
  something you set up inside the target VM — the engine plants/verifies flags
  and boots/stops the VMs; it does not create the vulnerability for you.
- **defense** — the target comes under a live, timeboxed ICMP flood from the
  range's Kali box; you block the source with Windows Firewall before the timer
  runs out. A checker reads the target's firewall and marks the box **held**.

Add more boxes by appending to `BOXES` in `boxes.py` — the portal and engine
pick them up automatically.

**Files:** `config.py` (your VM names/IPs/credentials — the one place to edit),
`boxes.py` (the catalog), `vm_lab.py` (VBoxManage orchestration + the isolation
safety gate + flag planting), `templates/range.html`, `static/range.js`.

### One-time VM setup (do this with both VMs powered OFF)

1. **Snapshots** so you can undo everything:
   ```powershell
   & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" snapshot "windows-10 Clone" take "before-cyberfort"
   & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" snapshot "kali_2" take "before-cyberfort"
   ```
2. **Isolate both VMs** onto the host-only network (removes internet — this is
   the whole point, and `vm_lab.py` refuses to attack a VM that still has a
   bridged/NAT adapter):
   ```powershell
   & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" modifyvm "windows-10 Clone" --nic1 hostonly --host-only-adapter1 "VirtualBox Host-Only Ethernet Adapter" --nic2 none
   & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" modifyvm "kali_2" --nic1 hostonly --host-only-adapter1 "VirtualBox Host-Only Ethernet Adapter"
   ```
   Also remove the shared `Downloads` folder under each VM's **Settings → Shared Folders**.
3. **Static IPs inside each guest** (host-only subnet is `192.168.56.0/24`):
   - Windows (admin PowerShell): `New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.56.20 -PrefixLength 24`
   - Kali: `sudo ip addr add 192.168.56.30/24 dev eth0`
4. **Guest Additions** must be installed (they already are: Kali 7.0.14,
   Windows 7.2.10) — the orchestrator runs commands inside the guests through
   `guestcontrol`, so no SSH server is needed.

### Credentials

`vm_lab.py` runs the attack inside Kali and reads the firewall inside Windows
using each guest's own login. Set them as environment variables (preferred) or
edit `config.py`:

```powershell
setx CF_ATTACKER_USER "kali"
setx CF_ATTACKER_PASS "your-kali-password"
setx CF_TARGET_USER   "your-windows-username"
setx CF_TARGET_PASS   "your-windows-password"
```

These are logins for your own disposable lab VMs only. The Kali flood needs
root, so the attacker account must be able to `sudo`.

### Run it

```powershell
python app.py
```

Open `http://localhost:5000/range` and pick a box:

- **Redoubt (offense):** the target boots and two flags are planted on it. Get
  in from Kali, read `C:\Users\<user>\Desktop\user.txt` and `C:\CyberFort\root.txt`,
  and paste each `CF{…}` string into the portal to score and **own** the box.
- **Bulwark (defense):** the ICMP flood fires after ~2 minutes; add an inbound
  block rule for `192.168.56.30` on the Windows box to **hold** it:
  ```powershell
  New-NetFirewallRule -DisplayName "Block attacker" -Direction Inbound -RemoteAddress 192.168.56.30 -Action Block
  ```

**Stop & reset box** powers the VMs off and restores the `before-cyberfort`
snapshots, so every run starts clean. A box also auto-stops after 30 minutes.
Only one box runs at a time (the VMs are a shared physical resource).

> Your host has 12 GB RAM; the two VMs are configured for ~6 GB combined. Close
> Docker Desktop and other heavy apps while the VM lab runs.

## Extending this to Stage 2 / Stage 3

The design this came from has more detail on each of these:

- **More stages**: turn `STAGE_1` in `app.py` into a list of stages, each
  with its own `attack`, `checker`, `hint` and `points`, and only mark the
  next stage `"active"` (and reveal its hint) once the previous one is
  `"solved"` — the status-gating logic already in `/api/lab/status` is built
  for exactly this.
- **Real VMs instead of containers**: swap the target container for a KVM/
  Proxmox VM (Linux or Windows), and reach it in the browser through
  Apache Guacamole instead of `docker exec`.
- **Telemetry**: install Sysmon + a Wazuh agent on the target so the attack
  also shows up as a SIEM alert, not just an `iptables` check.
- **Persistence**: replace the in-memory `LABS` dict with a real database
  (SQLite is enough to start) so labs survive an app restart.
- **Auth**: add real student accounts instead of one anonymous lab per
  browser session.

## Known limitations (be upfront about these in interviews)

- `LABS` is an in-memory dict — restarting `app.py` loses all running labs.
- No authentication — anyone who can reach port 5000 can start a lab.
- One stage only; the gating logic is there but there's nothing to gate yet.
- Tested for a single concurrent lab; running several at once works but
  hasn't been load-tested.
