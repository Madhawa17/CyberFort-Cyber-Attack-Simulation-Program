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
from flask import Flask, jsonify, render_template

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
    return render_template("index.html")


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
from flask import redirect, request  # noqa: E402

RANGE = {}
_range_lock = threading.Lock()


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


if __name__ == "__main__":
    # threaded so status polls stay responsive while a box is running.
    # The reloader MUST stay off: the lab's whole state lives in the in-memory
    # RANGE dict, so a reload would silently wipe a running box mid-exercise.
    # Opt into debug only via FLASK_DEBUG=1, and never with the reloader.
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    port = int(os.environ.get("CF_PORT", "5000"))
    app.run(debug=debug, port=port, threaded=True, use_reloader=False)
