import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  MODULES,
  LESSONS,
  LESSON_BY_ID,
  FIRST_LESSON_ID,
  lessonIndex,
  ATTACKER_IP
} from "../curriculum";
import { LabHud } from "./LabHud";
import { AlertBanner } from "./AlertBanner";
import { VmMonitor } from "./VmMonitor";
import { DefenseLessonPanel } from "./DefenseLessonPanel";

const TYPE_ICON = {
  observe: "◉",
  video: "▶",
  reading: "📖",
  quiz: "❓",
  lab: "⚑",
  exam: "🎓",
  certificate: "🏅"
};

// ---------------------------------------------------------------- showcase
function AttackShowcase() {
  const [pps, setPps] = useState(14820);
  useEffect(() => {
    const id = window.setInterval(() => {
      setPps(13900 + Math.floor(Math.random() * 1600));
    }, 700);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="vm-monitor is-under-attack" style={{ borderRadius: 8 }}>
      <div className="vm-monitor__bezel">
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--danger-500)" }} />
          <span>⚠ Network Attack Monitor — eth0 (LIVE)</span>
        </div>
        <span className="mono" style={{ fontSize: 11, color: "var(--danger-300)" }}>FLOOD IN PROGRESS</span>
      </div>
      <div style={{ padding: 20 }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Inbound Packet Rate</div>
        <div className="mono" style={{ fontSize: 44, fontWeight: 800, color: "var(--danger-500)", lineHeight: 1.1 }}>
          {pps.toLocaleString()} <span style={{ fontSize: 18 }}>pkt/s</span>
        </div>
        <div style={{ marginTop: 10, display: "flex", gap: 24, flexWrap: "wrap", fontSize: 13 }}>
          <div>Source IP: <strong className="mono" style={{ color: "var(--accent-400)" }}>{ATTACKER_IP}</strong></div>
          <div>Target Port: <strong className="mono">80 / 443</strong></div>
          <div style={{ color: "var(--danger-300)" }}>Service degraded · dropping connections</div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- command
function CommandBlock({ command, attackerIp, onCopyText }) {
  const text =
    attackerIp && command.text.includes(ATTACKER_IP)
      ? command.text.replaceAll(ATTACKER_IP, attackerIp)
      : command.text;
  return (
    <div className="cmd-block" style={{ maxWidth: 760, margin: "0 0 16px" }}>
      <div className="cmd-block__head">
        <span>{command.title}</span>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => onCopyText(text)}>
          Copy
        </button>
      </div>
      <pre className="cmd-block__pre">{text}</pre>
    </div>
  );
}

// ---------------------------------------------------------------- quiz
function Quiz({ questions, onAllCorrect }) {
  const [answers, setAnswers] = useState({});
  const [checked, setChecked] = useState(false);
  const allCorrect = questions.every((q, i) => answers[i] === q.correct);

  function submit(e) {
    e.preventDefault();
    setChecked(true);
    if (questions.every((q, i) => answers[i] === q.correct)) onAllCorrect();
  }

  return (
    <form onSubmit={submit} style={{ maxWidth: 760 }}>
      {questions.map((q, i) => {
        const picked = answers[i];
        const right = checked && picked === q.correct;
        const wrong = checked && picked && picked !== q.correct;
        return (
          <div key={i} className="ds-card" style={{ padding: 16, marginBottom: 12 }}>
            <div className="mono" style={{ fontSize: 11, color: "var(--cyber-cyan)", marginBottom: 6 }}>
              // QUESTION {i + 1}
            </div>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 10 }}>{q.q}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {q.options.map((opt) => (
                <label
                  key={opt.id}
                  style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "8px 10px",
                    background: picked === opt.id ? "var(--accent-soft)" : "var(--bg-surface)",
                    border: `1px solid ${picked === opt.id ? "var(--accent-border)" : "var(--border-subtle)"}`,
                    cursor: "pointer", fontSize: 13
                  }}
                >
                  <input
                    type="radio"
                    name={`q${i}`}
                    checked={picked === opt.id}
                    onChange={() => setAnswers((a) => ({ ...a, [i]: opt.id }))}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            {right && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: "var(--success-300)" }}>
                ✓ Correct.{q.explain ? ` ${q.explain}` : ""}
              </div>
            )}
            {wrong && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: "var(--danger-300)" }}>
                Not quite — try again.
              </div>
            )}
          </div>
        );
      })}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button type="submit" className="btn btn--secondary btn--sm">Check Answers</button>
        {checked && allCorrect && (
          <span style={{ fontSize: 13, color: "var(--success-300)" }}>All correct — lesson complete!</span>
        )}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- exam
function Exam({ questions, passPct, onPass }) {
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const score = questions.reduce((n, q, i) => n + (answers[i] === q.correct ? 1 : 0), 0);
  const pct = Math.round((score / questions.length) * 100);
  const passed = pct >= passPct;

  function submit(e) {
    e.preventDefault();
    setSubmitted(true);
    const s = questions.reduce((n, q, i) => n + (answers[i] === q.correct ? 1 : 0), 0);
    if (Math.round((s / questions.length) * 100) >= passPct) onPass();
  }

  return (
    <form onSubmit={submit} style={{ maxWidth: 760 }}>
      {submitted && (
        <div
          className="ds-card"
          style={{
            padding: 16, marginBottom: 14, textAlign: "center",
            borderColor: passed ? "var(--success-border)" : "var(--danger-border)",
            background: passed ? "var(--success-soft)" : "var(--danger-soft)"
          }}
        >
          <div className="mono" style={{ fontSize: 28, fontWeight: 800, color: passed ? "var(--success-300)" : "var(--danger-300)" }}>
            {pct}%
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            {score}/{questions.length} correct · pass mark {passPct}%
            {passed ? " — PASSED! Your certificate is unlocked below." : " — not yet. Review and try again."}
          </div>
        </div>
      )}
      {questions.map((q, i) => {
        const picked = answers[i];
        const right = submitted && picked === q.correct;
        const wrong = submitted && picked && picked !== q.correct;
        return (
          <div
            key={i}
            className="ds-card"
            style={{
              padding: 14, marginBottom: 10,
              borderColor: right ? "var(--success-border)" : wrong ? "var(--danger-border)" : undefined
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 8 }}>
              {i + 1}. {q.q}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {q.options.map((opt) => (
                <label key={opt.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, cursor: "pointer" }}>
                  <input
                    type="radio"
                    name={`e${i}`}
                    checked={picked === opt.id}
                    onChange={() => setAnswers((a) => ({ ...a, [i]: opt.id }))}
                  />
                  <span style={{ color: submitted && opt.id === q.correct ? "var(--success-300)" : "inherit" }}>
                    {opt.label}
                  </span>
                </label>
              ))}
            </div>
          </div>
        );
      })}
      <button type="submit" className="btn btn--primary">
        {submitted ? "Re-submit Exam" : "Submit Final Exam"}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------- certificate
function Certificate({ unlocked, onGoToExam }) {
  const [name, setName] = useState("");
  if (!unlocked) {
    return (
      <div className="ds-card" style={{ padding: 28, textAlign: "center", maxWidth: 620 }}>
        <div style={{ fontSize: 40, marginBottom: 8 }}>🔒</div>
        <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: "0 0 8px", fontSize: 20 }}>
          Certificate Locked
        </h2>
        <p style={{ color: "var(--text-secondary)", fontSize: 13.5, margin: "0 0 16px" }}>
          Pass the Final Exam (70% or higher) to unlock your CyberFort DoS Defense certificate.
        </p>
        <button type="button" className="btn btn--primary" onClick={onGoToExam}>
          Go to the Final Exam
        </button>
      </div>
    );
  }
  return (
    <div style={{ maxWidth: 760 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14, flexWrap: "wrap" }}>
        <input
          type="text"
          className="input-mono"
          placeholder="Type your name for the certificate"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ flex: 1, minWidth: 220 }}
          aria-label="Name on certificate"
        />
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>
      <div className="certificate">
        <div className="certificate__frame">
          <div className="certificate__kicker mono">CYBERFORT RANGE // ACADEMY</div>
          <div className="certificate__title">Certificate of Completion</div>
          <div className="certificate__sub">This certifies that</div>
          <div className="certificate__name">{name.trim() || "CyberFort Operative"}</div>
          <div className="certificate__sub">has successfully completed</div>
          <div className="certificate__course">Denial-of-Service Defense · Blue Team Operations</div>
          <div className="certificate__seal">✦ HELD ✦</div>
          <div className="certificate__foot mono">
            <span>CyberFort Core Faculty</span>
            <span>NET-SENTINEL · TIER 02</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- lab gate
// Every lab ends here: the student pastes command output (or writes a short
// explanation) to prove they did the work before the module lets them move on.
function LabGate({ gate, done, onPass, onBack }) {
  const [text, setText] = useState("");
  const [state, setState] = useState(null); // "pass" | "fail" | null

  function check(e) {
    e.preventDefault();
    const t = text.trim();
    const hasKeyword = (gate.mustInclude || []).some((k) =>
      t.toLowerCase().includes(String(k).toLowerCase())
    );
    const longEnough = t.length >= (gate.minChars ?? 30);
    if (hasKeyword || longEnough) {
      setState("pass");
      onPass();
    } else {
      setState("fail");
    }
  }

  const passed = state === "pass" || done;

  return (
    <>
      <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 21 }}>
        {gate.title || "Submit Your Findings"}
      </h2>
      <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>{gate.prompt}</p>
      <form onSubmit={check} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <textarea
          className="input-mono"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder="Paste command output here, or write your explanation…"
          aria-label="Your lab findings"
          style={{ width: "100%", resize: "vertical", minHeight: 110, padding: 10, lineHeight: 1.5 }}
        />
        <div className="step-foot">
          {onBack ? (
            <button type="button" className="btn btn--ghost" onClick={onBack}>← Back</button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn--primary">
            {passed ? "Re-submit" : "Submit & complete"}
          </button>
        </div>
      </form>
      {passed && (
        <div
          style={{
            padding: 12, borderRadius: 5, fontSize: 12.5,
            background: "var(--success-soft)", border: "1px solid var(--success-border)",
            color: "var(--success-300)"
          }}
        >
          ✓ {gate.success || "Logged — lab complete. Use Complete & continue below."}
        </div>
      )}
      {state === "fail" && (
        <div style={{ fontSize: 12.5, color: "var(--danger-300)" }}>
          Paste the command output, or write a sentence or two explaining what you observed, then submit again.
        </div>
      )}
      {gate.hint && (
        <details style={{ fontSize: 12, color: "var(--text-secondary)" }}>
          <summary style={{ cursor: "pointer" }}>Show hint</summary>
          <div style={{ marginTop: 6 }}>{gate.hint}</div>
        </details>
      )}
    </>
  );
}

// ---------------------------------------------------------------- practice lab
// A guided, hands-on drill the student runs on their OWN machine (no VM). Each
// lab carries its own unique mission steps + a verify gate, all data-driven.
function PracticeLab({ lesson, onCopyText, done, onComplete }) {
  const steps = lesson.mission || [];
  const total = steps.length + 1; // mission steps + the verify gate
  const [step, setStep] = useState(0);
  const isGate = step >= steps.length;

  return (
    <aside className="lesson-panel" aria-label="Guided mission">
      <div className="lesson-panel__head">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="kinetic-heading kinetic-heading--accent" style={{ fontSize: 13 }}>
            Guided Mission
          </span>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>
            Step {Math.min(step + 1, total)} of {total}
          </span>
        </div>
        <ol className="progress-rail" style={{ listStyle: "none", padding: 0, margin: "10px 0 0" }}>
          {[...steps.map((s) => s.title), "Verify"].map((label, i) => {
            const stepDone = i < step || (i === steps.length && done);
            const current = i === step;
            return (
              <li key={i}>
                <button
                  type="button"
                  className={`rail-step ${current ? "is-current" : ""} ${stepDone ? "is-done" : ""}`}
                  onClick={() => setStep(i)}
                  style={{ width: "100%" }}
                >
                  <span className="rail-step__dot">{stepDone ? "✓" : i + 1}</span>
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="lesson-panel__body">
        {lesson.objective && step === 0 && (
          <div
            style={{
              padding: 12, borderRadius: 5, fontSize: 12.5, color: "var(--text-secondary)",
              background: "var(--accent-soft)", border: "1px solid var(--accent-border)"
            }}
          >
            <strong style={{ color: "var(--accent-400)", display: "block", marginBottom: 4 }}>
              Mission objective
            </strong>
            {lesson.objective}
          </div>
        )}

        {!isGate && steps[step] && (
          <>
            <h2 className="kinetic-heading kinetic-heading--white" style={{ margin: 0, fontSize: 21 }}>
              {steps[step].title}
            </h2>
            {steps[step].body && (
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)" }}>{steps[step].body}</p>
            )}
            {steps[step].command && (
              <CommandBlock command={steps[step].command} attackerIp={null} onCopyText={onCopyText || (() => {})} />
            )}
            {steps[step].note && (
              <div
                style={{
                  padding: 10, borderRadius: 5, fontSize: 12, color: "var(--text-secondary)",
                  background: "var(--danger-soft)", border: "1px solid var(--danger-border)"
                }}
              >
                ⚠ {steps[step].note}
              </div>
            )}
            <div className="step-foot">
              <button type="button" className="btn btn--ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                ← Back
              </button>
              <button type="button" className="btn btn--primary" onClick={() => setStep((s) => s + 1)}>
                {step === steps.length - 1 ? "Finish steps → Verify" : "Continue"}
              </button>
            </div>
          </>
        )}

        {isGate && (
          <LabGate
            gate={lesson.gate || {}}
            done={done}
            onPass={onComplete}
            onBack={() => setStep(steps.length - 1)}
          />
        )}
      </div>
    </aside>
  );
}

// ================================================================ player
export function CoursePlayer({
  currentLessonId,
  onSelectLesson,
  completedIds,
  onMarkComplete,
  onNavigate,
  lab
}) {
  const lesson = LESSON_BY_ID[currentLessonId] || LESSON_BY_ID[FIRST_LESSON_ID];
  const idx = lessonIndex(lesson.id);
  const prev = idx > 0 ? LESSONS[idx - 1] : null;
  const next = idx < LESSONS.length - 1 ? LESSONS[idx + 1] : null;
  const isDone = completedIds.includes(lesson.id);
  const [examPassed, setExamPassed] = useState(false);

  const stageRef = useRef(null);
  useEffect(() => {
    // The window is the scroll container (not .course-stage), so after the
    // syllabus is scrolled down and a lesson is picked, move the viewport back
    // to the top — otherwise the new lesson opens off-screen and looks stuck.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [lesson.id]);

  const totalDone = completedIds.length;
  const pctAll = Math.round((totalDone / LESSONS.length) * 100);

  const attackerIp = lab?.status?.attackerIp || ATTACKER_IP;

  function go(id) {
    if (id) onSelectLesson(id);
  }
  function completeAndNext() {
    onMarkComplete(lesson.id);
    if (next) go(next.id);
  }

  return (
    <div className="course-shell course-shell--player">
      {/* ------------------------------------------------ scrollable syllabus */}
      <aside className="course-sidebar" aria-label="Course syllabus">
        <div>
          <div className="cp-telemetry-strip" style={{ fontSize: 10 }}>// DOS DEFENSE TRACK</div>
          <h2 style={{ fontSize: 15, fontWeight: 700, margin: "4px 0 0" }}>
            Denial-of-Service Defense
          </h2>
          <div style={{ marginTop: 8 }}>
            <div className="pbar"><div className="pbar-fill" style={{ width: `${pctAll}%` }} /></div>
            <div className="mono" style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 4 }}>
              {totalDone}/{LESSONS.length} lessons · {pctAll}%
            </div>
          </div>
        </div>

        {MODULES.map((m) => {
          const done = m.lessons.filter((l) => completedIds.includes(l.id)).length;
          const mPct = Math.round((done / m.lessons.length) * 100);
          return (
            <div key={m.id} className="module-group">
              <div className="module-group__head">
                <span className="module-group__kicker">
                  {m.code} · {done === m.lessons.length ? "Cleared" : `${mPct}%`}
                </span>
                <span className="mono" style={{ fontSize: 10, color: done === m.lessons.length ? "var(--success-300)" : "var(--accent-400)" }}>
                  {done}/{m.lessons.length}
                </span>
              </div>
              <div className="module-group__title">{m.title}</div>
              <div className="syllabus-list">
                {m.lessons.map((l, i) => {
                  const lDone = completedIds.includes(l.id);
                  const active = l.id === lesson.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      className={`syllabus-item ${lDone ? "is-done" : ""} ${active ? "is-active" : ""}`}
                      onClick={() => go(l.id)}
                    >
                      <span className="syllabus-check">{lDone ? "✓" : TYPE_ICON[l.type] || i + 1}</span>
                      <div>
                        <div className="syllabus-item__name">{l.title}</div>
                        <div className="syllabus-item__meta">
                          {l.type === "lab" ? (l.live ? "Live VM" : "Hands-on drill") : l.type[0].toUpperCase() + l.type.slice(1)} · {l.duration}
                          {l.points ? ` · ${l.points} pts` : ""}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </aside>

      {/* -------------------------------------------------------- lesson stage */}
      <main className="course-stage" ref={stageRef}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <span className="cp-telemetry-strip" style={{ fontSize: 11 }}>
            {lesson.moduleCode} · {(lesson.type || "").toUpperCase()} {isDone ? "· COMPLETED ✓" : ""}
          </span>
          <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
            Lesson {idx + 1} of {LESSONS.length}
          </span>
        </div>

        <h1 className="kinetic-heading kinetic-heading--accent" style={{ margin: "2px 0 4px", fontSize: 26 }}>
          {lesson.title}
        </h1>

        {/* ---- lesson body by type ---- */}
        {lesson.type === "observe" && (
          <>
            {lesson.intro && <p className="course-lede">{lesson.intro}</p>}
            {lesson.live && lab ? (
              <div className="lab-stack">
                <LabHud status={lab.status} elapsedSeconds={lab.elapsedSeconds} onStopAndReset={lab.onStopAndReset} />
                <AlertBanner status={lab.status} />
                {lab.status.boxState === "stopped" && (
                  <div className="ds-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      Spawn the Bulwark Windows VM to watch the real attack hit its desktop live.
                    </span>
                    <button type="button" className="btn btn--primary" onClick={() => lab.onSpawnBox("bulwark")}>
                      Spawn Bulwark ↗
                    </button>
                  </div>
                )}
                <VmMonitor status={lab.status} onRespawn={() => lab.onSpawnBox(lab.status.boxId || "bulwark")} onLiveMitigate={lab.onLiveMitigate} />
              </div>
            ) : (
              <AttackShowcase />
            )}
            {lesson.points && (
              <ul className="course-bullets">
                {lesson.points.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            )}
            {lesson.outro && <p className="course-lede">{lesson.outro}</p>}
          </>
        )}

        {lesson.type === "video" && (
          <>
            {lesson.summary && <p className="course-lede">{lesson.summary}</p>}
            <div style={{ position: "relative", width: "100%", maxWidth: 820, aspectRatio: "16/9", background: "#000", border: "1px solid var(--border-default)" }}>
              <iframe
                title={lesson.title}
                src={`https://www.youtube-nocookie.com/embed/${lesson.youtubeId}?rel=0&modestbranding=1`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
              />
            </div>
            {lesson.takeaways && (
              <>
                <h3 className="course-h3">Key takeaways</h3>
                <ul className="course-bullets">
                  {lesson.takeaways.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </>
            )}
          </>
        )}

        {lesson.type === "reading" && (
          <>
            {lesson.summary && <p className="course-lede">{lesson.summary}</p>}
            {lesson.sections?.map((sec) => (
              <div key={sec.heading} style={{ maxWidth: 760, marginBottom: 14 }}>
                <h3 className="course-h3">{sec.heading}</h3>
                {sec.body.map((para, i) => <p key={i} className="course-p">{para}</p>)}
              </div>
            ))}
            {lesson.command && (
              <CommandBlock command={lesson.command} attackerIp={attackerIp} onCopyText={lab?.onCopyText || (() => {})} />
            )}
            {lesson.links && (
              <div style={{ maxWidth: 760, marginBottom: 8 }}>
                <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 8 }}>// FURTHER READING</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {lesson.links.map((r) => (
                    <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer"
                       style={{ color: "var(--accent-400)", fontSize: 13, textDecoration: "none" }}>
                      ↗ {r.label}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {lesson.type === "quiz" && (
          <>
            <p className="course-lede">Answer every question correctly to complete this lesson.</p>
            <Quiz questions={lesson.questions} onAllCorrect={() => onMarkComplete(lesson.id)} />
          </>
        )}

        {lesson.type === "lab" && (
          <div className="lab-stack">
            {/* Every lab opens on the live Windows VM: the student spawns the
                Bulwark box and watches its desktop streamed in, then works the
                lab's own mission below. */}
            {lab && (
              <>
                <LabHud status={lab.status} elapsedSeconds={lab.elapsedSeconds} onStopAndReset={lab.onStopAndReset} />
                <AlertBanner status={lab.status} />
                {lab.status.boxState === "stopped" && (
                  <div className="ds-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                      The Bulwark Windows VM is not running yet. Spawn it to open the live desktop for this lab.
                    </span>
                    <button type="button" className="btn btn--primary" onClick={() => lab.onSpawnBox("bulwark")}>
                      Spawn Bulwark ↗
                    </button>
                  </div>
                )}
                <VmMonitor status={lab.status} onRespawn={() => lab.onSpawnBox(lab.status.boxId || "bulwark")} onLiveMitigate={lab.onLiveMitigate} />
              </>
            )}

            {lesson.live && lab ? (
              <>
                <DefenseLessonPanel
                  status={lab.status}
                  elapsedSeconds={lab.elapsedSeconds}
                  onChangeStep={lab.onChangeStep}
                  onSubmitCheckpoint={lab.onSubmitCheckpoint}
                  onSimulateMitigation={lab.onLiveMitigate}
                  onReplay={() => lab.onSpawnBox(lab.status.boxId || "bulwark")}
                  onOpenOffense={() => { onMarkComplete(lesson.id); go(next ? next.id : lesson.id); }}
                  onOpenVideo={() => go("m1-what-is-dos")}
                  onCopyText={lab.onCopyText}
                />
                {lesson.gate && (
                  <aside className="lesson-panel" aria-label="Lab debrief">
                    <div className="lesson-panel__body">
                      <LabGate gate={lesson.gate} done={isDone} onPass={() => onMarkComplete(lesson.id)} />
                    </div>
                  </aside>
                )}
              </>
            ) : (
              <PracticeLab
                lesson={lesson}
                onCopyText={lab?.onCopyText}
                done={isDone}
                onComplete={() => onMarkComplete(lesson.id)}
              />
            )}
          </div>
        )}

        {lesson.type === "exam" && (
          <>
            <p className="course-lede">
              Ten questions covering the whole course. Score {lesson.passPct}% or higher to unlock your certificate.
            </p>
            <Exam
              questions={lesson.questions}
              passPct={lesson.passPct}
              onPass={() => { setExamPassed(true); onMarkComplete(lesson.id); }}
            />
          </>
        )}

        {lesson.type === "certificate" && (
          <Certificate
            unlocked={examPassed || completedIds.includes("m5-exam")}
            onGoToExam={() => go("m5-exam")}
          />
        )}

        {/* ---- nav footer ---- */}
        <div className="course-nav">
          <button type="button" className="btn btn--ghost" disabled={!prev} onClick={() => go(prev && prev.id)}>
            ← {prev ? prev.title : "Start"}
          </button>
          <div style={{ display: "flex", gap: 8 }}>
            {lesson.type !== "lab" && lesson.type !== "certificate" && (
              <button
                type="button"
                className={`btn btn--sm ${isDone ? "btn--secondary" : "btn--ghost"}`}
                onClick={() => onMarkComplete(lesson.id)}
              >
                {isDone ? "Completed ✓" : "Mark complete"}
              </button>
            )}
            {next && lesson.type === "lab" && !isDone && (
              <button type="button" className="btn btn--primary" disabled title="Finish the lab mission to continue">
                Finish the lab to continue →
              </button>
            )}
            {next && !(lesson.type === "lab" && !isDone) && (
              <button type="button" className="btn btn--primary" onClick={completeAndNext}>
                {lesson.type === "certificate" ? "Next" : "Complete & continue"} →
              </button>
            )}
            {!next && (
              <button type="button" className="btn btn--primary" onClick={() => onNavigate("home")}>
                Finish · Back to Home
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
