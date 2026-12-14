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
scheduler = BackgroundScheduler()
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
# Stage 2 — VM-backed lab (VirtualBox). Independent of the Docker lab above.
# Only one VM lab runs at a time: the two VMs are a shared physical resource.
# ===========================================================================

VM_LAB_STATE = {
    "active": False,
    "status": "idle",          # idle | booting | running | stopping | error
    "message": "",
    "started_at": None,
    "attack_live": False,
    "score": 0,
    "stage": None,
}
_vm_lock = threading.Lock()


def _reset_vm_state():
    VM_LAB_STATE.update(
        active=False, status="idle", message="", started_at=None,
        attack_live=False, score=0, stage=None,
    )


def _vm_launch_attack():
    if not VM_LAB_STATE["active"]:
        return
    try:
        vm_lab.launch_attack()
        VM_LAB_STATE["attack_live"] = True
        dur = config.VM_LAB["attack_duration_seconds"]
        scheduler.add_job(
            _vm_mark_attack_done, "date",
            run_date=datetime.utcnow() + timedelta(seconds=dur + 5),
        )
    except vm_lab.NotIsolatedError as exc:
        VM_LAB_STATE["status"] = "error"
        VM_LAB_STATE["message"] = str(exc)
    except Exception as exc:
        VM_LAB_STATE["message"] = f"attack failed to launch: {exc}"


def _vm_mark_attack_done():
    VM_LAB_STATE["attack_live"] = False


def _vm_checker_loop():
    poll = config.VM_LAB["checker_poll_seconds"]
    while VM_LAB_STATE["active"] and VM_LAB_STATE["stage"]["status"] != "solved":
        try:
            if vm_lab.check_firewall_block():
                VM_LAB_STATE["stage"]["status"] = "solved"
                VM_LAB_STATE["score"] += VM_LAB_STATE["stage"]["points"]
                break
        except Exception as exc:
            print(f"[vm_checker] {exc}")
        time.sleep(poll)


def _vm_boot_and_arm():
    """Runs in a worker thread: safety-check, boot both VMs, wait for guests,
    then schedule the attack and start the checker."""
    cfg = config.VM_LAB
    try:
        for vm in (cfg["target_vm"], cfg["attacker_vm"]):
            if not vm_lab.vm_exists(vm):
                raise vm_lab.VMError(f"VM '{vm}' not found in VirtualBox.")
            vm_lab.assert_isolated(vm)  # hard gate before anything powers on

        VM_LAB_STATE["status"] = "booting"
        VM_LAB_STATE["message"] = "Starting VMs…"
        vm_lab.start_vm(cfg["target_vm"], cfg["launch_mode"])
        vm_lab.start_vm(cfg["attacker_vm"], cfg["launch_mode"])

        VM_LAB_STATE["message"] = "Waiting for guests to come up…"
        vm_lab.wait_for_guest(
            cfg["attacker_vm"], cfg["attacker_user"], cfg["attacker_pass"],
            is_windows=False, wait_seconds=cfg["boot_wait_seconds"],
        )

        VM_LAB_STATE["status"] = "running"
        VM_LAB_STATE["message"] = "Lab running — the flood will start shortly."
        scheduler.add_job(
            _vm_launch_attack, "date",
            run_date=datetime.utcnow()
            + timedelta(seconds=cfg["attack_delay_seconds"]),
        )
        scheduler.add_job(
            _vm_stop, "date",
            run_date=datetime.utcnow()
            + timedelta(minutes=cfg["lab_time_limit_minutes"]),
        )
        threading.Thread(target=_vm_checker_loop, daemon=True).start()
    except vm_lab.NotIsolatedError as exc:
        VM_LAB_STATE["status"] = "error"
        VM_LAB_STATE["message"] = str(exc)
        VM_LAB_STATE["active"] = False
    except Exception as exc:
        VM_LAB_STATE["status"] = "error"
        VM_LAB_STATE["message"] = f"failed to start VM lab: {exc}"
        VM_LAB_STATE["active"] = False


def _vm_stop():
    cfg = config.VM_LAB
    if VM_LAB_STATE["status"] == "idle" and not VM_LAB_STATE["active"]:
        return
    VM_LAB_STATE["active"] = False
    VM_LAB_STATE["status"] = "stopping"
    VM_LAB_STATE["attack_live"] = False
    for vm, snap in (
        (cfg["attacker_vm"], cfg["attacker_snapshot"]),
        (cfg["target_vm"], cfg["target_snapshot"]),
    ):
        try:
            vm_lab.poweroff_vm(vm)
            vm_lab.restore_snapshot(vm, snap)
        except Exception as exc:
            print(f"[vm_stop] {vm}: {exc}")
    _reset_vm_state()


@app.route("/vm")
def vm_index():
    return render_template("vm.html")


@app.route("/api/vmlab/start", methods=["POST"])
def vm_start():
    with _vm_lock:
        if VM_LAB_STATE["active"]:
            return jsonify({"error": "a VM lab is already running"}), 409
        _reset_vm_state()
        VM_LAB_STATE["active"] = True
        VM_LAB_STATE["status"] = "booting"
        VM_LAB_STATE["started_at"] = datetime.utcnow().isoformat()
        cfg = config.VM_LAB
        VM_LAB_STATE["stage"] = {
            **config.VM_STAGE,
            "status": "active",
            "hint": config.VM_STAGE["hint"].format(attacker_ip=cfg["attacker_ip"]),
        }
    threading.Thread(target=_vm_boot_and_arm, daemon=True).start()
    return jsonify({
        "status": "starting",
        "attack_in_seconds": config.VM_LAB["attack_delay_seconds"],
        "lab_time_limit_minutes": config.VM_LAB["lab_time_limit_minutes"],
    })


@app.route("/api/vmlab/status")
def vm_status():
    s = VM_LAB_STATE
    elapsed = 0
    if s["started_at"]:
        elapsed = int((datetime.utcnow()
                       - datetime.fromisoformat(s["started_at"])).total_seconds())
    stage = None
    if s["stage"]:
        stage = {
            "number": s["stage"]["number"],
            "title": s["stage"]["title"],
            "points": s["stage"]["points"],
            "status": s["stage"]["status"],
            "hint": s["stage"]["hint"] if s["stage"]["status"] in ("active", "solved") else None,
        }
    return jsonify({
        "active": s["active"],
        "status": s["status"],
        "message": s["message"],
        "elapsed_seconds": elapsed,
        "attack_live": s["attack_live"],
        "score": s["score"],
        "stage": stage,
        "target_ip": config.VM_LAB["target_ip"],
        "attacker_ip": config.VM_LAB["attacker_ip"],
    })


@app.route("/api/vmlab/stop", methods=["POST"])
def vm_stop_route():
    threading.Thread(target=_vm_stop, daemon=True).start()
    return jsonify({"status": "stopping"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
