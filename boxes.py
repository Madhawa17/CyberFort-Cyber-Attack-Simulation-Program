"""
CyberFort — box catalog.

A "box" is one challenge in the range. Two types, HackTheBox-style:

  * "offense" — you break into the target VM from Kali and read planted flag
    files (user / root). You submit the flag strings in the portal to score.
    The flags are generated fresh each spawn, so they can't be shared.

  * "defense" — the target comes under a live, timeboxed attack and you must
    mitigate it on the target itself. A checker watches the target and scores
    you when the mitigation appears.

The actual *vulnerability* on an offense box (the way in — an open share, weak
RDP creds, an unpatched service, etc.) is something you set up inside the
target VM; the engine only plants/verifies flags and boots/stops the VMs. Add
boxes by appending to BOXES below — the portal and engine pick them up with no
other changes.

VM names / IPs / credentials come from config.VM_LAB so there's one place to
edit for your environment.
"""

from config import VM_LAB

_cfg = VM_LAB


BOXES = [
    # ------------------------------------------------------------------ DEFENSE
    {
        "id": "bulwark",
        "name": "Bulwark",
        "os": "Windows 10",
        "type": "defense",
        "difficulty": "easy",
        "blurb": (
            "Your Windows host comes under a packet flood from the attacker. "
            "Watch the traffic spike, find the source, and shut it down with a "
            "Windows Firewall rule before time runs out."
        ),
        "target_vm": _cfg["target_vm"],
        "target_ip": _cfg["target_ip"],
        # The attacker is the CyberFort host itself (no attacker VM).
        "attacker_ip": _cfg["attacker_ip"],
        "attack": "host_flood",        # -> vm_lab.launch_attack(target_ip)
        "checker": "firewall_block",   # -> vm_lab.check_firewall_block
        "points": 100,
        "objective": "Block the flood with a Windows Firewall rule",
        "hint": (
            "The flood is coming from {attacker_ip}. On the Windows target, "
            "open Task Manager → Performance → Ethernet to see the "
            "inbound spike, then open an admin PowerShell and block the "
            "source:\n\n"
            "    New-NetFirewallRule -DisplayName \"Block attacker\" "
            "-Direction Inbound -RemoteAddress {attacker_ip} -Action Block\n\n"
            "You score the moment that block rule exists."
        ),
    },
]

BOX_BY_ID = {b["id"]: b for b in BOXES}


def public_view(box: dict) -> dict:
    """The box metadata safe to send to the browser (no flag paths)."""
    return {
        "id": box["id"],
        "name": box["name"],
        "os": box["os"],
        "type": box["type"],
        "difficulty": box["difficulty"],
        "blurb": box["blurb"],
        "total_points": (
            sum(f["points"] for f in box["flags"]) if box["type"] == "offense"
            else box["points"]
        ),
        "flags": (
            [{"id": f["id"], "label": f["label"], "points": f["points"]}
             for f in box["flags"]]
            if box["type"] == "offense" else []
        ),
    }
