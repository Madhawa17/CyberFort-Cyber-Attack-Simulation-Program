"""
CyberFort — Stage 1 starter project
====================================
A minimal, working version of the browser-based cyber range we designed:

  Student clicks "Start Lab"
    -> an isolated Docker network is created for that student only
    -> a target container (nginx + iptables) and an attacker container
       (hping3) are started inside it, with no outbound internet access
    -> ~2 minutes later, an ICMP flood automatically fires from the
       attacker at the target, timeboxed to stop itself after 90s
    -> the student must find the attacker's IP and block it with
       iptables inside the target container
    -> a background checker polls the target every 5s; once it sees a
       DROP rule for the attacker's IP, the stage is marked solved
    -> the whole lab (network + both containers) is destroyed after a
       fixed time limit, or when the student clicks "Stop Lab"

This is intentionally a single file so it's easy to read end to end.
A real deployment would split this into blueprints/services, use a
real database instead of the in-memory LABS dict, and add auth.
"""

import os
import threading
import time
import uuid
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from flask import Flask, jsonify, render_template, send_from_directory

import config
import vm_lab

# Docker is only needed for the Stage 1 container lab. On a Windows box where
# you only want the VM lab, Docker Desktop / docker-py may be absent — guard
# the import so the VM routes still work.
try:
    import docker
    docker_client = docker.from_env()
    DOCKER_AVAILABLE = True
except Exception as _docker_exc:  # ImportError, or daemon not reachable
    docker = None
    docker_client = None
    DOCKER_AVAILABLE = False
    print(f"[app] Docker unavailable, container lab disabled: {_docker_exc}")

app = Flask(__name__)
# Schedule in UTC: run_date values are built from datetime.utcnow(), so the
# scheduler's timezone must be UTC or (on a non-UTC host) every job is read as
# a local time in the past and dropped as "missed".
scheduler = BackgroundScheduler(timezone="UTC")
scheduler.start()

# Built React SPA (the new presentation front end). Source lives in "web/";
# the built bundle in "web/dist" is served at "/" and "/assets/..." below.
_FE_DIST = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "web", "dist"
)

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

TARGET_IMAGE = "cyberfort/target:latest"
ATTACKER_IMAGE = "cyberfort/attacker:latest"

ATTACK_DELAY_SECONDS = 120     # time after lab start before the flood fires
ATTACK_DURATION_SECONDS = 90   # the attack is timeboxed and self-stops
LAB_TIME_LIMIT_MINUTES = 30    # whole lab auto-destroys after this long
CHECKER_POLL_SECONDS = 5

STAGE_1 = {
    "number": 1,
    "title": "Detect and stop the ICMP flood",
    "hint": (
        "In a minute or two the target will come under an ICMP flood. "
        "Open a shell on the target (docker exec -it <target> bash) and run "
        "`tcpdump -n icmp` or `watch -n1 \"netstat -s | grep -i icmp\"` to "
        "find the attacker's IP, then block it with: "
        "iptables -A INPUT -s <attacker-ip> -j DROP"
    ),
    "points": 100,
}

# In-memory store of running labs: { lab_id: {...} }
# A real version would use a database so labs survive a restart.
LABS = {}


# ---------------------------------------------------------------------------
# Docker helpers
# ---------------------------------------------------------------------------

def create_lab_network(lab_id: str):
    """One bridge network per lab, with internal=True so containers in it
    cannot reach the outside internet — the safety rule from the design."""
    net_name = f"cf_net_{lab_id[:8]}"
    return docker_client.networks.create(
        net_name,
        driver="bridge",
        internal=True,
    )


def start_containers(lab_id: str, network):
    target = docker_client.containers.run(
        TARGET_IMAGE,
        name=f"cf_target_{lab_id[:8]}",
        network=network.name,
        cap_add=["NET_ADMIN", "NET_RAW"],
        detach=True,
        mem_limit="512m",
        nano_cpus=1_000_000_000,  # 1 CPU
    )
    attacker = docker_client.containers.run(
        ATTACKER_IMAGE,
        name=f"cf_attacker_{lab_id[:8]}",
        network=network.name,
        cap_add=["NET_ADMIN", "NET_RAW"],
        detach=True,
        mem_limit="256m",
        nano_cpus=500_000_000,
    )
    return target, attacker


def get_ip(container, network_name: str) -> str:
    container.reload()
    return container.attrs["NetworkSettings"]["Networks"][network_name]["IPAddress"]


# ---------------------------------------------------------------------------
# Attack + checker logic
# ---------------------------------------------------------------------------

def launch_attack(lab_id: str):
    lab = LABS.get(lab_id)
    if not lab or lab["status"] != "running":
        return

    target_ip = lab["target_ip"]
    cmd = f"timeout {ATTACK_DURATION_SECONDS} hping3 --icmp --flood {target_ip}"
    lab["attacker"].exec_run(f"sh -c '{cmd}'", detach=True)

    lab["attack_live"] = True
    lab["attack_started_at"] = datetime.utcnow().isoformat()

    scheduler.add_job(
        mark_attack_done,
        "date",
        run_date=datetime.utcnow() + timedelta(seconds=ATTACK_DURATION_SECONDS + 5),
        args=[lab_id],
    )


def mark_attack_done(lab_id: str):
    lab = LABS.get(lab_id)
    if lab:
        lab["attack_live"] = False


def checker_loop(lab_id: str):
    """Runs in a background thread for the life of the lab. Polls the
    target container for an iptables DROP rule matching the attacker's IP."""
    lab = LABS.get(lab_id)
    if not lab:
        return

    attacker_ip = lab["attacker_ip"]
    target = lab["target"]

    while lab.get("status") == "running" and lab["stage"]["status"] != "solved":
        try:
            result = target.exec_run("iptables -L INPUT -n")
            output = result.output.decode(errors="ignore")
            if attacker_ip in output and "DROP" in output:
                lab["stage"]["status"] = "solved"
                lab["score"] += lab["stage"]["points"]
                break
        except Exception as exc:  # container may be mid-teardown
            print(f"[checker:{lab_id}] {exc}")
        time.sleep(CHECKER_POLL_SECONDS)


# ---------------------------------------------------------------------------
# Lab lifecycle
# ---------------------------------------------------------------------------

def stop_lab_internal(lab_id: str):
    lab = LABS.get(lab_id)
    if not lab or lab["status"] == "stopped":
        return
    lab["status"] = "stopped"
    for key in ("target", "attacker"):
        try:
            lab[key].remove(force=True)
        except Exception as exc:
            print(f"[cleanup:{lab_id}] {key}: {exc}")
    try:
        lab["network"].remove()
    except Exception as exc:
        print(f"[cleanup:{lab_id}] network: {exc}")


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    # The React SPA (New folder/frontend/dist) is the presentation layer. Serve
    # its built index.html at the site root when it exists; fall back to the
    # original server-rendered landing page otherwise.
    if os.path.isfile(os.path.join(_FE_DIST, "index.html")):
        return send_from_directory(_FE_DIST, "index.html")
    return render_template("index.html")


@app.route("/assets/<path:filename>")
def fe_assets(filename):
    """Static assets (JS/CSS bundles and images) for the React SPA."""
    return send_from_directory(os.path.join(_FE_DIST, "assets"), filename)


@app.route("/api/lab/start", methods=["POST"])
def start_lab():
    if not DOCKER_AVAILABLE:
        return jsonify({"error": "Docker is not available on this host; "
                                 "use the VM lab at /vm instead."}), 503
    lab_id = str(uuid.uuid4())
    network = create_lab_network(lab_id)
    target, attacker = start_containers(lab_id, network)

    target_ip = get_ip(target, network.name)
    attacker_ip = get_ip(attacker, network.name)

    LABS[lab_id] = {
        "id": lab_id,
        "network": network,
        "target": target,
        "attacker": attacker,
        "target_ip": target_ip,
        "attacker_ip": attacker_ip,
        "status": "running",
        "started_at": datetime.utcnow().isoformat(),
        "attack_live": False,
        "attack_started_at": None,
        "score": 0,
        "stage": {**STAGE_1, "status": "active"},
    }

    scheduler.add_job(
        launch_attack,
        "date",
        run_date=datetime.utcnow() + timedelta(seconds=ATTACK_DELAY_SECONDS),
        args=[lab_id],
    )
    scheduler.add_job(
        stop_lab_internal,
        "date",
        run_date=datetime.utcnow() + timedelta(minutes=LAB_TIME_LIMIT_MINUTES),
        args=[lab_id],
    )
    threading.Thread(target=checker_loop, args=(lab_id,), daemon=True).start()

    return jsonify({
        "lab_id": lab_id,
        "attack_in_seconds": ATTACK_DELAY_SECONDS,
        "lab_time_limit_minutes": LAB_TIME_LIMIT_MINUTES,
    })


@app.route("/api/lab/status/<lab_id>")
def lab_status(lab_id):
    lab = LABS.get(lab_id)
    if not lab:
        return jsonify({"error": "lab not found"}), 404

    elapsed = (datetime.utcnow() - datetime.fromisoformat(lab["started_at"])).total_seconds()
    return jsonify({
        "status": lab["status"],
        "elapsed_seconds": int(elapsed),
        "attack_live": lab["attack_live"],
        "score": lab["score"],
        "stage": {
            "number": lab["stage"]["number"],
            "title": lab["stage"]["title"],
            "points": lab["stage"]["points"],
            "status": lab["stage"]["status"],
            # Only send the hint once the stage is active — this is the
            # gating mechanism the whole "next step unlocks" design rests on.
            "hint": lab["stage"]["hint"] if lab["stage"]["status"] in ("active", "solved") else None,
        },
    })


@app.route("/api/lab/stop/<lab_id>", methods=["POST"])
def stop_lab(lab_id):
    if lab_id not in LABS:
        return jsonify({"error": "lab not found"}), 404
    stop_lab_internal(lab_id)
    return jsonify({"status": "stopped"})


# ===========================================================================
# The Range — HackTheBox-style VM engine (VirtualBox).
# Boxes come from boxes.py; two types:
#   offense  -> break into the target from Kali, read planted flags, submit them
#   defense  -> hold the target under a live attack until you mitigate it
# One box runs at a time (the VMs are a shared physical resource).
# ===========================================================================

import boxes  # noqa: E402  (kept next to the engine that uses it)
import lesson  # noqa: E402  (guided-lesson layer over defense boxes)
import database  # noqa: E402  (durable record of every attack-lab run)
from flask import redirect, request  # noqa: E402

# Create the SQLite schema (and seed demo history) once at import time. Durable
# records are a best-effort side channel to the live RANGE dict: if the DB is
# unavailable the lab must still run, so every call site below is guarded.
try:
    database.init_db()
    DB_AVAILABLE = True
except Exception as _db_exc:  # pragma: no cover - disk/permission edge cases
    DB_AVAILABLE = False
    print(f"[app] database unavailable, history disabled: {_db_exc}")

RANGE = {}
_range_lock = threading.Lock()


def _db_log(event_type: str, detail: str | None = None, pps: int | None = None):
    """Append a timeline event for the current lab run (best-effort)."""
    if not DB_AVAILABLE:
        return
    try:
        database.log_event(RANGE.get("db_session_id"), event_type, detail, pps)
    except Exception as exc:
        print(f"[db:log] {exc}")


def _range_reset():
    RANGE.clear()
    RANGE.update(
        active=False, box_id=None, box_type=None, status="idle",
        message="", started_at=None, score=0, attack_live=False,
        flags={}, _flag_values={}, objective=None, target_runtime_ip=None,
        vnc_ready=False,
        # Guided lesson (defense boxes that have one in lesson.py). `segments`
        # is the raw definition; `index` is the current step; `done` holds the
        # ids of completed steps.
        lesson_segments=None, lesson_index=0, lesson_done=[],
        # id of the row in the SQLite lab_sessions table for this run (None
        # until a defense lab is spawned), used to append timeline events.
        db_session_id=None,
    )


_range_reset()


def _vms_for(box: dict) -> list[str]:
    """The VMs this box needs powered on. The attacker is the CyberFort host
    itself, so only the target VM is ever booted."""
    return [box["target_vm"]]


# Stable ids for the range's scheduled jobs. The lab keeps its state in one
# in-memory RANGE dict, so a timer from a previous run must never fire into a
# later one: every run gives its jobs these ids and clears them on stop/spawn.
_JOB_ATTACK = "range_attack"
_JOB_ATTACK_DONE = "range_attack_done"
_JOB_TIMEOUT = "range_timeout"


def _clear_range_jobs():
    """Cancel any pending range timers so a stale job can't stop a later run."""
    for jid in (_JOB_ATTACK, _JOB_ATTACK_DONE, _JOB_TIMEOUT):
        try:
            scheduler.remove_job(jid)
        except Exception:
            pass


def _range_launch_attack():
    if not RANGE["active"] or RANGE["box_type"] != "defense":
        return
    try:
        cfg = config.VM_LAB
        box = boxes.BOX_BY_ID.get(RANGE["box_id"]) or {}
        target_ip = RANGE.get("target_runtime_ip") or cfg["target_ip"]
        vm_lab.launch_attack(target_ip)
        RANGE["attack_live"] = True
        _db_log("attack_start", f"UDP flood launched at {target_ip}",
                pps=config.VM_LAB["attack_rate_pps"])
        # Pop the "UNDER ATTACK" widget on the target desktop so the student
        # sees the flood immediately (best-effort — never fail the attack on it).
        try:
            vm_lab.start_attack_monitor(
                box.get("target_vm", cfg["target_vm"]),
                cfg["target_user"], cfg["target_pass"],
                box.get("attacker_ip", cfg["attacker_ip"]),
            )
        except Exception as exc:
            print(f"[range:monitor] failed to start: {exc}")
        dur = cfg["attack_duration_seconds"]
        scheduler.add_job(
            _range_mark_attack_done, "date",
            run_date=datetime.utcnow() + timedelta(seconds=dur),
            id=_JOB_ATTACK_DONE, replace_existing=True,
        )
    except vm_lab.NotIsolatedError as exc:
        RANGE["status"] = "error"
        RANGE["message"] = str(exc)
    except Exception as exc:
        RANGE["message"] = f"attack failed to launch: {exc}"


def _range_mark_attack_done():
    vm_lab.stop_attack()
    RANGE["attack_live"] = False
    _db_log("attack_stop", "Flood window ended")
    cfg = config.VM_LAB
    box = boxes.BOX_BY_ID.get(RANGE["box_id"]) or {}
    try:
        vm_lab.stop_attack_monitor(
            box.get("target_vm", cfg["target_vm"]),
            cfg["target_user"], cfg["target_pass"],
        )
    except Exception as exc:
        print(f"[range:monitor] failed to stop: {exc}")


def _range_defense_checker():
    poll = config.VM_LAB["checker_poll_seconds"]
    checkers = {"firewall_block": vm_lab.check_firewall_block}
    box = boxes.BOX_BY_ID.get(RANGE["box_id"]) or {}
    check = checkers.get(box.get("checker"))
    if not check:
        return
    while RANGE["active"] and RANGE["objective"] and RANGE["objective"]["status"] != "solved":
        try:
            if check():
                RANGE["objective"]["status"] = "solved"
                RANGE["score"] += RANGE["objective"]["points"]
                RANGE["message"] = "Mitigation detected — box held!"
                _db_log("mitigation_detected",
                        "Firewall block rule detected on the target")
                break
        except Exception as exc:
            print(f"[range:checker] {exc}")
        time.sleep(poll)


# ----------------------------------------------------------- lesson engine

def _lesson_current():
    """The current lesson segment dict, or None if there's no lesson / it's done."""
    segs = RANGE.get("lesson_segments")
    if not segs:
        return None
    i = RANGE["lesson_index"]
    return segs[i] if 0 <= i < len(segs) else None


def _lesson_complete_current(points: int = 0) -> None:
    """Mark the current segment done, award its points, and advance."""
    seg = _lesson_current()
    if not seg:
        return
    if seg["id"] not in RANGE["lesson_done"]:
        RANGE["lesson_done"].append(seg["id"])
        if points:
            RANGE["score"] += points
    if RANGE["lesson_index"] < len(RANGE["lesson_segments"]):
        RANGE["lesson_index"] += 1


def _range_lesson_worker():
    """Watch the current TASK segment's detector and auto-complete it when the
    student's action lands. Student-paced steps (watch/lecture/checkpoint) are
    advanced from the browser instead; this worker only drives task steps."""
    poll = config.VM_LAB["checker_poll_seconds"]
    while RANGE["active"] and RANGE.get("lesson_segments"):
        seg = _lesson_current()
        if seg and seg["type"] == "task":
            if lesson.run_detector(seg.get("detector")):
                _lesson_complete_current(points=seg.get("points", 0))
                if RANGE.get("objective"):
                    RANGE["objective"]["status"] = "solved"
                RANGE["message"] = "Mitigation detected — box held!"
                _db_log("mitigation_detected",
                        "Firewall block rule detected on the target")
        time.sleep(poll)


def _lesson_public():
    """The lesson as sent to the browser: every segment with its status, plus
    where the student is. None when the active box has no lesson."""
    segs = RANGE.get("lesson_segments")
    if not segs:
        return None
    idx = RANGE["lesson_index"]
    done = RANGE["lesson_done"]
    out = []
    for i, seg in enumerate(segs):
        if seg["id"] in done:
            status = "done"
        elif i == idx:
            status = "current"
        else:
            status = "pending"
        out.append(lesson.public_segment(seg, status))
    return {
        "index": idx,
        "total": len(segs),
        "complete": idx >= len(segs),
        "segments": out,
    }


def _range_boot(box_id: str):
    """Worker thread: safety-check, boot the VMs, then arm the box."""
    cfg = config.VM_LAB
    box = boxes.BOX_BY_ID[box_id]
    try:
        vms = _vms_for(box)
        for vm in vms:
            if not vm_lab.vm_exists(vm):
                raise vm_lab.VMError(f"VM '{vm}' not found in VirtualBox.")
            vm_lab.assert_isolated(vm)  # hard gate before anything powers on

        RANGE["status"] = "booting"
        RANGE["message"] = "Starting VMs…"
        _clear_range_jobs()  # drop any timers left by a previous run
        for vm in vms:
            vm_lab.start_vm(vm, cfg["launch_mode"])

        if box["type"] == "offense":
            RANGE["message"] = "Waiting for the target to come up…"
            vm_lab.wait_for_guest(
                box["target_vm"], cfg["target_user"], cfg["target_pass"],
                is_windows=True, wait_seconds=cfg["boot_wait_seconds"],
            )
            RANGE["message"] = "Planting flags…"
            values = vm_lab.plant_flags(box)
            RANGE["_flag_values"] = values
            RANGE["flags"] = {
                f["id"]: {"captured": False, "points": f["points"],
                          "label": f["label"]}
                for f in box["flags"]
            }
            RANGE["status"] = "running"
            RANGE["message"] = (
                f"Box is live at {box['target_ip']}. Break in from Kali and "
                f"capture the flags."
            )
        else:  # defense — the flood is host-side, so don't block on the guest
            RANGE["message"] = "Finding the target on the network…"
            # Heals a stale DHCP lease (APIPA 169.254.x) left by resuming a
            # saved snapshot: ensure_host_only_ip renews the lease if needed.
            ip = vm_lab.ensure_host_only_ip(
                box["target_vm"], cfg["target_user"], cfg["target_pass"],
                wait_seconds=cfg["boot_wait_seconds"],
            )
            RANGE["target_runtime_ip"] = ip or box["target_ip"]
            # Arm command detection: install the transcript profile so the
            # student's block command is captured for scoring (best-effort).
            try:
                if not vm_lab.setup_command_logging():
                    print("[range:boot] command logging setup did not confirm")
            except Exception as exc:
                print(f"[range:boot] command logging setup failed: {exc}")
            # bring the target's desktop into the browser (noVNC via websockify)
            try:
                if vm_lab.start_vnc_bridge(RANGE["target_runtime_ip"]):
                    RANGE["vnc_ready"] = True
            except Exception as exc:
                print(f"[range:vnc] bridge failed to start: {exc}")
            RANGE["objective"] = {
                "text": box["objective"],
                "points": box["points"],
                "status": "active",
                "hint": box["hint"].format(
                    attacker_ip=box["attacker_ip"],
                    rule_name=cfg["block_rule_name"],
                ),
            }
            RANGE["status"] = "running"
            RANGE["message"] = (
                f"Box is live at {RANGE['target_runtime_ip']} — the attack "
                f"will start shortly. Log into the Windows VM so your defense "
                f"can be scored."
            )
            scheduler.add_job(
                _range_launch_attack, "date",
                run_date=datetime.utcnow()
                + timedelta(seconds=cfg["attack_delay_seconds"]),
                id=_JOB_ATTACK, replace_existing=True,
            )
            # If this box has a guided lesson, run it: the lesson's task step
            # drives mitigation detection, so use the lesson worker instead of
            # the plain objective checker (otherwise they'd both score it).
            segs = lesson.lesson_for(box_id)
            if segs:
                RANGE["lesson_segments"] = segs
                RANGE["lesson_index"] = 0
                RANGE["lesson_done"] = []
                threading.Thread(target=_range_lesson_worker, daemon=True).start()
            else:
                threading.Thread(target=_range_defense_checker, daemon=True).start()

        scheduler.add_job(
            _range_stop, "date",
            run_date=datetime.utcnow()
            + timedelta(minutes=cfg["lab_time_limit_minutes"]),
            id=_JOB_TIMEOUT, replace_existing=True,
        )
    except vm_lab.NotIsolatedError as exc:
        RANGE["status"] = "error"
        RANGE["message"] = str(exc)
        RANGE["active"] = False
    except Exception as exc:
        RANGE["status"] = "error"
        RANGE["message"] = f"failed to start box: {exc}"
        RANGE["active"] = False


def _range_stop():
    cfg = config.VM_LAB
    if not RANGE.get("active") and RANGE.get("status") == "idle":
        return
    box = boxes.BOX_BY_ID.get(RANGE.get("box_id")) or {}
    # Close out the durable record while the run's state is still intact (the
    # reset below wipes it). Outcome is read from whether the box was held.
    if DB_AVAILABLE and RANGE.get("db_session_id"):
        held = bool(RANGE.get("objective")
                    and RANGE["objective"]["status"] == "solved")
        elapsed = 0
        if RANGE.get("started_at"):
            elapsed = (datetime.utcnow()
                       - datetime.fromisoformat(RANGE["started_at"])).total_seconds()
        if held:
            outcome = "mitigated"
        elif elapsed >= config.VM_LAB["lab_time_limit_minutes"] * 60 - 5:
            outcome = "timeout"
        else:
            outcome = "stopped"
        try:
            database.finish_session(RANGE["db_session_id"], outcome, RANGE.get("score", 0))
        except Exception as exc:
            print(f"[db:finish] {exc}")
    RANGE["active"] = False
    RANGE["status"] = "stopping"
    RANGE["attack_live"] = False
    _clear_range_jobs()  # cancel this run's pending attack/timeout timers
    vm_lab.stop_attack()  # end the host flood if it's still running
    vm_lab.stop_vnc_bridge()  # tear down the in-browser desktop bridge
    snaps = {cfg["target_vm"]: cfg["target_snapshot"]}
    for vm in (_vms_for(box) if box else [cfg["target_vm"]]):
        try:
            vm_lab.poweroff_vm(vm)
            vm_lab.restore_snapshot(vm, snaps.get(vm, ""))
        except Exception as exc:
            print(f"[range:stop] {vm}: {exc}")
    _range_reset()


# ----------------------------------------------------------------- routes

@app.route("/range")
def range_index():
    return render_template("range.html")


@app.route("/vm")
def vm_redirect():
    return redirect("/range")


@app.route("/api/range/boxes")
def range_boxes():
    return jsonify({
        "boxes": [boxes.public_view(b) for b in boxes.BOXES],
        "active_box_id": RANGE["box_id"] if RANGE["active"] else None,
    })


@app.route("/api/range/spawn", methods=["POST"])
def range_spawn():
    data = request.get_json(silent=True) or {}
    box_id = data.get("box_id")
    box = boxes.BOX_BY_ID.get(box_id)
    if not box:
        return jsonify({"error": "unknown box"}), 404
    with _range_lock:
        if RANGE["active"]:
            return jsonify({"error": "a box is already running; stop it first"}), 409
        _range_reset()
        RANGE.update(
            active=True, box_id=box_id, box_type=box["type"],
            status="booting", started_at=datetime.utcnow().isoformat(),
            message="Queued…",
        )
    threading.Thread(target=_range_boot, args=(box_id,), daemon=True).start()
    return jsonify({
        "status": "starting",
        "box_id": box_id,
        "lab_time_limit_minutes": config.VM_LAB["lab_time_limit_minutes"],
    })


@app.route("/api/range/submit", methods=["POST"])
def range_submit():
    if not RANGE["active"] or RANGE["box_type"] != "offense":
        return jsonify({"error": "no offense box running"}), 409
    data = request.get_json(silent=True) or {}
    submitted = (data.get("flag") or "").strip()
    if not submitted:
        return jsonify({"error": "empty flag"}), 400
    for fid, value in RANGE["_flag_values"].items():
        if submitted == value:
            slot = RANGE["flags"][fid]
            if slot["captured"]:
                return jsonify({"result": "already", "flag_id": fid,
                                "score": RANGE["score"]})
            slot["captured"] = True
            RANGE["score"] += slot["points"]
            owned = all(f["captured"] for f in RANGE["flags"].values())
            return jsonify({"result": "correct", "flag_id": fid,
                            "points": slot["points"], "score": RANGE["score"],
                            "owned": owned})
    return jsonify({"result": "wrong", "score": RANGE["score"]})


@app.route("/api/range/status")
def range_status():
    elapsed = 0
    if RANGE["started_at"]:
        elapsed = int((datetime.utcnow()
                       - datetime.fromisoformat(RANGE["started_at"])).total_seconds())
    box = boxes.BOX_BY_ID.get(RANGE["box_id"]) if RANGE["box_id"] else None
    vnc_url = None
    if RANGE.get("vnc_ready"):
        cfg = config.VM_LAB
        vnc_url = (
            f"http://{cfg['bridge_host']}:{cfg['bridge_port']}"
            f"/vnc.html?autoconnect=1&resize=scale&reconnect=1"
        )
    flags = None
    if RANGE["box_type"] == "offense":
        flags = [{"id": fid, "label": s["label"], "points": s["points"],
                  "captured": s["captured"]}
                 for fid, s in RANGE["flags"].items()]
    return jsonify({
        "active": RANGE["active"],
        "status": RANGE["status"],
        "message": RANGE["message"],
        "box_id": RANGE["box_id"],
        "box_name": box["name"] if box else None,
        "box_type": RANGE["box_type"],
        "target_ip": box["target_ip"] if box else config.VM_LAB["target_ip"],
        "attacker_ip": config.VM_LAB["attacker_ip"],
        "elapsed_seconds": elapsed,
        "time_limit_minutes": config.VM_LAB["lab_time_limit_minutes"],
        "score": RANGE["score"],
        "attack_live": RANGE["attack_live"],
        "vnc_url": vnc_url,
        "flags": flags,
        "objective": RANGE["objective"],
        "lesson": _lesson_public(),
        "owned": (bool(RANGE["flags"]) and
                  all(f["captured"] for f in RANGE["flags"].values()))
                 if RANGE["box_type"] == "offense" else
                 (RANGE["objective"]["status"] == "solved"
                  if RANGE["objective"] else False),
    })


@app.route("/api/range/lesson/advance", methods=["POST"])
def range_lesson_advance():
    """Advance past a student-paced lesson step (watch / lecture / closing)."""
    seg = _lesson_current()
    if not seg:
        return jsonify({"error": "no active lesson step"}), 409
    if seg["type"] not in ("watch", "lecture", "done"):
        return jsonify({"error": "this step completes on its own"}), 409
    _lesson_complete_current()
    return jsonify({"ok": True, "index": RANGE["lesson_index"]})


@app.route("/api/range/lesson/answer", methods=["POST"])
def range_lesson_answer():
    """Check a checkpoint answer; on success, score it and advance."""
    seg = _lesson_current()
    if not seg or seg["type"] != "checkpoint":
        return jsonify({"error": "no checkpoint active"}), 409
    data = request.get_json(silent=True) or {}
    val = (data.get("value") or "").strip()
    if not val:
        return jsonify({"error": "empty answer"}), 400
    if val.lower() == str(seg["answer"]).strip().lower():
        _lesson_complete_current(points=seg.get("points", 0))
        return jsonify({"result": "correct", "index": RANGE["lesson_index"],
                        "score": RANGE["score"]})
    return jsonify({"result": "wrong"})


@app.route("/api/range/stop", methods=["POST"])
def range_stop_route():
    threading.Thread(target=_range_stop, daemon=True).start()
    return jsonify({"status": "stopping"})


# ===========================================================================
# Front-end adapter — the React SPA (served at "/") polls a flat, camelCase
# API. These routes map that API onto the RANGE engine above. They are purely
# additive: every route above is unchanged, so the legacy /range page still
# works. The DoS-relevant fields (boxState, attackStatus, streamUrl, score,
# mitigated) are driven by the REAL VM lab; currentStep is front-end-local.
# ===========================================================================

# Presentation flags the RANGE engine doesn't track itself. Reset on spawn/stop.
_FE = {"checkpoint_solved": False, "override_held": False}

_OS_BY_BOX = {b["id"]: b["os"] for b in boxes.BOXES}

# The React "Range" catalog: the one real, spawnable box (Bulwark / DoS) plus
# the other attack types as locked "coming soon" cards — the concept is
# presented without building those labs yet.
_COMING_SOON = [
    {"id": "cs-phishing", "name": "Anglerfish", "type": "offense",
     "os": "Web / Email", "difficulty": "easy", "points": 100, "comingSoon": True,
     "description": "Credential-harvesting phishing simulation — spot the spoofed "
                    "sender and the lookalike lure page before you submit."},
    {"id": "cs-dns", "name": "Hollowroot", "type": "defense",
     "os": "Linux / BIND", "difficulty": "medium", "points": 150, "comingSoon": True,
     "description": "DNS cache poisoning & amplification — detect spoofed answers "
                    "and lock the resolver down to trusted upstreams."},
    {"id": "cs-malware", "name": "Cindershell", "type": "defense",
     "os": "Windows 10", "difficulty": "medium", "points": 150, "comingSoon": True,
     "description": "Triage a malware dropper's persistence, kill the process, and "
                    "remove the scheduled task it planted."},
    {"id": "cs-bruteforce", "name": "Bastion Gate", "type": "defense",
     "os": "Ubuntu 22.04", "difficulty": "medium", "points": 150, "comingSoon": True,
     "description": "Spot an SSH brute-force in the auth logs, then lock down sshd "
                    "and UFW to stop it."},
    {"id": "cs-ad", "name": "Ironclad DC", "type": "defense",
     "os": "Windows Server 2019", "difficulty": "hard", "points": 200, "comingSoon": True,
     "description": "Contain lateral SMB movement and terminate a rogue scheduled "
                    "task on a domain controller."},
    {"id": "cs-recon", "name": "Nightjar", "type": "offense",
     "os": "Debian 12", "difficulty": "easy", "points": 100, "comingSoon": True,
     "description": "Enumerate an exposed internal web panel from Kali and escalate "
                    "to root to capture the flags."},
]

_FE_STAGE1 = [
    {"id": "ports-ss",
     "title": "1. Inspecting Listening Ports with ss & netstat",
     "description": "Identify rogue processes bound to external interfaces inside a "
                    "Linux host.",
     "duration": "10 min", "points": 25, "solved": True},
    {"id": "firewall-rules",
     "title": "2. Reading Firewall Rules (iptables / netsh)",
     "description": "Predict whether sample packets are allowed or dropped by an "
                    "ordered rule chain.",
     "duration": "10 min", "points": 25, "solved": False},
    {"id": "packet-flood",
     "title": "3. Spotting a Flood in Packet Captures",
     "description": "Use capture filters to isolate high-rate traffic from normal "
                    "HTTP requests.",
     "duration": "15 min", "points": 50, "solved": False},
]


def _fe_box_card(pub):
    """boxes.public_view(...) -> the React catalog card shape."""
    cfg = config.VM_LAB
    return {
        "id": pub["id"],
        "name": pub["name"],
        "type": pub["type"],
        "os": pub["os"],
        "difficulty": pub["difficulty"],
        "points": pub.get("total_points", 100),
        "description": pub.get("blurb", ""),
        "targetIp": cfg["target_ip"],
        "attackerIp": cfg["attacker_ip"],
        "comingSoon": False,
    }


def _fe_status_dict():
    """Map the nested RANGE state onto the flat camelCase status the SPA polls."""
    cfg = config.VM_LAB
    box = boxes.BOX_BY_ID.get(RANGE["box_id"]) if RANGE["box_id"] else None
    box_id = RANGE["box_id"] or "bulwark"
    rstatus = RANGE["status"]
    if rstatus == "booting":
        box_state = "spawning"
    elif rstatus == "running":
        box_state = "running"
    elif rstatus == "error":
        box_state = "error"
    else:
        box_state = "stopped"

    low = (RANGE.get("message") or "").lower()
    if "starting vm" in low:
        spawn_phase = "starting"
    elif "finding" in low:
        spawn_phase = "finding"
    else:
        spawn_phase = "queued"

    mitigated = _FE["override_held"] or bool(
        RANGE.get("objective") and RANGE["objective"]["status"] == "solved"
    )
    if box_state == "spawning":
        attack_status = "waiting"
    elif box_state != "running":
        attack_status = "stopped"
    elif mitigated:
        attack_status = "held"
    elif RANGE.get("attack_live"):
        attack_status = "live"
    else:
        attack_status = "waiting"

    stream_url = ""
    if RANGE.get("vnc_ready"):
        stream_url = (f"http://{cfg['bridge_host']}:{cfg['bridge_port']}"
                      f"/vnc.html?autoconnect=1&resize=scale&reconnect=1")

    elapsed = 0
    if RANGE["started_at"]:
        elapsed = int((datetime.utcnow()
                       - datetime.fromisoformat(RANGE["started_at"])).total_seconds())

    max_score = (RANGE["objective"]["points"] if RANGE.get("objective")
                 else (box["points"] if box else 100))

    return {
        "boxId": box_id,
        "boxName": box["name"] if box else "Bulwark",
        "boxType": RANGE["box_type"] or "defense",
        "boxOs": _OS_BY_BOX.get(box_id, "Windows 10"),
        "targetIp": (RANGE.get("target_runtime_ip")
                     or (box["target_ip"] if box else cfg["target_ip"])),
        "attackerIp": cfg["attacker_ip"],
        "boxState": box_state,
        "spawnPhase": spawn_phase,
        "attackStatus": attack_status,
        "score": RANGE["score"],
        "maxScore": max_score,
        "elapsedSeconds": elapsed,
        "checkpointSolved": _FE["checkpoint_solved"],
        "mitigated": mitigated,
        "streamUrl": stream_url,
        "message": RANGE.get("message") or "",
        # currentStep is intentionally omitted — it is a front-end-local lesson
        # pointer the SPA preserves across polls.
        "flags": [],
    }


@app.route("/api/fe/status")
def fe_status():
    return jsonify(_fe_status_dict())


@app.route("/api/fe/boxes")
def fe_boxes():
    real = [_fe_box_card(boxes.public_view(b)) for b in boxes.BOXES]
    return jsonify({"boxes": real + _COMING_SOON})


@app.route("/api/fe/spawn", methods=["POST"])
def fe_spawn():
    data = request.get_json(silent=True) or {}
    box_id = data.get("boxId") or data.get("box_id")
    box = boxes.BOX_BY_ID.get(box_id)
    if not box:
        return jsonify({"error": "This box is coming soon — not spawnable yet."}), 404
    with _range_lock:
        if RANGE["active"]:
            if RANGE["box_id"] == box_id:
                return jsonify(_fe_status_dict())  # already running this box
            return jsonify({"error": "Another box is already running; stop it first."}), 409
        _range_reset()
        _FE["checkpoint_solved"] = False
        _FE["override_held"] = False
        RANGE.update(
            active=True, box_id=box_id, box_type=box["type"],
            status="booting", started_at=datetime.utcnow().isoformat(),
            message="Queued…",
        )
    # Open a durable record for this run (defense labs = the DoS attack demo).
    if DB_AVAILABLE and box["type"] == "defense":
        try:
            RANGE["db_session_id"] = database.start_session(
                box_id, box["name"], box["target_ip"], box["attacker_ip"],
            )
        except Exception as exc:
            print(f"[db:start] {exc}")
    threading.Thread(target=_range_boot, args=(box_id,), daemon=True).start()
    return jsonify(_fe_status_dict())


@app.route("/api/fe/stop", methods=["POST"])
def fe_stop():
    _FE["checkpoint_solved"] = False
    _FE["override_held"] = False
    threading.Thread(target=_range_stop, daemon=True).start()
    snap = _fe_status_dict()
    snap["boxState"] = "stopped"
    snap["attackStatus"] = "stopped"
    return jsonify(snap)


@app.route("/api/fe/step", methods=["POST"])
def fe_step():
    # The lesson step pointer is front-end-local; nothing to persist here.
    return jsonify(_fe_status_dict())


@app.route("/api/fe/checkpoint", methods=["POST"])
def fe_checkpoint():
    data = request.get_json(silent=True) or {}
    answer = (data.get("answer") or "").strip()
    expected = config.VM_LAB["attacker_ip"]
    if answer == expected:
        _FE["checkpoint_solved"] = True
        _db_log("checkpoint_solved", f"Attacker IP {expected} identified")
        return jsonify({"ok": True,
                        "message": f"Correct — {expected} is the flood source. +25 pts.",
                        "status": _fe_status_dict()})
    return jsonify({"ok": False,
                    "message": "Not quite. Read the Source IP in the red Attack "
                               "Monitor window on the VM desktop.",
                    "status": _fe_status_dict()})


@app.route("/api/fe/mitigate", methods=["POST"])
def fe_mitigate():
    # Presenter aid: force the "held / defended" win-state without performing
    # the real in-VM block. Real detection (the lesson worker watching the live
    # VM) still sets this on its own when the student runs the real command.
    if RANGE.get("objective"):
        RANGE["objective"]["status"] = "solved"
        RANGE["score"] = RANGE["objective"]["points"]
    else:
        _FE["override_held"] = True
    _db_log("mitigation_detected", "Block confirmed (presenter override)")
    return jsonify({"ok": True, "awarded": 100, "status": _fe_status_dict()})


@app.route("/api/fe/flag", methods=["POST"])
def fe_flag():
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or data.get("flag") or "").strip()
    if not RANGE["active"] or RANGE["box_type"] != "offense":
        return jsonify({"ok": False, "awarded": 0,
                        "message": "No offense box running.",
                        "status": _fe_status_dict()}), 400
    for fid, value in RANGE["_flag_values"].items():
        if token == value:
            slot = RANGE["flags"][fid]
            if slot["captured"]:
                return jsonify({"ok": True, "awarded": 0,
                                "message": f"{slot['label']} already captured.",
                                "status": _fe_status_dict()})
            slot["captured"] = True
            RANGE["score"] += slot["points"]
            return jsonify({"ok": True, "awarded": slot["points"],
                            "message": f"+{slot['points']} pts — {slot['label']} captured!",
                            "status": _fe_status_dict()})
    return jsonify({"ok": False, "awarded": 0, "message": "Invalid flag token.",
                    "status": _fe_status_dict()}), 400


@app.route("/api/fe/simulate", methods=["POST"])
def fe_simulate():
    # The SPA's QA state-preview buttons. We never fake the real VM lab, so just
    # return the real current status.
    return jsonify(_fe_status_dict())


@app.route("/api/fe/stage1")
def fe_stage1():
    return jsonify({"challenges": _FE_STAGE1})


@app.route("/api/fe/stage1/<challenge_id>/complete", methods=["POST"])
def fe_stage1_complete(challenge_id):
    for item in _FE_STAGE1:
        if item["id"] == challenge_id:
            item["solved"] = True
    return jsonify({"challenges": _FE_STAGE1})


@app.route("/api/fe/telemetry")
def fe_telemetry():
    st = _fe_status_dict()
    is_live = st["boxType"] == "defense" and st["attackStatus"] == "live"
    peak = config.VM_LAB["attack_rate_pps"]
    wall = [{"hour": f"{h:02d}:00",
             "operatives": 420 + (h * 47) % 380,
             "instructors": 18 + (h * 5) % 24,
             "pps": (peak if (is_live and h >= 20) else 2400 + (h * 610) % 7200),
             "spike": bool(is_live and h >= 21)} for h in range(24)]
    return jsonify({
        "activeOperatives": 14820 + (1 if st["boxState"] == "running" else 0),
        "commandInstructors": 64,
        "liveVms": 312 + (1 if st["boxState"] == "running" else 0),
        "attacksMitigatedToday": 1894 + (1 if st["mitigated"] else 0),
        "wall": wall,
    })


@app.route("/api/fe/history")
def fe_history():
    """Recent attack-lab runs from the SQLite store, each with its event
    timeline — this is the durable record behind the live lab."""
    if not DB_AVAILABLE:
        return jsonify({"sessions": [], "available": False})
    try:
        sessions = database.recent_sessions(limit=25)
        for s in sessions:
            s["events"] = database.session_events(s["id"])
        return jsonify({"sessions": sessions, "available": True})
    except Exception as exc:
        print(f"[db:history] {exc}")
        return jsonify({"sessions": [], "available": False})


@app.route("/api/fe/leaderboard")
def fe_leaderboard():
    if not DB_AVAILABLE:
        return jsonify({"leaderboard": [], "available": False})
    try:
        return jsonify({"leaderboard": database.leaderboard(limit=10),
                        "available": True})
    except Exception as exc:
        print(f"[db:leaderboard] {exc}")
        return jsonify({"leaderboard": [], "available": False})


@app.route("/api/fe/stats")
def fe_stats():
    if not DB_AVAILABLE:
        return jsonify({"available": False})
    try:
        out = database.stats()
        out["available"] = True
        return jsonify(out)
    except Exception as exc:
        print(f"[db:stats] {exc}")
        return jsonify({"available": False})


@app.route("/api/fe/growth")
def fe_growth():
    st = _fe_status_dict()
    stage1_done = sum(1 for c in _FE_STAGE1 if c["solved"])
    defense_pct = 100 if st["mitigated"] else (55 if st["checkpointSolved"] else 35)
    xp = (1420 + stage1_done * 25 + (250 if st["mitigated"] else 0)
          + (25 if st["checkpointSolved"] else 0))
    courses = [
        {"id": "course-defense-ops",
         "title": "Network Defense & Live VM Operations",
         "instructor": "Cmdr. Vance · Blue Team Lead",
         "status": "completed" if st["mitigated"] else "in_progress",
         "progress": defense_pct, "target": "Bulwark (Windows 10)",
         "boxId": "bulwark", "actionStage": "lab-defense",
         "hoursLeft": "Cleared" if st["mitigated"] else "0h 15m"},
        {"id": "course-stage1",
         "title": "Stage 1: Network Telemetry & Listening Ports",
         "instructor": "CyberFort Core Faculty",
         "status": "completed" if stage1_done == len(_FE_STAGE1) else "in_progress",
         "progress": int((stage1_done / max(1, len(_FE_STAGE1))) * 100),
         "target": "3 Container Drills", "boxId": None,
         "actionView": "stage1", "hoursLeft": "25m"},
        {"id": "course-phishing",
         "title": "Social Engineering & Phishing Defense",
         "instructor": "Coming Soon", "status": "pending", "progress": 0,
         "target": "Anglerfish (Coming soon)", "boxId": None, "hoursLeft": "Soon"},
        {"id": "course-dns",
         "title": "DNS Attacks: Poisoning & Amplification",
         "instructor": "Coming Soon", "status": "pending", "progress": 0,
         "target": "Hollowroot (Coming soon)", "boxId": None, "hoursLeft": "Soon"},
        {"id": "course-malware",
         "title": "Malware Triage & Persistence Removal",
         "instructor": "Coming Soon", "status": "pending", "progress": 0,
         "target": "Cindershell (Coming soon)", "boxId": None, "hoursLeft": "Soon"},
    ]
    skills = [
        {"name": "Host Firewalls (netsh / New-NetFirewallRule)",
         "pct": 92 if st["mitigated"] else 64},
        {"name": "Packet Flood Triage", "pct": 88 if st["checkpointSolved"] else 54},
        {"name": "Linux Port & Socket Audit", "pct": 60 + stage1_done * 12},
        {"name": "Phishing Recognition", "pct": 30},
        {"name": "DNS & Resolver Hardening", "pct": 22},
    ]
    return jsonify({
        "rank": "NET-SENTINEL · TIER 02",
        "xp": xp, "streakDays": 6, "courses": courses, "skills": skills,
        "weeklyXp": [140, 210, 185, 290, 240, 320, 190 + (120 if st["mitigated"] else 0)],
    })


if __name__ == "__main__":
    # threaded so status polls stay responsive while a box is running.
    # The reloader MUST stay off: the lab's whole state lives in the in-memory
    # RANGE dict, so a reload would silently wipe a running box mid-exercise.
    # Opt into debug only via FLASK_DEBUG=1, and never with the reloader.
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    port = int(os.environ.get("CF_PORT", "5000"))
    app.run(debug=debug, port=port, threaded=True, use_reloader=False)
