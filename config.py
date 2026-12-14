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
    # ---- the target machine ----------------------------------------------
    # The ONLY VM in the lab. Name must match `VBoxManage list vms` exactly.
    "target_vm": _env("CF_TARGET_VM", "windows-10 Clone"),

    # Target IP on the host-only subnet. If the VM takes its address from the
    # host-only DHCP server, the orchestrator auto-discovers it at spawn and
    # this is just the fallback. Pin a static IP inside Windows to make it
    # predictable.
    "target_ip": _env("CF_TARGET_IP", "192.168.56.20"),

    # ---- the attacker = THIS host ----------------------------------------
    # There is no attacker VM. The CyberFort host (this PC) sits on the
    # host-only network and launches the flood itself. This is the IP the
    # student must block with Windows Firewall, and what the checker looks
    # for in the target's firewall rules. It's the host-only adapter's IP.
    "attacker_ip": _env("CF_ATTACKER_IP", "192.168.56.1"),

    # ---- clean-state snapshot --------------------------------------------
    # Stop Lab restores this so every run is fresh. Blank ("") = just power
    # the VM off without restoring.
    "target_snapshot": _env("CF_TARGET_SNAPSHOT", "before-cyberfort"),

    # ---- guest credentials, for VBoxManage guestcontrol ------------------
    # Let the orchestrator read the firewall state inside Windows WITHOUT you
    # typing in the VM. Credentials for your OWN disposable lab VM only.
    # Prefer env vars over editing this file:
    #     setx CF_TARGET_PASS "..."   (then restart the terminal)
    "target_user": _env("CF_TARGET_USER", "user"),
    "target_pass": _env("CF_TARGET_PASS", ""),

    # ---- the attack (UDP packet flood from the host) ---------------------
    # Windows' built-in ping can't flood, so the host floods with UDP packets
    # (no admin, no extra tools). Visible as inbound traffic on the target.
    "attack_port": int(_env("CF_ATTACK_PORT", "80")),
    "attack_threads": int(_env("CF_ATTACK_THREADS", "16")),

    # ---- timing (mirrors the Stage 1 container lab) ----------------------
    "attack_delay_seconds": int(_env("CF_ATTACK_DELAY", "120")),
    "attack_duration_seconds": int(_env("CF_ATTACK_DURATION", "90")),
    "lab_time_limit_minutes": int(_env("CF_LAB_LIMIT", "30")),
    "boot_wait_seconds": int(_env("CF_BOOT_WAIT", "90")),
    "checker_poll_seconds": int(_env("CF_POLL", "5")),

    # How we start the VM: "headless" (no window) or "gui" (shows the desktop,
    # nicer for a demo and lets the student watch the traffic spike).
    "launch_mode": _env("CF_LAUNCH_MODE", "gui"),
}

# The challenge catalog lives in boxes.py — it references the VM names, IPs and
# credentials above, so this file stays the one place to describe your machines.
