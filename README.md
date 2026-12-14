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
lab is unchanged and still lives at `/`.

**The lab is Windows-only.** One VM (the Windows target) is defended; there is
no attacker VM. The **CyberFort host itself** (this PC, on the host-only
network) launches the attack:

- The student spawns the **Bulwark** box → the Windows VM boots.
- A couple of minutes later the host starts a **timeboxed UDP packet flood** at
  the VM. The student sees the inbound traffic spike (Task Manager → Performance
  → Ethernet).
- The student blocks the attacker's IP (`192.168.56.1`, the host) with a Windows
  Firewall rule. A checker reads the target's firewall via `guestcontrol` and
  marks the box **held** the moment that rule exists.
- The flood self-stops after its timebox; **Stop & reset box** powers the VM
  off and restores the clean snapshot.

Add more boxes by appending to `BOXES` in `boxes.py`.

**Files:** `config.py` (your VM name/IP/credentials — the one place to edit),
`boxes.py` (the catalog), `vm_lab.py` (VBoxManage orchestration, the isolation
safety gate, and the host flood), `templates/range.html`, `static/range.js`.

### One-time VM setup (do this with the VM powered OFF)

1. **Isolate the Windows VM** onto the host-only network, then **snapshot it
   while isolated** (order matters — a snapshot taken before isolating reverts
   the VM to NAT on every restore):
   ```powershell
   & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" modifyvm "windows-10 Clone" --nic1 hostonly --host-only-adapter1 "VirtualBox Host-Only Ethernet Adapter" --nic2 none
   & "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe" snapshot "windows-10 Clone" take "before-cyberfort"
   ```
   `vm_lab.py` refuses to launch the flood if the target still has a
   bridged/NAT adapter.
2. **Networking inside Windows:** the host-only network has a DHCP server, so
   the VM gets a `192.168.56.x` address automatically and the orchestrator
   discovers it at spawn. To pin it, set a static IP in an admin PowerShell:
   `New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.56.20 -PrefixLength 24`.
3. **Guest Additions** must be installed in Windows (it is: 7.2.10) — the
   checker reads the firewall through `guestcontrol`.

### Credentials

The orchestrator reads the Windows firewall using the VM's own login. Set it as
environment variables (preferred) or edit `config.py`:

```powershell
setx CF_TARGET_USER "your-windows-username"
setx CF_TARGET_PASS "your-windows-password"
```

A login for your own disposable lab VM only. `setx` only affects new processes,
so start the server from a fresh terminal (or launch it with the vars set).

### Run it

```powershell
python app.py
```

Open `http://localhost:5000/range`, spawn **Bulwark**, wait for the flood, then
on the Windows VM block the attacker in an admin PowerShell:

```powershell
New-NetFirewallRule -DisplayName "Block attacker" -Direction Inbound -RemoteAddress 192.168.56.1 -Action Block
```

The box flips to **held** within a few seconds. A box auto-stops after 30
minutes, and only one runs at a time.

> Your host has 12 GB RAM; the Windows VM uses ~4 GB. Close Docker Desktop and
> other heavy apps while the lab runs.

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
