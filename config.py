"""
CyberFort — configuration for the VM-backed lab (Stage 2).

Stage 1 drives throwaway Docker containers. Stage 2 drives your own
VirtualBox VMs on an isolated host-only network:

    Windows target  <--  ICMP flood  --  Kali attacker

Everything the VM lab needs to know about your environment lives here so
app.py / vm_lab.py stay generic. Edit the values in VM_LAB below to match
your machine, then restart app.py.

SAFETY: the VMs named here MUST be on a VirtualBox host-only network with no
bridged/NAT adapter, or the flood traffic can leave your machine. vm_lab.py
refuses to launch the attack if it can still reach the internet (see
assert_isolated), but set the adapters up correctly first — see README.
"""

import os


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


# Full path to VBoxManage.exe. Override with the VBOXMANAGE env var if yours
# lives somewhere else.
VBOXMANAGE = _env(
    "VBOXMANAGE",
    r"C:\Program Files\Oracle\VirtualBox\VBoxManage.exe",
)

VM_LAB = {
    # ---- the two machines -------------------------------------------------
    # Names must match `VBoxManage list vms` exactly (case-sensitive).
    "target_vm": _env("CF_TARGET_VM", "windows-10 Clone"),
    "attacker_vm": _env("CF_ATTACKER_VM", "kali_2"),

    # Static IPs you assigned inside each guest, on the host-only subnet.
    "target_ip": _env("CF_TARGET_IP", "192.168.56.20"),
    "attacker_ip": _env("CF_ATTACKER_IP", "192.168.56.30"),

    # ---- clean-state snapshots -------------------------------------------
    # Taken in README step 1. Stop Lab restores these so every run is fresh.
    # Leave blank ("") to skip restore (then the lab just powers the VMs off).
    "target_snapshot": _env("CF_TARGET_SNAPSHOT", "before-cyberfort"),
    "attacker_snapshot": _env("CF_ATTACKER_SNAPSHOT", "before-cyberfort"),

    # ---- guest credentials, for VBoxManage guestcontrol ------------------
    # These let the orchestrator run the attack inside Kali and read the
    # firewall state inside Windows WITHOUT you typing anything in the VMs.
    # They are credentials for your OWN disposable lab VMs, nothing else.
    # Prefer setting them as env vars over editing this file:
    #     setx CF_ATTACKER_PASS "..."   (then restart the terminal)
    "attacker_user": _env("CF_ATTACKER_USER", "kali"),
    "attacker_pass": _env("CF_ATTACKER_PASS", "kali"),
    "target_user": _env("CF_TARGET_USER", "user"),
    "target_pass": _env("CF_TARGET_PASS", ""),

    # ---- timing (mirrors the Stage 1 container lab) ----------------------
    "attack_delay_seconds": int(_env("CF_ATTACK_DELAY", "120")),
    "attack_duration_seconds": int(_env("CF_ATTACK_DURATION", "90")),
    "lab_time_limit_minutes": int(_env("CF_LAB_LIMIT", "30")),
    "boot_wait_seconds": int(_env("CF_BOOT_WAIT", "60")),
    "checker_poll_seconds": int(_env("CF_POLL", "5")),

    # How we start the VMs: "headless" (no window) or "gui" (shows the VM
    # window so you can watch / use the desktop). "gui" is nicer for a demo.
    "launch_mode": _env("CF_LAUNCH_MODE", "gui"),
}

VM_STAGE = {
    "number": 1,
    "title": "Detect and block the ICMP flood (Windows target)",
    "hint": (
        "In a minute or two your Windows target comes under an ICMP flood "
        "from the Kali box at {attacker_ip}. On the Windows VM open an admin "
        "PowerShell and confirm the flood (e.g. look at Resource Monitor, or "
        "run `Get-NetAdapterStatistics`). Then block the attacker with a "
        "firewall rule:\n\n"
        "    New-NetFirewallRule -DisplayName \"Block attacker\" "
        "-Direction Inbound -RemoteAddress {attacker_ip} -Action Block\n\n"
        "The checker awards the points the moment that block rule exists."
    ),
    "points": 100,
}
