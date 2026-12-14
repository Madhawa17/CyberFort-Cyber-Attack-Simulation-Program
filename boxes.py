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
    # ------------------------------------------------------------------ OFFENSE
    {
        "id": "redoubt",
        "name": "Redoubt",
        "os": "Windows 10",
        "type": "offense",
        "difficulty": "easy",
        "blurb": (
            "A Windows host with something left exposed. Get a foothold from "
            "Kali, then escalate. Two flags to capture."
        ),
        "target_vm": _cfg["target_vm"],
        "target_ip": _cfg["target_ip"],
        "needs_attacker": False,   # you ARE the attacker, from your Kali box
        # Flags planted on the target at spawn. `path` is where the engine
        # writes the random flag string inside the guest; you must reach that
        # file through your exploitation to read it.
        "flags": [
            {
                "id": "user",
                "label": "User flag",
                "points": 50,
                "path": r"C:\Users\%s\Desktop\user.txt" % _cfg["target_user"],
            },
            {
                "id": "root",
                "label": "Root flag",
                "points": 100,
                "path": r"C:\CyberFort\root.txt",
            },
        ],
    },

    # ------------------------------------------------------------------ DEFENSE
    {
        "id": "bulwark",
        "name": "Bulwark",
        "os": "Windows 10",
        "type": "defense",
        "difficulty": "easy",
        "blurb": (
            "Your Windows host comes under an ICMP flood from the range's Kali "
            "box. Spot the source and block it with Windows Firewall before "
            "time runs out."
        ),
        "target_vm": _cfg["target_vm"],
        "target_ip": _cfg["target_ip"],
        "needs_attacker": True,
        "attacker_vm": _cfg["attacker_vm"],
        "attacker_ip": _cfg["attacker_ip"],
        "attack": "icmp_flood",        # -> vm_lab.launch_attack
        "checker": "firewall_block",   # -> vm_lab.check_firewall_block
        "points": 100,
        "objective": "Block the ICMP flood with a Windows Firewall rule",
        "hint": (
            "The flood comes from {attacker_ip}. On the Windows target open an "
            "admin PowerShell, confirm the traffic, then block the source:\n\n"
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
