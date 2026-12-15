"""
CyberFort — VM lab orchestrator (Stage 2).

Drives two VirtualBox VMs through VBoxManage to recreate the Stage 1 exercise
on *real* machines instead of containers:

    * attacker VM (Kali) floods the target with ICMP for a fixed time
    * student blocks it with a Windows Firewall rule on the target VM
    * a checker reads the target's firewall and awards points when the block
      appears
    * Stop Lab powers both VMs off and restores their clean snapshots

All guest commands go through `VBoxManage guestcontrol`, so the only thing
running on the host is VBoxManage itself — no SSH server or extra agent needed.

The attack is fired ONLY after assert_isolated() confirms neither VM has a
bridged or NAT adapter, so the flood cannot leave your machine.
"""

import base64
import ntpath
import os
import re
import secrets
import subprocess
import sys
import time

from config import VBOXMANAGE, VM_LAB

# Adapter types that would let traffic off the isolated lab network.
_UNSAFE_NICS = {"bridged", "nat", "natnetwork"}


class VMError(RuntimeError):
    pass


class NotIsolatedError(VMError):
    """Raised instead of launching an attack when a VM can still reach out."""


# ---------------------------------------------------------------------------
# Low-level VBoxManage wrappers
# ---------------------------------------------------------------------------

def _vbox(*args: str, timeout: int = 60) -> subprocess.CompletedProcess:
    """Run VBoxManage with the given args. Never raises — on a non-zero exit
    or a timeout, callers inspect returncode/stderr themselves. (guestcontrol
    can hang when no user is logged into the guest, so a timeout must not crash
    the orchestrator.)"""
    try:
        return subprocess.run(
            [VBOXMANAGE, *args],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        return subprocess.CompletedProcess(
            args=[VBOXMANAGE, *args], returncode=124,
            stdout="", stderr=f"VBoxManage timed out after {timeout}s",
        )


def _vbox_ok(*args: str, timeout: int = 60) -> str:
    proc = _vbox(*args, timeout=timeout)
    if proc.returncode != 0:
        raise VMError(
            f"VBoxManage {' '.join(args)} failed ({proc.returncode}): "
            f"{proc.stderr.strip() or proc.stdout.strip()}"
        )
    return proc.stdout


def vm_exists(vm: str) -> bool:
    out = _vbox("list", "vms").stdout
    return f'"{vm}"' in out


def vm_state(vm: str) -> str:
    """Returns the raw VMState string, e.g. 'running', 'poweroff', 'saved'."""
    proc = _vbox("showvminfo", vm, "--machinereadable")
    for line in proc.stdout.splitlines():
        if line.startswith("VMState="):
            return line.split("=", 1)[1].strip().strip('"')
    return "unknown"


# ---------------------------------------------------------------------------
# Safety: refuse to attack a VM that can reach the outside world
# ---------------------------------------------------------------------------

def nic_modes(vm: str) -> list[str]:
    """Every configured NIC mode for the VM, lower-cased (e.g. ['hostonly'])."""
    proc = _vbox("showvminfo", vm, "--machinereadable")
    modes = []
    for line in proc.stdout.splitlines():
        # lines look like:  nic1="hostonly"
        if line.startswith("nic") and "=" in line:
            key, val = line.split("=", 1)
            if key[3:].isdigit():
                val = val.strip().strip('"').lower()
                if val and val != "none":
                    modes.append(val)
    return modes


def assert_isolated(vm: str) -> None:
    """Raise NotIsolatedError if the VM has any adapter that could carry the
    flood off the host-only network. This is the hard safety gate — the attack
    is never launched unless both VMs pass it."""
    bad = [m for m in nic_modes(vm) if m in _UNSAFE_NICS]
    if bad:
        raise NotIsolatedError(
            f"VM '{vm}' has non-isolated network adapter(s): {', '.join(bad)}. "
            f"Switch it to a host-only (or internal) network before running "
            f"the lab — see README. Refusing to launch the attack."
        )


# ---------------------------------------------------------------------------
# Power control
# ---------------------------------------------------------------------------

def start_vm(vm: str, mode: str = "gui") -> None:
    if vm_state(vm) == "running":
        return
    _vbox_ok("startvm", vm, "--type", mode, timeout=120)


def poweroff_vm(vm: str) -> None:
    if vm_state(vm) in ("poweroff", "aborted", "saved"):
        return
    _vbox("controlvm", vm, "poweroff", timeout=60)
    # give VirtualBox a moment to release the lock before any restore
    for _ in range(20):
        if vm_state(vm) == "poweroff":
            return
        time.sleep(1)


def restore_snapshot(vm: str, snapshot: str) -> None:
    if not snapshot:
        return
    proc = _vbox("snapshot", vm, "restore", snapshot, timeout=120)
    if proc.returncode != 0:
        # not fatal — a missing snapshot shouldn't crash teardown
        print(f"[vm_lab] restore {vm}/{snapshot}: {proc.stderr.strip()}")


# ---------------------------------------------------------------------------
# Guest command execution (VBoxManage guestcontrol)
# ---------------------------------------------------------------------------

def _guest_run(vm: str, user: str, password: str, exe: str, args: list[str],
               timeout: int = 60) -> subprocess.CompletedProcess:
    cmd = [
        "guestcontrol", vm, "run",
        "--username", user,
        "--password", password,
        "--exe", exe,
        "--",
        exe, *args,
    ]
    return _vbox(*cmd, timeout=timeout)


def wait_for_guest(vm: str, user: str, password: str, is_windows: bool,
                   wait_seconds: int) -> bool:
    """Poll until a trivial guest command succeeds (Guest Additions up and
    credentials accepted) or we run out of time."""
    if is_windows:
        exe, args = r"C:\Windows\System32\cmd.exe", ["/c", "echo", "ok"]
    else:
        exe, args = "/bin/echo", ["ok"]
    deadline = time.time() + wait_seconds
    while time.time() < deadline:
        proc = _guest_run(vm, user, password, exe, args, timeout=20)
        if proc.returncode == 0 and "ok" in proc.stdout:
            return True
        time.sleep(5)
    return False


# ---------------------------------------------------------------------------
# The attack and the checker
# ---------------------------------------------------------------------------

_attack_proc = None  # subprocess.Popen of the currently running flood
_vnc_proc = None     # subprocess.Popen of the websockify VNC bridge


def get_host_only_ip(vm: str):
    """The target's current 192.168.56.x address, read from Guest Additions
    (no credentials needed). Returns None if not reported yet."""
    proc = _vbox("guestproperty", "enumerate", vm, timeout=20)
    best = None
    for line in proc.stdout.splitlines():
        m = re.search(r"GuestInfo/Net/\d+/V4/IP\s*=\s*'(192\.168\.56\.\d+)'", line)
        if m:
            best = m.group(1)
    return best


def _guest_ipconfig_renew(vm: str, user: str, password: str):
    """Force a DHCP renew inside the Windows guest. Needs NO elevation — any
    logged-in user can renew the lease."""
    return _guest_run(
        vm, user, password,
        r"C:\Windows\System32\cmd.exe",
        ["/c", "ipconfig", "/renew"],
        timeout=60,
    )


def ensure_host_only_ip(vm: str, user: str, password: str,
                        wait_seconds: int = 60):
    """The target's current 192.168.56.x address, healing a stale lease.

    After resuming a *saved* snapshot the guest can hold an expired DHCP lease
    and fall back to an APIPA address (169.254.x), which the host cannot reach —
    so VNC and the attack target would be unreachable. get_host_only_ip() only
    matches 192.168.56.x, so a None result here means "no usable address yet".
    In that case we issue one `ipconfig /renew` (no admin required) and keep
    polling until a real host-only address appears or we run out of time."""
    deadline = time.time() + wait_seconds
    renewed = False
    while time.time() < deadline:
        ip = get_host_only_ip(vm)
        if ip:
            return ip
        if not renewed:
            _guest_ipconfig_renew(vm, user, password)
            renewed = True
        time.sleep(3)
    return get_host_only_ip(vm)


def launch_attack(target_ip: str) -> None:
    """Start a timeboxed UDP packet flood from THIS host at target_ip, over the
    host-only network, as a SEPARATE PROCESS (flood.py) so it can never starve
    or crash the web server. There is no attacker VM. The target must pass
    assert_isolated() first, so the flood can never leave the host-only net.
    The flood self-stops after attack_duration_seconds; stop_attack() ends it
    early."""
    global _attack_proc
    assert_isolated(VM_LAB["target_vm"])
    stop_attack()  # end any previous flood first

    cfg = VM_LAB
    flood_py = os.path.join(os.path.dirname(os.path.abspath(__file__)), "flood.py")
    _attack_proc = subprocess.Popen([
        sys.executable, flood_py,
        target_ip, str(cfg["attack_port"]),
        str(cfg["attack_duration_seconds"]),
        str(cfg["attack_rate_pps"]), str(cfg["attack_payload_bytes"]),
    ])


def stop_attack() -> None:
    """Terminate the running flood process, if any."""
    global _attack_proc
    if _attack_proc is not None:
        try:
            if _attack_proc.poll() is None:
                _attack_proc.terminate()
        except Exception:
            pass
        _attack_proc = None


# ---------------------------------------------------------------------------
# In-guest attack monitor: an always-on-top "UNDER ATTACK" widget so the
# student SEES the flood on the target's own desktop, not just as a graph.
# ---------------------------------------------------------------------------

# The widget's window title — also how stop_attack_monitor() finds and kills it.
_MONITOR_TITLE = "CyberFort Intrusion Monitor"

# A self-contained WinForms monitor. It reads the real inbound packet rate from
# the guest's own performance counters (non-elevated) and shows it live, so the
# number on screen is the actual flood, not a fake animation. Launched with
# `guestcontrol start` (fire-and-forget) so it runs on the interactive desktop
# and the orchestrator never blocks on the GUI message loop.
_MONITOR_PS = r'''
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$attacker = "__ATTACKER_IP__"
$form = New-Object System.Windows.Forms.Form
$form.Text = "__MONITOR_TITLE__"
$form.Width = 440; $form.Height = 190
$form.TopMost = $true
$form.StartPosition = "Manual"
$form.Location = New-Object System.Drawing.Point(40,40)
$form.BackColor = [System.Drawing.Color]::FromArgb(25,0,0)
$form.FormBorderStyle = "FixedToolWindow"
$title = New-Object System.Windows.Forms.Label
$title.Text = "UNDER ATTACK"
$title.ForeColor = [System.Drawing.Color]::Red
$title.Font = New-Object System.Drawing.Font("Segoe UI",22,[System.Drawing.FontStyle]::Bold)
$title.AutoSize = $true
$title.Location = New-Object System.Drawing.Point(20,12)
$form.Controls.Add($title)
$src = New-Object System.Windows.Forms.Label
$src.ForeColor = [System.Drawing.Color]::White
$src.Font = New-Object System.Drawing.Font("Consolas",11)
$src.AutoSize = $true
$src.Location = New-Object System.Drawing.Point(22,62)
$src.Text = ("Source: " + $attacker + "  -->  this machine")
$form.Controls.Add($src)
$rate = New-Object System.Windows.Forms.Label
$rate.ForeColor = [System.Drawing.Color]::Yellow
$rate.Font = New-Object System.Drawing.Font("Consolas",15,[System.Drawing.FontStyle]::Bold)
$rate.AutoSize = $true
$rate.Location = New-Object System.Drawing.Point(22,92)
$rate.Text = "Inbound: measuring..."
$form.Controls.Add($rate)
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 1000
$timer.Add_Tick({
  try {
    $c = (Get-Counter "\Network Interface(*)\Packets Received/sec" -ErrorAction SilentlyContinue).CounterSamples
    $pps = [int](($c | Measure-Object -Property CookedValue -Sum).Sum)
    $rate.Text = ("Inbound: " + $pps + " packets/sec")
    if ($pps -gt 500) { $form.BackColor = [System.Drawing.Color]::FromArgb(70,0,0) } else { $form.BackColor = [System.Drawing.Color]::FromArgb(25,0,0) }
  } catch {}
})
$timer.Start()
[System.Windows.Forms.Application]::Run($form)
'''

_POWERSHELL = r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe"


def _guest_start(vm: str, user: str, password: str, exe: str,
                 args: list[str]) -> subprocess.CompletedProcess:
    """Like _guest_run, but uses guestcontrol `start`: the guest process is
    launched on the interactive desktop and we return immediately instead of
    waiting for it to exit. Use this for long-lived GUI processes."""
    cmd = [
        "guestcontrol", vm, "start",
        "--username", user,
        "--password", password,
        "--exe", exe,
        "--",
        exe, *args,
    ]
    return _vbox(*cmd, timeout=40)


def start_attack_monitor(vm: str, user: str, password: str,
                         attacker_ip: str) -> bool:
    """Pop the always-on-top 'UNDER ATTACK' widget on the target's desktop.
    Returns True if the launcher accepted it."""
    script = (_MONITOR_PS
              .replace("__ATTACKER_IP__", attacker_ip)
              .replace("__MONITOR_TITLE__", _MONITOR_TITLE))
    encoded = base64.b64encode(script.encode("utf-16-le")).decode("ascii")
    proc = _guest_start(
        vm, user, password, _POWERSHELL,
        ["-NoProfile", "-WindowStyle", "Hidden", "-EncodedCommand", encoded],
    )
    return proc.returncode == 0


def stop_attack_monitor(vm: str, user: str, password: str) -> None:
    """Close the attack monitor widget by its window title, if it is running."""
    ps = (
        "Get-Process powershell -ErrorAction SilentlyContinue | "
        f"Where-Object {{ $_.MainWindowTitle -eq '{_MONITOR_TITLE}' }} | "
        "Stop-Process -Force -ErrorAction SilentlyContinue"
    )
    encoded = base64.b64encode(ps.encode("utf-16-le")).decode("ascii")
    _guest_run(vm, user, password, _POWERSHELL,
               ["-NoProfile", "-EncodedCommand", encoded], timeout=25)


# ---------------------------------------------------------------------------
# In-browser desktop: websockify bridges the target's VNC to the browser
# ---------------------------------------------------------------------------

def start_vnc_bridge(target_ip: str) -> bool:
    """Start websockify bridging the browser (WebSocket) to the target's VNC
    server (target_ip:vnc_port) and serving the vendored noVNC client, as a
    SEPARATE PROCESS so it can never block the web server. Returns True if the
    bridge process started. The target must be isolated (host-only) — the VNC
    traffic never leaves the host-only net / localhost."""
    global _vnc_proc
    stop_vnc_bridge()
    cfg = VM_LAB
    here = os.path.dirname(os.path.abspath(__file__))
    novnc_dir = os.path.join(here, "novnc")
    listen = f"{cfg['bridge_host']}:{cfg['bridge_port']}"
    target = f"{target_ip}:{cfg['vnc_port']}"
    try:
        _vnc_proc = subprocess.Popen([
            sys.executable, "-m", "websockify",
            "--web", novnc_dir,
            listen, target,
        ])
        return True
    except Exception:
        _vnc_proc = None
        return False


def stop_vnc_bridge() -> None:
    """Terminate the websockify VNC bridge, if any."""
    global _vnc_proc
    if _vnc_proc is not None:
        try:
            if _vnc_proc.poll() is None:
                _vnc_proc.terminate()
        except Exception:
            pass
        _vnc_proc = None


# ---------------------------------------------------------------------------
# Flags (offense boxes): generate a random string and plant it on the target
# ---------------------------------------------------------------------------

def generate_flag() -> str:
    """A fresh, unguessable flag string, e.g. CF{3f9a...}."""
    return "CF{" + secrets.token_hex(16) + "}"


def write_windows_file(path: str, content: str) -> subprocess.CompletedProcess:
    """Write `content` to `path` inside the Windows target via guestcontrol,
    creating the parent directory. Used to plant flag files."""
    cfg = VM_LAB
    parent = ntpath.dirname(path)
    # Single-quote the values for PowerShell; our flags/paths contain no quotes.
    ps = (
        f"$d='{parent}'; if($d){{ New-Item -ItemType Directory -Force -Path $d "
        f"| Out-Null }}; Set-Content -Path '{path}' -Value '{content}' "
        f"-NoNewline -Encoding ascii"
    )
    return _guest_run(
        cfg["target_vm"], cfg["target_user"], cfg["target_pass"],
        r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe",
        ["-NoProfile", "-Command", ps],
        timeout=30,
    )


def plant_flags(box: dict) -> dict:
    """Generate a flag for each flag slot on an offense box and write it onto
    the target. Returns {flag_id: flag_string} so the engine can verify
    submissions against it. Raises VMError if a flag can't be written."""
    planted = {}
    for flag in box["flags"]:
        value = generate_flag()
        proc = write_windows_file(flag["path"], value)
        if proc.returncode != 0:
            raise VMError(
                f"could not plant '{flag['id']}' flag at {flag['path']}: "
                f"{proc.stderr.strip() or proc.stdout.strip()}"
            )
        planted[flag["id"]] = value
    return planted


# Where the in-guest PowerShell transcripts land. Public is world-writable and
# world-readable, so the student's (possibly elevated) shell can write here and
# our non-elevated guestcontrol session can read it back.
_CF_LOG_DIR = r"C:\Users\Public\cf_logs"
_CF_PROFILE_GUEST = r"C:\Users\Public\cf_profile.ps1"
_CF_PROFILE_SRC = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "vm_assets", "cf_profile.ps1"
)


def _guest_copyto(vm: str, user: str, password: str, src: str, dst: str,
                  timeout: int = 60) -> subprocess.CompletedProcess:
    return _vbox(
        "guestcontrol", vm, "copyto",
        "--username", user, "--password", password,
        src, dst, timeout=timeout,
    )


def setup_command_logging() -> bool:
    """Arm command detection for the next student session.

    We cannot read the firewall rule from the host: guestcontrol is non-elevated,
    `Get-NetFirewallRule` returns nothing without elevation, the rule does not
    surface in the registry non-elevated, and disabling UAC is blocked by policy.
    So instead we score *the command the student runs*. To capture it reliably
    (this image does not persist PSReadLine history), we install a per-user
    PowerShell profile that `Start-Transcript`s every session the student opens
    — elevated or not, since an elevated prompt is the same user and loads the
    same profile — into a world-readable folder we can read back non-elevated.

    Called at lab boot. Best-effort: returns True on success, False otherwise
    (the caller logs but does not fail the boot)."""
    cfg = VM_LAB
    vm, user, pw = cfg["target_vm"], cfg["target_user"], cfg["target_pass"]

    # 1) Copy the profile script into the guest (Public is writable non-elevated).
    cp = _guest_copyto(vm, user, pw, _CF_PROFILE_SRC, _CF_PROFILE_GUEST, timeout=40)
    if cp.returncode != 0:
        return False

    # 2) Fresh log dir, allow the profile to run, and install it at the user's
    #    real $PROFILE path (resolved in-guest so OneDrive redirection is handled).
    ps = (
        "$ErrorActionPreference='SilentlyContinue';"
        f"$cf='{_CF_LOG_DIR}';"
        "if(Test-Path $cf){Remove-Item (Join-Path $cf '*') -Recurse -Force};"
        "New-Item -ItemType Directory -Path $cf -Force|Out-Null;"
        "try{Set-ExecutionPolicy -Scope CurrentUser RemoteSigned -Force}catch{};"
        "$p=$PROFILE.CurrentUserAllHosts;$pd=Split-Path $p;"
        "if(!(Test-Path $pd)){New-Item -ItemType Directory -Path $pd -Force|Out-Null};"
        f"Copy-Item '{_CF_PROFILE_GUEST}' $p -Force;'done'"
    )
    encoded = base64.b64encode(ps.encode("utf-16-le")).decode("ascii")
    proc = _guest_run(vm, user, pw, _POWERSHELL,
                      ["-NoProfile", "-EncodedCommand", encoded], timeout=40)
    return proc.returncode == 0 and "done" in (proc.stdout or "")


def check_firewall_block() -> bool:
    """True once the student has run the command that blocks the attacker's IP
    with an inbound firewall rule.

    Detection reads the student's PowerShell session TRANSCRIPTS, armed by
    `setup_command_logging` at lab boot — see that function for why we score the
    command rather than the firewall rule or any network effect. We scan every
    transcript for the taught `New-NetFirewallRule` command (or the netsh
    equivalent), scoped to the attacker IP with a Block action.

    Sent as a Base64 (UTF-16LE) -EncodedCommand so quoting survives guestcontrol
    intact (a plain `-Command` string loses its double quotes in transit).
    `-NoProfile` keeps this very session out of the transcripts it reads."""
    cfg = VM_LAB
    attacker_ip = cfg["attacker_ip"]
    ps = (
        "$ErrorActionPreference='SilentlyContinue';$m=0;"
        f"$d='{_CF_LOG_DIR}';"
        "if(Test-Path $d){foreach($f in Get-ChildItem $d -Filter *.txt){"
        "foreach($l in Get-Content $f.FullName){$t=$l.ToLower();"
        f"if($t.Contains('{attacker_ip}') -and $t.Contains('block') -and "
        "($t.Contains('new-netfirewallrule') -or $t.Contains('netsh'))){$m=1}}}}"
        ";$m"
    )
    encoded = base64.b64encode(ps.encode("utf-16-le")).decode("ascii")
    proc = _guest_run(
        cfg["target_vm"], cfg["target_user"], cfg["target_pass"],
        _POWERSHELL, ["-NoProfile", "-EncodedCommand", encoded], timeout=30,
    )
    if proc.returncode != 0:
        return False
    try:
        return int(proc.stdout.strip() or "0") > 0
    except ValueError:
        return False
