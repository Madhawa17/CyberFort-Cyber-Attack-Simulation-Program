"""
CyberFort — persistence layer (SQLite, standard library only).
=============================================================
The lab's live state lives in the in-memory RANGE dict in app.py, which is
perfect for driving one running box but forgets everything the moment the
server restarts. This module adds a real, durable record of what the DoS lab
actually did, so the platform can show operation history, aggregate stats and
a leaderboard — the "coding story" behind the attack demo.

Two tables:

  lab_sessions   one row per spawned defense lab (the attack run itself):
                 who ran it, when, the target/attacker IPs, how it ended,
                 the final score and how long it took to block the flood.

  attack_events  an append-only timeline for each session: spawn, the flood
                 starting, the attacker IP being identified, the firewall
                 block landing, the flood stopping, the lab ending. This is
                 what powers the per-session event log in the UI.

Everything is best-effort from app.py's point of view: a DB error must never
take down a running lab, so callers wrap these in try/except. We use a short
-lived connection per call (check_same_thread is irrelevant then) because the
Flask app is threaded and APScheduler fires jobs on worker threads.
"""

import os
import sqlite3
import uuid
from datetime import datetime

# The database file sits next to app.py. Override with CF_DB_PATH if you want
# it elsewhere (e.g. a tmpfs for throwaway demo runs).
DB_PATH = os.environ.get(
    "CF_DB_PATH",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "cyberfort.db"),
)

# Callsigns handed to anonymous lab runs, so the leaderboard reads like a
# roster instead of a list of UUIDs.
_CALLSIGNS = [
    "Sentinel", "Bulwark", "Ironside", "Nightwatch", "Aegis", "Rampart",
    "Vanguard", "Bastion", "Warden", "Citadel", "Paladin", "Gatekeeper",
]


def _now() -> str:
    return datetime.utcnow().isoformat()


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    """Create the schema if it does not exist, then seed a little demo history
    the first time so the dashboard is never empty during a presentation."""
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS lab_sessions (
                id             TEXT PRIMARY KEY,
                operative      TEXT NOT NULL,
                box_id         TEXT NOT NULL,
                box_name       TEXT NOT NULL,
                target_ip      TEXT,
                attacker_ip    TEXT,
                started_at     TEXT NOT NULL,
                stopped_at     TEXT,
                duration_secs  INTEGER,
                block_secs     INTEGER,      -- time from flood start to block
                peak_pps       INTEGER,
                score          INTEGER NOT NULL DEFAULT 0,
                outcome        TEXT NOT NULL DEFAULT 'running'
                               -- running | mitigated | stopped | timeout
            );

            CREATE TABLE IF NOT EXISTS attack_events (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id  TEXT NOT NULL,
                ts          TEXT NOT NULL,
                event_type  TEXT NOT NULL,
                detail      TEXT,
                pps         INTEGER,
                FOREIGN KEY (session_id) REFERENCES lab_sessions(id)
                    ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_events_session
                ON attack_events(session_id, id);
            CREATE INDEX IF NOT EXISTS idx_sessions_started
                ON lab_sessions(started_at DESC);
            """
        )
        row = conn.execute("SELECT COUNT(*) AS n FROM lab_sessions").fetchone()
        if row["n"] == 0:
            _seed(conn)


def _seed(conn: sqlite3.Connection) -> None:
    """A handful of finished runs so the Ops Log, stats and leaderboard have
    something to show before the presenter spawns a fresh lab."""
    demo = [
        # operative,   block_secs, peak_pps, score, outcome
        ("Sentinel",    38, 2048, 125, "mitigated"),
        ("Ironside",    71, 1994, 100, "mitigated"),
        ("Nightwatch",  52, 2101, 125, "mitigated"),
        ("Rampart",   None, 2033,   25, "timeout"),
        ("Aegis",       44, 1972, 125, "mitigated"),
        ("Warden",      95, 2066, 100, "mitigated"),
    ]
    base = datetime.utcnow()
    for i, (op, block, pps, score, outcome) in enumerate(demo):
        sid = str(uuid.uuid4())
        # space the demo runs out over the last few hours
        started = base.replace(microsecond=0).isoformat()
        dur = (block + 40) if block else 1800
        conn.execute(
            """INSERT INTO lab_sessions
               (id, operative, box_id, box_name, target_ip, attacker_ip,
                started_at, stopped_at, duration_secs, block_secs, peak_pps,
                score, outcome)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (sid, op, "bulwark", "Bulwark", "192.168.56.20", "192.168.56.1",
             started, started, dur, block, pps, score, outcome),
        )
        events = [(sid, started, "spawn", "Bulwark VM spawned", None),
                  (sid, started, "attack_start", "UDP flood launched", pps)]
        if block is not None:
            events.append((sid, started, "checkpoint_solved",
                           "Attacker IP 192.168.56.1 identified", None))
            events.append((sid, started, "mitigation_detected",
                           "Firewall block rule detected", None))
        events.append((sid, started, "session_stop", f"Lab ended ({outcome})", None))
        conn.executemany(
            """INSERT INTO attack_events (session_id, ts, event_type, detail, pps)
               VALUES (?,?,?,?,?)""",
            events,
        )


def next_callsign() -> str:
    """Pick a callsign for a new run: the least-recently-used one, suffixed so
    repeats stay distinct (Sentinel, Sentinel-2, …)."""
    with _connect() as conn:
        used = [r["operative"] for r in
                conn.execute("SELECT operative FROM lab_sessions").fetchall()]
    for name in _CALLSIGNS:
        if name not in used:
            return name
    # all taken at least once — number the next one
    base = _CALLSIGNS[len(used) % len(_CALLSIGNS)]
    return f"{base}-{len(used) // len(_CALLSIGNS) + 1}"


# --------------------------------------------------------------------------- #
# Session lifecycle
# --------------------------------------------------------------------------- #

def start_session(box_id: str, box_name: str, target_ip: str,
                  attacker_ip: str, operative: str | None = None) -> str:
    """Record a newly spawned defense lab and return its session id."""
    sid = str(uuid.uuid4())
    op = operative or next_callsign()
    with _connect() as conn:
        conn.execute(
            """INSERT INTO lab_sessions
               (id, operative, box_id, box_name, target_ip, attacker_ip,
                started_at, outcome)
               VALUES (?,?,?,?,?,?,?,'running')""",
            (sid, op, box_id, box_name, target_ip, attacker_ip, _now()),
        )
    log_event(sid, "spawn", f"{box_name} VM spawned")
    return sid


def log_event(session_id: str, event_type: str,
              detail: str | None = None, pps: int | None = None) -> None:
    """Append one timeline event for a session."""
    if not session_id:
        return
    with _connect() as conn:
        conn.execute(
            """INSERT INTO attack_events (session_id, ts, event_type, detail, pps)
               VALUES (?,?,?,?,?)""",
            (session_id, _now(), event_type, detail, pps),
        )
        if event_type == "attack_start" and pps:
            # keep the session's peak flood rate in sync
            conn.execute(
                "UPDATE lab_sessions SET peak_pps = MAX(COALESCE(peak_pps,0), ?) "
                "WHERE id = ?",
                (pps, session_id),
            )


def finish_session(session_id: str, outcome: str, score: int) -> None:
    """Close out a session: stamp the end time, duration, time-to-block and
    final score. Idempotent-ish — safe to call once per run on stop."""
    if not session_id:
        return
    with _connect() as conn:
        row = conn.execute(
            "SELECT started_at FROM lab_sessions WHERE id = ?", (session_id,)
        ).fetchone()
        if not row:
            return
        now = datetime.utcnow()
        started = datetime.fromisoformat(row["started_at"])
        duration = int((now - started).total_seconds())

        # time-to-block = flood start -> mitigation detected, if both happened
        ev = conn.execute(
            """SELECT event_type, ts FROM attack_events
               WHERE session_id = ? AND event_type IN
                     ('attack_start','mitigation_detected')
               ORDER BY id""",
            (session_id,),
        ).fetchall()
        starts = {e["event_type"]: e["ts"] for e in ev}
        block_secs = None
        if "attack_start" in starts and "mitigation_detected" in starts:
            block_secs = int(
                (datetime.fromisoformat(starts["mitigation_detected"])
                 - datetime.fromisoformat(starts["attack_start"])).total_seconds()
            )

        conn.execute(
            """UPDATE lab_sessions
               SET stopped_at = ?, duration_secs = ?, block_secs = ?,
                   score = ?, outcome = ?
               WHERE id = ?""",
            (now.isoformat(), duration, block_secs, score, outcome, session_id),
        )
    log_event(session_id, "session_stop", f"Lab ended ({outcome})")


# --------------------------------------------------------------------------- #
# Reads for the API
# --------------------------------------------------------------------------- #

def recent_sessions(limit: int = 20) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM lab_sessions ORDER BY started_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def session_events(session_id: str) -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT ts, event_type, detail, pps FROM attack_events "
            "WHERE session_id = ? ORDER BY id",
            (session_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def leaderboard(limit: int = 10) -> list[dict]:
    """Best defensive runs: highest score, then fastest block."""
    with _connect() as conn:
        rows = conn.execute(
            """SELECT operative, score, block_secs, peak_pps, outcome, started_at
               FROM lab_sessions
               WHERE outcome = 'mitigated'
               ORDER BY score DESC,
                        CASE WHEN block_secs IS NULL THEN 1 ELSE 0 END,
                        block_secs ASC
               LIMIT ?""",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def stats() -> dict:
    """Aggregates for the dashboard cards."""
    with _connect() as conn:
        row = conn.execute(
            """SELECT
                 COUNT(*)                                         AS total_sessions,
                 SUM(CASE WHEN outcome='mitigated' THEN 1 ELSE 0 END) AS mitigated,
                 MAX(score)                                       AS best_score,
                 AVG(score)                                       AS avg_score,
                 AVG(block_secs)                                  AS avg_block,
                 MIN(block_secs)                                  AS fastest_block,
                 MAX(peak_pps)                                    AS peak_pps
               FROM lab_sessions"""
        ).fetchone()
        events = conn.execute(
            "SELECT COUNT(*) AS n FROM attack_events"
        ).fetchone()["n"]
    total = row["total_sessions"] or 0
    mitigated = row["mitigated"] or 0
    return {
        "totalSessions": total,
        "mitigated": mitigated,
        "successRate": round((mitigated / total) * 100) if total else 0,
        "bestScore": row["best_score"] or 0,
        "avgScore": round(row["avg_score"] or 0),
        "avgBlockSecs": round(row["avg_block"]) if row["avg_block"] else None,
        "fastestBlockSecs": row["fastest_block"],
        "peakPps": row["peak_pps"] or 0,
        "totalEvents": events,
    }
