"""
CyberFort — guided lessons layered over a defense box.

A *lesson* turns a defense box into a Coursera-style, step-by-step exercise:
the student watches the attack, learns what it is, identifies the source, is
taught how to defend, then does it for real — all while the VM stays up the
whole time (the website only switches what it shows, it never tears the lab
down between steps).

A lesson is just data: an ordered list of SEGMENTS. Fill in your own video URLs
and copy for each segment; the engine (app.py) walks the student through them.

Segment types
-------------
  watch      Watch the live attack for a beat. Auto-unlocks "Continue" after
             `seconds`, then the student advances.
  lecture    Teaching: optional `video` (URL embedded in an iframe) + `body_html`
             and an optional `command` to show. Student advances with "Continue".
  checkpoint A question the student must answer (e.g. the attacker's IP). The
             answer is checked on the server and never sent to the browser.
  task       A hands-on step. The student does something on the VM and a
             DETECTOR confirms it; the step auto-completes when the detector
             fires. Scores `points`.
  done       Closing summary.

Detectors
---------
A detector is a function key -> bool that reads real guest state to confirm a
step. Add new ones to DETECTORS and reference them by key from a task segment.
"""

import vm_lab
from config import VM_LAB

_cfg = VM_LAB


# --------------------------------------------------------------------------
# Detectors: key -> callable() -> bool. Each reads real state from the target.
# --------------------------------------------------------------------------

def _detect_firewall_block() -> bool:
    """The student created the Windows Firewall rule that blocks the attacker."""
    return vm_lab.check_firewall_block()


DETECTORS = {
    "firewall_block": _detect_firewall_block,
}


def run_detector(key: str) -> bool:
    fn = DETECTORS.get(key)
    if not fn:
        return False
    try:
        return bool(fn())
    except Exception as exc:  # a detector must never crash the lesson worker
        print(f"[lesson:detector:{key}] {exc}")
        return False


# --------------------------------------------------------------------------
# Lessons, keyed by box id. Replace the placeholder copy / add `video` URLs.
# --------------------------------------------------------------------------

_ATTACKER = _cfg["attacker_ip"]
_RULE = _cfg["block_rule_name"]

LESSONS = {
    "bulwark": [
        {
            "id": "watch",
            "type": "watch",
            "title": "You're under attack",
            "seconds": 45,
            "body": (
                "A packet flood has just started hitting this Windows machine. "
                "Look at the red <b>UNDER ATTACK</b> monitor on the desktop — the "
                "“Inbound packets/sec” number is the live attack. You can also "
                "open <b>Task Manager → Performance → Ethernet</b> to see the same "
                "spike in the real Windows tool. Watch it for a moment, then "
                "continue."
            ),
        },
        {
            "id": "what-is-it",
            "type": "lecture",
            "title": "What just happened?",
            "video": None,  # TODO: add your lecture video URL (embeddable)
            "body_html": (
                "<p>That was a <b>flood</b>: one machine sending far more traffic "
                "than a service can usefully handle, to drown it out. Real floods "
                "aim to exhaust a target's bandwidth, connections, or CPU so "
                "legitimate users can't get through — a <i>denial of service</i>.</p>"
                "<p>Here it's rate-limited and confined to an isolated lab network, "
                "so nothing real is harmed — but it behaves like the genuine thing. "
                "The key move on defense is simple: figure out <b>where</b> it's "
                "coming from, then stop accepting traffic from there.</p>"
            ),
        },
        {
            "id": "identify",
            "type": "checkpoint",
            "title": "Identify the attacker",
            "question": (
                "Read the source address off the attack monitor (or Task "
                "Manager). Which IP address is flooding this machine?"
            ),
            "answer": _ATTACKER,
            "points": 20,
            "hint": "It's shown on the red monitor, next to “Source”.",
        },
        {
            "id": "how-to-defend",
            "type": "lecture",
            "title": "How to defend: the Windows Firewall",
            "video": None,  # TODO: add your lecture video URL (embeddable)
            "body_html": (
                "<p>Windows has a built-in firewall that can drop traffic from a "
                "specific address. You'll add an <b>inbound block rule</b> scoped to "
                "the attacker's IP, so the flood is refused at the door.</p>"
                "<p>On the VM, open <b>PowerShell as Administrator</b> "
                "(right-click → Run as administrator) and run the command below. "
                "When you're ready, continue to the hands-on step.</p>"
            ),
            "command": (
                f'New-NetFirewallRule -DisplayName "{_RULE}" '
                f"-Direction Inbound -RemoteAddress {_ATTACKER} -Action Block"
            ),
        },
        {
            "id": "block",
            "type": "task",
            "title": "Block the attacker",
            "instruction": (
                "In an <b>Administrator</b> PowerShell on the VM, create the "
                "inbound block rule for the attacker's IP. This panel will tick "
                "green automatically the moment the rule is in place."
            ),
            "command": (
                f'New-NetFirewallRule -DisplayName "{_RULE}" '
                f"-Direction Inbound -RemoteAddress {_ATTACKER} -Action Block"
            ),
            "detector": "firewall_block",
            "points": 100,
        },
        {
            "id": "done",
            "type": "done",
            "title": "Defended!",
            "body": (
                "You spotted the attack, identified its source, and shut it down "
                "with a firewall rule — exactly the loop a defender runs for real. "
                "Stop the box when you're done to reset it for the next run."
            ),
        },
    ],
}


def lesson_for(box_id: str):
    """The lesson segment list for a box, or None if it has no lesson."""
    return LESSONS.get(box_id)


# Fields that must never reach the browser (they'd give the answer away).
_SECRET_FIELDS = {"answer", "detector"}


def public_segment(seg: dict, status: str) -> dict:
    """A segment as sent to the browser: internals stripped, status attached."""
    out = {k: v for k, v in seg.items() if k not in _SECRET_FIELDS}
    out["status"] = status            # "pending" | "current" | "done"
    out["needs_answer"] = seg["type"] == "checkpoint"
    out["needs_detect"] = seg["type"] == "task"
    return out
