import { useState, useEffect, useRef } from "react";
import { client, databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { motion, AnimatePresence } from "framer-motion";
import { getScheduleLabel, getHumanScheduleDescription } from "@/lib/scheduleUtils";
import { broadcastNotification } from "@/services/notification/notificationService";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const QUEST_COLL = "quiz_questions";
const DAILY_Q_COLL = "daily_questions"; // NEW collection for standalone daily questions

const GOLD = "#E8B84B";
const GOLD_DIM = "rgba(232,184,75,0.12)";

/* ─────────────────────────────────────────
   FONT INJECTION
───────────────────────────────────────── */
function useFonts() {
  useEffect(() => {
    if (!document.getElementById("qm-fonts")) {
      const l = document.createElement("link");
      l.id = "qm-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
  }, []);
}

/* ─────────────────────────────────────────
   DESIGN TOKENS
───────────────────────────────────────── */
const surface = "rgba(255,255,255,0.03)";
const border = "1px solid rgba(255,255,255,0.08)";
const textMuted = "rgba(255,255,255,0.4)";
const textDim = "rgba(255,255,255,0.25)";

const inputBase = {
  width: "100%", boxSizing: "border-box",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 7, padding: "8px 11px",
  color: "#fff", fontSize: 13, fontFamily: "'Inter', sans-serif",
  outline: "none", transition: "border-color 0.15s",
  colorScheme: "dark",
};

/* ─────────────────────────────────────────
   PRIMITIVES
───────────────────────────────────────── */
function Spinner({ size = 14, color = GOLD }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      style={{ animation: "qm-spin 0.75s linear infinite", flexShrink: 0 }}>
      <style>{`@keyframes qm-spin{to{transform:rotate(360deg)}}`}</style>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2.5"
        strokeDasharray="28 14" strokeLinecap="round" />
    </svg>
  );
}

function Toggle({ checked, onChange, disabled }) {
  return (
    <div onClick={(e) => { e.stopPropagation(); !disabled && onChange(!checked); }}
      style={{
        width: 34, height: 19, borderRadius: 10, flexShrink: 0,
        background: checked ? GOLD : "rgba(255,255,255,0.1)",
        border: `1.5px solid ${checked ? GOLD : "rgba(255,255,255,0.15)"}`,
        position: "relative", cursor: disabled ? "not-allowed" : "pointer",
        transition: "background 0.2s, border-color 0.2s",
      }}>
      <div style={{
        position: "absolute", top: 2, left: checked ? 14 : 2,
        width: 11, height: 11, borderRadius: "50%",
        background: checked ? "#111" : "rgba(255,255,255,0.4)",
        transition: "left 0.2s",
      }} />
    </div>
  );
}

function FInput({ value, onChange, placeholder, required, type = "text", min, style: extra }) {
  const [focused, setFocused] = useState(false);
  return (
    <input type={type} value={value} onChange={onChange}
      placeholder={placeholder} required={required} min={min}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ ...inputBase, borderColor: focused ? GOLD : "rgba(255,255,255,0.1)", ...extra }}
    />
  );
}

function Field({ label, hint, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <span style={{
        fontSize: 11, fontWeight: 500, color: textMuted,
        letterSpacing: "0.05em", textTransform: "uppercase"
      }}>{label}</span>
      {children}
      {hint && <span style={{ fontSize: 11, color: textDim, marginTop: 1 }}>{hint}</span>}
    </div>
  );
}

function SectionDivider({ label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "4px 0" }}>
      <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.07)" }} />
      <span style={{
        fontSize: 10, fontFamily: "'DM Mono', monospace", color: textDim,
        textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap"
      }}>{label}</span>
      <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.07)" }} />
    </div>
  );
}

function GoldBtn({ children, onClick, type = "button", disabled, small }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: small ? "6px 13px" : "8px 18px",
      borderRadius: 7, cursor: disabled ? "not-allowed" : "pointer",
      background: disabled ? GOLD_DIM : GOLD,
      border: `1.5px solid ${GOLD}`,
      color: disabled ? GOLD : "#111",
      fontSize: small ? 12 : 13, fontWeight: 600,
      opacity: disabled ? 0.7 : 1, transition: "all 0.15s",
      whiteSpace: "nowrap", flexShrink: 0,
    }}>{children}</button>
  );
}

function GhostBtn({ children, onClick, type = "button", disabled }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "6px 13px", borderRadius: 7,
      cursor: disabled ? "not-allowed" : "pointer",
      background: "transparent", border: "1px solid rgba(255,255,255,0.12)",
      color: textMuted, fontSize: 12, transition: "all 0.15s", whiteSpace: "nowrap",
    }}>{children}</button>
  );
}

function useToast() {
  const [toast, setToast] = useState(null);
  const show = (msg, type = "error") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };
  const el = (
    <AnimatePresence>
      {toast && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          style={{
            position: "fixed", top: 16, right: 16, zIndex: 600,
            padding: "10px 16px", borderRadius: 10, fontSize: 13, maxWidth: 320,
            background: toast.type === "success" ? "rgba(50,180,100,0.12)" : "rgba(220,60,60,0.12)",
            border: `1px solid ${toast.type === "success" ? "rgba(50,180,100,0.3)" : "rgba(220,60,60,0.3)"}`,
            color: toast.type === "success" ? "#5ce89b" : "#f47373",
            backdropFilter: "blur(8px)",
          }}>{toast.msg}
        </motion.div>
      )}
    </AnimatePresence>
  );
  return { show, el };
}

function ConfirmPopover({ message, onConfirm, onCancel }) {
  const ref = useRef();
  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) onCancel(); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [onCancel]);
  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, scale: 0.93, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.93, y: -4 }}
      transition={{ duration: 0.11 }}
      style={{
        position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 400,
        background: "#18181b", border: "1px solid rgba(220,60,60,0.3)",
        borderRadius: 10, padding: "13px 15px", width: 210,
        boxShadow: "0 10px 40px rgba(0,0,0,0.7)",
      }}>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "rgba(255,255,255,0.5)", lineHeight: 1.5 }}>
        {message}
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onCancel} style={{
          flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer",
          background: "transparent", border: "1px solid rgba(255,255,255,0.1)",
          color: "rgba(255,255,255,0.45)", fontSize: 12,
        }}>Cancel</button>
        <button onClick={onConfirm} style={{
          flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer",
          background: "rgba(220,60,60,0.15)", border: "1px solid rgba(220,60,60,0.3)",
          color: "#f47373", fontSize: 12, fontWeight: 600,
        }}>Confirm</button>
      </div>
    </motion.div>
  );
}

function StatusPill({ text, color, bgColor }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center",
      fontSize: 10, fontWeight: 600, letterSpacing: "0.04em",
      padding: "2px 7px", borderRadius: 20,
      color, background: bgColor, whiteSpace: "nowrap",
    }}>{text}</span>
  );
}

/* ─────────────────────────────────────────
   SCHEDULE SHARED HELPERS
───────────────────────────────────────── */
const SCHED_TYPES = [
  { value: "always", label: "Always on", icon: "∞" },
  { value: "fixed", label: "Fixed window", icon: "▤" },
  { value: "recurring", label: "Recurring", icon: "↻" },
];

function ScheduleTypeSelector({ value, onChange }) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: "repeat(3,1fr)",
      border, borderRadius: 8, overflow: "hidden",
    }}>
      {SCHED_TYPES.map((t, i) => {
        const active = value === t.value;
        return (
          <button key={t.value} type="button" onClick={() => onChange(t.value)} style={{
            padding: "10px 8px", border: "none",
            borderRight: i < 2 ? "1px solid rgba(255,255,255,0.08)" : "none",
            cursor: "pointer", textAlign: "center",
            background: active ? "rgba(232,184,75,0.10)" : surface,
            transition: "background 0.15s",
          }}>
            <div style={{ fontSize: 16, marginBottom: 3, color: active ? GOLD : textDim }}>{t.icon}</div>
            <div style={{ fontSize: 11, fontWeight: active ? 600 : 400, color: active ? GOLD : textMuted }}>{t.label}</div>
          </button>
        );
      })}
    </div>
  );
}

function ScheduleFields({ schedType, setSchedType, schedStart, setSchedStart, schedEnd, setSchedEnd, schedTz, setSchedTz, recFreq, setRecFreq, recStart, setRecStart, recEnd, setRecEnd, recDays, setRecDays }) {
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const toggleDay = (d) => setRecDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);

  const previewStr = getHumanScheduleDescription({
    schedule_type: schedType, schedule_start: schedStart, schedule_end: schedEnd,
    schedule_timezone: schedTz, recurring_frequency: recFreq,
    recurring_start_time: recStart, recurring_end_time: recEnd, recurring_days: recDays.join(","),
  });

  const TzSelect = () => (
    <Field label="Timezone">
      <select value={schedTz} onChange={(e) => setSchedTz(e.target.value)} style={{ ...inputBase, cursor: "pointer" }}>
        <option value="Asia/Kolkata" style={{ background: "#111" }}>India (Kolkata)</option>
        <option value="UTC" style={{ background: "#111" }}>UTC / GMT</option>
        <option value="America/New_York" style={{ background: "#111" }}>US East (New York)</option>
        <option value="Europe/London" style={{ background: "#111" }}>London (GMT/BST)</option>
        <option value="Asia/Dubai" style={{ background: "#111" }}>Dubai (GST)</option>
      </select>
    </Field>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <ScheduleTypeSelector value={schedType} onChange={setSchedType} />

      {schedType === "fixed" && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Start">
              <FInput type="datetime-local" value={schedStart} onChange={(e) => setSchedStart(e.target.value)} />
            </Field>
            <Field label="End">
              <FInput type="datetime-local" value={schedEnd} onChange={(e) => setSchedEnd(e.target.value)} />
            </Field>
          </div>
          <TzSelect />
        </motion.div>
      )}

      {schedType === "recurring" && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
          style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
            <Field label="Frequency">
              <select value={recFreq} onChange={(e) => setRecFreq(e.target.value)} style={{ ...inputBase, cursor: "pointer" }}>
                <option value="daily" style={{ background: "#111" }}>Daily</option>
                <option value="weekdays" style={{ background: "#111" }}>Weekdays only</option>
                <option value="weekends" style={{ background: "#111" }}>Weekends only</option>
                <option value="weekly" style={{ background: "#111" }}>Custom days</option>
              </select>
            </Field>
            <Field label="Window start">
              <FInput type="time" value={recStart} onChange={(e) => setRecStart(e.target.value)} />
            </Field>
            <Field label="Window end">
              <FInput type="time" value={recEnd} onChange={(e) => setRecEnd(e.target.value)} />
            </Field>
          </div>
          <TzSelect />
          {recFreq === "weekly" && (
            <div>
              <span style={{ fontSize: 11, color: textMuted, textTransform: "uppercase", letterSpacing: "0.05em", display: "block", marginBottom: 8 }}>Active days</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {DAYS.map(d => {
                  const on = recDays.includes(d);
                  return (
                    <button key={d} type="button" onClick={() => toggleDay(d)} style={{
                      fontSize: 11, padding: "4px 10px", borderRadius: 20,
                      border: `1px solid ${on ? GOLD : "rgba(255,255,255,0.12)"}`,
                      cursor: "pointer",
                      background: on ? "rgba(232,184,75,0.15)" : "transparent",
                      color: on ? GOLD : textMuted,
                      fontWeight: on ? 600 : 400, transition: "all 0.1s",
                    }}>{d.slice(0, 3)}</button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      )}

      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        padding: "9px 12px", borderRadius: 7,
        background: "rgba(232,184,75,0.05)",
        border: "1px dashed rgba(232,184,75,0.2)",
        fontSize: 12, color: "rgba(232,184,75,0.8)",
        fontFamily: "'DM Mono', monospace",
      }}>
        <span style={{ opacity: 0.6, flexShrink: 0 }}>→</span>
        <span>{previewStr || "Active always while master toggle is on"}</span>
      </div>
    </div>
  );
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      gap: 16, padding: "12px 14px",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
    }}>
      <div>
        <div style={{ fontSize: 13, color: "#fff", marginBottom: 2 }}>{label}</div>
        {description && <div style={{ fontSize: 11, color: textDim, lineHeight: 1.4 }}>{description}</div>}
      </div>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

/* ─────────────────────────────────────────
   EMPTY STATE
───────────────────────────────────────── */
function EmptyState({ icon, title, body, action }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      justifyContent: "center", textAlign: "center",
      padding: "48px 32px", gap: 10,
      border: "1px dashed rgba(255,255,255,0.08)", borderRadius: 12,
    }}>
      <div style={{ fontSize: 32, opacity: 0.15 }}>{icon}</div>
      <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "rgba(255,255,255,0.3)" }}>{title}</p>
      {body && <p style={{ margin: 0, fontSize: 12, color: textDim, maxWidth: 260, lineHeight: 1.6 }}>{body}</p>}
      {action}
    </div>
  );
}

/* ─────────────────────────────────────────
   QUIZ SIDEBAR ITEM  (unchanged)
───────────────────────────────────────── */
function QuizItem({ quiz, selected, onSelect, onToggle, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pill = getScheduleLabel(quiz);

  return (
    <div onClick={() => onSelect(quiz)} style={{
      position: "relative", padding: "11px 13px", borderRadius: 9,
      cursor: "pointer",
      background: selected ? GOLD_DIM : "transparent",
      border: `1px solid ${selected ? "rgba(232,184,75,0.3)" : "transparent"}`,
      transition: "all 0.15s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
        <p style={{
          margin: 0, flex: 1, fontSize: 13, fontWeight: 600,
          color: selected ? GOLD : "#fff",
          whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        }}>{quiz.title}</p>
        <div onClick={(e) => { e.stopPropagation(); onToggle(quiz); }}>
          <Toggle checked={quiz.is_active} onChange={() => { }} />
        </div>
        <div style={{ position: "relative" }}>
          <button onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
            style={{
              width: 24, height: 24, borderRadius: 5, cursor: "pointer", flexShrink: 0,
              background: "rgba(220,60,60,0.07)", border: "1px solid rgba(220,60,60,0.15)",
              color: "#f47373", display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 11,
            }}>✕</button>
          <AnimatePresence>
            {confirmDelete && (
              <ConfirmPopover
                message="Archive this quiz? It will be hidden from users."
                onConfirm={() => { setConfirmDelete(false); onDelete(quiz.$id); }}
                onCancel={() => setConfirmDelete(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
        <StatusPill text={pill.text} color={pill.color} bgColor={pill.bgColor} />
        {quiz.is_featured && <StatusPill text="Featured" color={GOLD} bgColor="rgba(232,184,75,0.12)" />}
        {quiz.category && quiz.category !== "Individual" && (
          <StatusPill text={quiz.category} color="#c084fc" bgColor="rgba(168,85,247,0.12)" />
        )}
        {quiz._questionCount !== undefined && (
          <span style={{ fontSize: 10, color: textDim }}>{quiz._questionCount} q</span>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   QUESTION CARD  (reusable for quiz + daily)
───────────────────────────────────────── */
function QuestionCard({ q, index, onEdit, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  let opts = [], pts = [];
  try { opts = JSON.parse(q.options); pts = JSON.parse(q.points_mapping); } catch { }

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      style={{ border, borderRadius: 10, padding: "14px 16px", background: surface }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {index !== undefined && (
            <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: textDim, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Q{index + 1}
            </span>
          )}
          <p style={{ margin: "4px 0 0", fontSize: 14, fontWeight: 600, color: "#fff", lineHeight: 1.4 }}>{q.question_text}</p>
        </div>
        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          <button onClick={() => onEdit(q)} style={{
            padding: "4px 10px", borderRadius: 6, cursor: "pointer",
            background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
            color: textMuted, fontSize: 11, fontFamily: "'DM Mono', monospace",
          }}>edit</button>
          <div style={{ position: "relative" }}>
            <button onClick={() => setConfirmDelete(true)} style={{
              padding: "4px 10px", borderRadius: 6, cursor: "pointer",
              background: "rgba(220,60,60,0.06)", border: "1px solid rgba(220,60,60,0.15)",
              color: "#f47373", fontSize: 11, fontFamily: "'DM Mono', monospace",
            }}>del</button>
            <AnimatePresence>
              {confirmDelete && (
                <ConfirmPopover
                  message="Permanently delete this question?"
                  onConfirm={() => { setConfirmDelete(false); onDelete(q.$id); }}
                  onCancel={() => setConfirmDelete(false)}
                />
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        {opts.map((opt, i) => {
          const isCorrect = i === (q.correct_option_index ?? -1);
          return (
            <div key={i} style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "6px 10px", borderRadius: 7,
              background: isCorrect ? "rgba(16,185,129,0.07)" : "rgba(255,255,255,0.025)",
              border: `1px solid ${isCorrect ? "rgba(16,185,129,0.25)" : "rgba(255,255,255,0.06)"}`,
              fontSize: 12,
              color: isCorrect ? "#10B981" : "rgba(255,255,255,0.6)",
            }}>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{opt}</span>
              <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: isCorrect ? "#10B981" : GOLD, marginLeft: 8, flexShrink: 0 }}>{pts[i] ?? 0}pt</span>
            </div>
          );
        })}
      </div>
      {q.explanation && (
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", gap: 6, fontSize: 11, color: "rgba(255,255,255,0.35)" }}>
          <span style={{ color: GOLD, flexShrink: 0 }}>💡</span>
          <span>{q.explanation}</span>
        </div>
      )}
    </motion.div>
  );
}

/* ─────────────────────────────────────────
   QUESTION FORM  (reusable)
───────────────────────────────────────── */
function QuestionForm({ editing, saving, onSubmit, onCancel, showOrderField = true }) {
  const [text, setText] = useState(editing?.question_text || "");
  const [order, setOrder] = useState(editing?.order || 1);
  const [correctIdx, setCorrectIdx] = useState(editing?.correct_option_index ?? 0);
  const [explanation, setExplanation] = useState(editing?.explanation || "");
  const [imageUrl, setImageUrl] = useState(editing?.image_url || "");
  const [opts, setOpts] = useState(() => {
    try { return JSON.parse(editing?.options || "null") || ["", "", "", ""]; }
    catch { return ["", "", "", ""]; }
  });
  const [pts, setPts] = useState(() => {
    try { return JSON.parse(editing?.points_mapping || "null") || [0, 0, 0, 0]; }
    catch { return [0, 0, 0, 0]; }
  });

  const addOpt = () => { setOpts([...opts, ""]); setPts([...pts, 0]); };
  const removeOpt = (i) => {
    if (opts.length <= 2) return;
    setOpts(opts.filter((_, x) => x !== i));
    setPts(pts.filter((_, x) => x !== i));
    if (correctIdx >= opts.length - 1) setCorrectIdx(0);
  };

  const handle = (e) => {
    if (e) e.preventDefault();
    if (!text.trim()) {
      alert("Question text is required.");
      return;
    }
    const emptyOpts = opts.filter(o => !o.trim());
    if (emptyOpts.length > 0) {
      alert("All options must be filled.");
      return;
    }
    onSubmit({ text, order: parseInt(order) || 1, opts, pts, correct_option_index: parseInt(correctIdx) || 0, explanation, image_url: imageUrl });
  };

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      style={{ background: surface, borderRadius: 10, padding: "18px 18px 14px", border, borderLeft: `3px solid ${GOLD}`, marginBottom: 4 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: GOLD, textTransform: "uppercase", letterSpacing: "0.08em" }}>
          {editing ? "Edit question" : "New question"}
        </span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: textDim, cursor: "pointer", fontSize: 18, lineHeight: 1, padding: 0 }}>×</button>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Field label="Question text">
          <FInput value={text} required placeholder="e.g. What is Emiway's real name?" onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field label="Image URL" hint="Optional, shown above the question">
          <FInput value={imageUrl} placeholder="https://..." onChange={(e) => setImageUrl(e.target.value)} />
        </Field>

        <div>
          <span style={{ fontSize: 11, fontWeight: 500, color: textMuted, letterSpacing: "0.05em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>
            Options: select the correct answer below
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {opts.map((opt, i) => (
              <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="radio" name="correct-opt" checked={correctIdx === i}
                  onChange={() => setCorrectIdx(i)}
                  style={{ cursor: "pointer", accentColor: "#10B981", flexShrink: 0 }} />
                <FInput value={opt} required placeholder={`Option ${i + 1}`}
                  onChange={(e) => { const n = [...opts]; n[i] = e.target.value; setOpts(n); }}
                  style={{ flex: 1 }} />
                <input type="number" value={pts[i]} min={0}
                  onChange={(e) => { const n = [...pts]; n[i] = parseInt(e.target.value) || 0; setPts(n); }}
                  placeholder="pts"
                  style={{ ...inputBase, width: 62, textAlign: "center", padding: "8px 6px" }} />
                <button type="button" onClick={() => removeOpt(i)} disabled={opts.length <= 2}
                  style={{
                    width: 26, height: 26, borderRadius: 5, flexShrink: 0,
                    cursor: opts.length <= 2 ? "not-allowed" : "pointer",
                    background: "rgba(220,60,60,0.06)", border: "1px solid rgba(220,60,60,0.15)",
                    color: "#f47373", opacity: opts.length <= 2 ? 0.3 : 1,
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13,
                  }}>✕</button>
              </div>
            ))}
            <button type="button" onClick={addOpt} style={{
              alignSelf: "flex-start", padding: "4px 12px", borderRadius: 6,
              cursor: "pointer", background: "transparent",
              border: "1px dashed rgba(255,255,255,0.15)",
              color: textMuted, fontSize: 12, marginTop: 2,
            }}>+ add option</button>
          </div>
        </div>

        <Field label="Explanation" hint="Shown after answering in education mode">
          <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)}
            placeholder="Emiway's real name is Bilal Shaikh..."
            style={{ ...inputBase, minHeight: 58, resize: "vertical" }} />
        </Field>

        {showOrderField && (
          <Field label="Sort order">
            <FInput type="number" value={order} min={1} onChange={(e) => setOrder(e.target.value)} style={{ maxWidth: 90 }} />
          </Field>
        )}

        <div style={{ display: "flex", gap: 8, paddingTop: 2 }}>
          <GoldBtn type="button" onClick={handle} disabled={saving} small>
            {saving ? <><Spinner size={12} color="#111" /> Saving…</> : "Save question"}
          </GoldBtn>
          <GhostBtn onClick={onCancel}>Cancel</GhostBtn>
        </div>
      </div>
    </motion.div>
  );
}

/* ─────────────────────────────────────────
   QUIZ SETTINGS FORM  (unchanged core logic)
───────────────────────────────────────── */
function QuizSettingsForm({ quiz, saving, onSave }) {
  const [title, setTitle] = useState(quiz?.title || "");
  const [slug, setSlug] = useState(quiz?.slug || "");
  const [desc, setDesc] = useState(quiz?.description || "");
  const [category, setCategory] = useState(quiz?.category || "Individual");
  const [active, setActive] = useState(quiz?.is_active ?? true);
  const [featured, setFeatured] = useState(quiz?.is_featured ?? false);
  const [xpReward, setXpReward] = useState(quiz?.xp_reward || 0);
  const [timeLimit, setTimeLimit] = useState(quiz?.time_limit_seconds || 0);
  const [showCorrect, setShowCorrect] = useState(quiz?.show_correct_answers ?? false);

  const [schedType, setSchedType] = useState(quiz?.schedule_type || "always");
  const [schedStart, setSchedStart] = useState(quiz?.schedule_start ? quiz.schedule_start.slice(0, 16) : "");
  const [schedEnd, setSchedEnd] = useState(quiz?.schedule_end ? quiz.schedule_end.slice(0, 16) : "");
  const [schedTz, setSchedTz] = useState(quiz?.schedule_timezone || "Asia/Kolkata");
  const [recFreq, setRecFreq] = useState(quiz?.recurring_frequency || "daily");
  const [recStart, setRecStart] = useState(quiz?.recurring_start_time || "");
  const [recEnd, setRecEnd] = useState(quiz?.recurring_end_time || "");
  const [recDays, setRecDays] = useState(() => quiz?.recurring_days ? quiz.recurring_days.split(",") : []);

  const [localQuestions, setLocalQuestions] = useState([]);
  const [editingLocalIdx, setEditingLocalIdx] = useState(null);
  const [showLocalForm, setShowLocalForm] = useState(false);

  useEffect(() => {
    if (!quiz) {
      setTitle(""); setSlug(""); setDesc(""); setCategory("Individual");
      setActive(true); setFeatured(false); setXpReward(0); setTimeLimit(0); setShowCorrect(false);
      setSchedType("always"); setSchedStart(""); setSchedEnd(""); setSchedTz("Asia/Kolkata");
      setRecFreq("daily"); setRecStart(""); setRecEnd(""); setRecDays([]);
      setLocalQuestions([]); setEditingLocalIdx(null); setShowLocalForm(false);
      return;
    }
    setTitle(quiz.title || ""); setSlug(quiz.slug || ""); setDesc(quiz.description || "");
    setCategory(quiz.category || "Individual"); setActive(quiz.is_active ?? true);
    setFeatured(quiz.is_featured ?? false); setXpReward(quiz.xp_reward || 0);
    setTimeLimit(quiz.time_limit_seconds || 0); setShowCorrect(quiz.show_correct_answers ?? false);
    setSchedType(quiz.schedule_type || "always");
    setSchedStart(quiz.schedule_start ? quiz.schedule_start.slice(0, 16) : "");
    setSchedEnd(quiz.schedule_end ? quiz.schedule_end.slice(0, 16) : "");
    setSchedTz(quiz.schedule_timezone || "Asia/Kolkata");
    setRecFreq(quiz.recurring_frequency || "daily");
    setRecStart(quiz.recurring_start_time || ""); setRecEnd(quiz.recurring_end_time || "");
    setRecDays(quiz.recurring_days ? quiz.recurring_days.split(",") : []);
  }, [quiz?.$id]);

  const handleAddLocalQuestion = (qData) => {
    setLocalQuestions(prev => [...prev, {
      $id: `local-${Date.now()}`,
      question_text: qData.text,
      options: JSON.stringify(qData.opts.filter(o => o.trim())),
      points_mapping: JSON.stringify(qData.pts),
      correct_option_index: qData.correct_option_index,
      explanation: qData.explanation,
      image_url: qData.image_url,
      order: qData.order,
    }].sort((a, b) => a.order - b.order));
    setShowLocalForm(false);
  };

  const handleUpdateLocalQuestion = (qData) => {
    setLocalQuestions(prev => prev.map((q, idx) => idx === editingLocalIdx ? {
      ...q,
      question_text: qData.text,
      options: JSON.stringify(qData.opts.filter(o => o.trim())),
      points_mapping: JSON.stringify(qData.pts),
      correct_option_index: qData.correct_option_index,
      explanation: qData.explanation,
      image_url: qData.image_url,
      order: qData.order,
    } : q).sort((a, b) => a.order - b.order));
    setEditingLocalIdx(null); setShowLocalForm(false);
  };

  const handle = (e) => {
    e.preventDefault();
    
    let finalStart = null;
    let finalEnd = null;
    let finalFreq = "none";
    let finalRecStart = "";
    let finalRecEnd = "";
    let finalRecDays = "";

    if (schedType === "fixed") {
      finalStart = schedStart ? new Date(schedStart).toISOString() : null;
      finalEnd = schedEnd ? new Date(schedEnd).toISOString() : null;
    } else if (schedType === "recurring") {
      finalFreq = recFreq;
      finalRecStart = recStart;
      finalRecEnd = recEnd;
      finalRecDays = recDays.join(",");
    }

    onSave({
      title, description: desc,
      slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-"),
      category: category.trim(),
      is_active: active, is_featured: featured,
      xp_reward: parseInt(xpReward) || 0,
      time_limit_seconds: parseInt(timeLimit) || 0,
      show_correct_answers: showCorrect,
      schedule_type: schedType,
      schedule_start: finalStart,
      schedule_end: finalEnd,
      schedule_timezone: schedTz,
      recurring_frequency: finalFreq,
      recurring_start_time: finalRecStart,
      recurring_end_time: finalRecEnd,
      recurring_days: finalRecDays,
    }, localQuestions);
  };

  return (
    <form onSubmit={handle} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <SectionDivider label="Basic info" />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="Title">
              <FInput value={title} required onChange={(e) => {
                setTitle(e.target.value);
                if (!quiz) setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "-"));
              }} />
            </Field>
            <Field label="Slug" hint="Used in the public URL">
              <FInput value={slug} required onChange={(e) => setSlug(e.target.value)} />
            </Field>
          </div>
          <Field label="Category / Group Name" hint="Leave 'Individual' for standalone quizzes">
            <FInput value={category} onChange={(e) => setCategory(e.target.value)} />
          </Field>
          <Field label="Description">
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)}
              placeholder="A brief description..."
              style={{ ...inputBase, minHeight: 64, resize: "vertical" }} />
          </Field>
        </div>
      </div>

      <div>
        <SectionDivider label="Game settings" />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="XP reward" hint="0 = award the user's actual score">
              <FInput type="number" min={0} value={xpReward} onChange={(e) => setXpReward(e.target.value)} />
            </Field>
            <Field label="Time limit" hint="Seconds, 0 means untimed">
              <FInput type="number" min={0} value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} />
            </Field>
          </div>
          <div style={{ border, borderRadius: 9, overflow: "hidden" }}>
            <ToggleRow label="Active" description="Master switch that overrides all schedule settings" checked={active} onChange={setActive} />
            <ToggleRow label="Featured quiz" description="Shown in the Featured section with a highlight badge" checked={featured} onChange={setFeatured} />
            <div style={{ padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <div>
                <div style={{ fontSize: 13, color: "#fff", marginBottom: 2 }}>Show correct answers</div>
                <div style={{ fontSize: 11, color: textDim, lineHeight: 1.4 }}>Reveal the right answer and explanation after each response</div>
              </div>
              <Toggle checked={showCorrect} onChange={setShowCorrect} />
            </div>
          </div>
        </div>
      </div>

      <div>
        <SectionDivider label="Schedule" />
        <div style={{ marginTop: 16 }}>
          <ScheduleFields
            schedType={schedType} setSchedType={setSchedType}
            schedStart={schedStart} setSchedStart={setSchedStart}
            schedEnd={schedEnd} setSchedEnd={setSchedEnd}
            schedTz={schedTz} setSchedTz={setSchedTz}
            recFreq={recFreq} setRecFreq={setRecFreq}
            recStart={recStart} setRecStart={setRecStart}
            recEnd={recEnd} setRecEnd={setRecEnd}
            recDays={recDays} setRecDays={setRecDays}
          />
        </div>
      </div>

      {!quiz && (
        <div style={{ marginTop: 8 }}>
          <SectionDivider label="Questions in this quiz" />
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: textMuted }}>{localQuestions.length} question{localQuestions.length !== 1 ? "s" : ""} added</span>
              <GoldBtn small onClick={() => { setEditingLocalIdx(null); setShowLocalForm(prev => !prev); }}>
                {showLocalForm && editingLocalIdx === null ? "✕ Cancel" : "+ Add question"}
              </GoldBtn>
            </div>
            <AnimatePresence>
              {showLocalForm && (
                <div style={{ margin: "4px 0" }}>
                  <QuestionForm
                    editing={editingLocalIdx !== null ? localQuestions[editingLocalIdx] : null}
                    saving={false}
                    onSubmit={editingLocalIdx !== null ? handleUpdateLocalQuestion : handleAddLocalQuestion}
                    onCancel={() => { setShowLocalForm(false); setEditingLocalIdx(null); }}
                  />
                </div>
              )}
            </AnimatePresence>
            {localQuestions.length === 0 ? (
              <EmptyState icon="?" title="No questions added yet" body="Add questions here or create the empty quiz first and add them after." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {localQuestions.map((q, idx) => (
                  <QuestionCard key={q.$id} q={q} index={idx}
                    onEdit={(q) => { setEditingLocalIdx(localQuestions.findIndex(x => x.$id === q.$id)); setShowLocalForm(true); }}
                    onDelete={(id) => setLocalQuestions(prev => prev.filter(q => q.$id !== id))}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <GoldBtn type="submit" disabled={saving}>
          {saving ? <><Spinner size={12} color="#111" /> Saving…</> :
            !quiz ? (localQuestions.length > 0 ? "Create Quiz & Questions" : "Create Empty Quiz") : "Save settings"}
        </GoldBtn>
      </div>
    </form>
  );
}

/* ═══════════════════════════════════════════════════
   NEW: DAILY QUESTION SIDEBAR ITEM
═══════════════════════════════════════════════════ */
function DailyQItem({ dq, selected, onSelect, onToggle, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pill = getScheduleLabel(dq);
  let opts = [];
  try { opts = JSON.parse(dq.options); } catch { }

  return (
    <div onClick={() => onSelect(dq)} style={{
      position: "relative", padding: "11px 13px", borderRadius: 9,
      cursor: "pointer",
      background: selected ? "rgba(129,140,248,0.1)" : "transparent",
      border: `1px solid ${selected ? "rgba(129,140,248,0.35)" : "transparent"}`,
      transition: "all 0.15s",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 5 }}>
        <p style={{
          margin: 0, flex: 1, fontSize: 13, fontWeight: 600,
          color: selected ? "#818cf8" : "#fff",
          whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        }}>{dq.question_text}</p>
        <div onClick={(e) => { e.stopPropagation(); onToggle(dq); }}>
          <Toggle checked={dq.is_active} onChange={() => { }} />
        </div>
        <div style={{ position: "relative" }}>
          <button onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
            style={{
              width: 24, height: 24, borderRadius: 5, cursor: "pointer", flexShrink: 0,
              background: "rgba(220,60,60,0.07)", border: "1px solid rgba(220,60,60,0.15)",
              color: "#f47373", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11,
            }}>✕</button>
          <AnimatePresence>
            {confirmDelete && (
              <ConfirmPopover
                message="Delete this daily question permanently?"
                onConfirm={() => { setConfirmDelete(false); onDelete(dq.$id); }}
                onCancel={() => setConfirmDelete(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
        <StatusPill text={pill.text} color={pill.color} bgColor={pill.bgColor} />
        {dq.is_featured && <StatusPill text="Featured" color={GOLD} bgColor="rgba(232,184,75,0.12)" />}
        <span style={{ fontSize: 10, color: textDim }}>{opts.length} opts</span>
        {dq.xp_reward > 0 && <span style={{ fontSize: 10, color: "#4ade80" }}>+{dq.xp_reward} XP</span>}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   NEW: DAILY QUESTION SETTINGS FORM
   Handles create + edit for a standalone daily question
═══════════════════════════════════════════════════ */
function DailyQForm({ dq, saving, onSave, onCancel }) {
  /* Question content */
  const [text, setText] = useState(dq?.question_text || "");
  const [imageUrl, setImageUrl] = useState(dq?.image_url || "");
  const [explanation, setExplanation] = useState(dq?.explanation || "");
  const [correctIdx, setCorrectIdx] = useState(dq?.correct_option_index ?? 0);
  const [opts, setOpts] = useState(() => {
    try { return JSON.parse(dq?.options || "null") || ["", "", "", ""]; }
    catch { return ["", "", "", ""]; }
  });
  const [pts, setPts] = useState(() => {
    try { return JSON.parse(dq?.points_mapping || "null") || [0, 0, 0, 0]; }
    catch { return [0, 0, 0, 0]; }
  });

  /* Metadata */
  const [active, setActive] = useState(dq?.is_active ?? true);
  const [featured, setFeatured] = useState(dq?.is_featured ?? false);
  const [showCorrect, setShowCorrect] = useState(dq?.show_correct_answers ?? false);
  const [xpReward, setXpReward] = useState(dq?.xp_reward || 0);

  /* Schedule */
  const [schedType, setSchedType] = useState(dq?.schedule_type || "always");
  const [schedStart, setSchedStart] = useState(dq?.schedule_start ? dq.schedule_start.slice(0, 16) : "");
  const [schedEnd, setSchedEnd] = useState(dq?.schedule_end ? dq.schedule_end.slice(0, 16) : "");
  const [schedTz, setSchedTz] = useState(dq?.schedule_timezone || "Asia/Kolkata");
  const [recFreq, setRecFreq] = useState(dq?.recurring_frequency || "daily");
  const [recStart, setRecStart] = useState(dq?.recurring_start_time || "");
  const [recEnd, setRecEnd] = useState(dq?.recurring_end_time || "");
  const [recDays, setRecDays] = useState(() => dq?.recurring_days ? dq.recurring_days.split(",") : []);

  const addOpt = () => { setOpts([...opts, ""]); setPts([...pts, 0]); };
  const removeOpt = (i) => {
    if (opts.length <= 2) return;
    setOpts(opts.filter((_, x) => x !== i));
    setPts(pts.filter((_, x) => x !== i));
    if (correctIdx >= opts.length - 1) setCorrectIdx(0);
  };

  const handle = (e) => {
    e.preventDefault();
    
    let finalStart = null;
    let finalEnd = null;
    let finalFreq = "none";
    let finalRecStart = "";
    let finalRecEnd = "";
    let finalRecDays = "";

    if (schedType === "fixed") {
      finalStart = schedStart ? new Date(schedStart).toISOString() : null;
      finalEnd = schedEnd ? new Date(schedEnd).toISOString() : null;
    } else if (schedType === "recurring") {
      finalFreq = recFreq;
      finalRecStart = recStart;
      finalRecEnd = recEnd;
      finalRecDays = recDays.join(",");
    }

    onSave({
      question_text: text,
      image_url: imageUrl,
      explanation,
      options: JSON.stringify(opts.filter(o => o.trim())),
      points_mapping: JSON.stringify(pts),
      correct_option_index: parseInt(correctIdx) || 0,
      is_active: active,
      is_featured: featured,
      show_correct_answers: showCorrect,
      xp_reward: parseInt(xpReward) || 0,
      schedule_type: schedType,
      schedule_start: finalStart,
      schedule_end: finalEnd,
      schedule_timezone: schedTz,
      recurring_frequency: finalFreq,
      recurring_start_time: finalRecStart,
      recurring_end_time: finalRecEnd,
      recurring_days: finalRecDays,
    });
  };

  return (
    <form onSubmit={handle} style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* ── QUESTION CONTENT ── */}
      <div>
        <SectionDivider label="Question content" />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          <Field label="Question text">
            <FInput value={text} required placeholder="e.g. What year did Emiway drop Machayenge?" onChange={(e) => setText(e.target.value)} />
          </Field>
          <Field label="Image URL" hint="Optional, shown above the question to users">
            <FInput value={imageUrl} placeholder="https://..." onChange={(e) => setImageUrl(e.target.value)} />
          </Field>

          <div>
            <span style={{ fontSize: 11, fontWeight: 500, color: textMuted, letterSpacing: "0.05em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>
              Options: select the correct answer below
            </span>
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {opts.map((opt, i) => (
                <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input type="radio" name="dq-correct-opt" checked={correctIdx === i}
                    onChange={() => setCorrectIdx(i)}
                    style={{ cursor: "pointer", accentColor: "#10B981", flexShrink: 0 }} />
                  <FInput value={opt} required placeholder={`Option ${i + 1}`}
                    onChange={(e) => { const n = [...opts]; n[i] = e.target.value; setOpts(n); }}
                    style={{ flex: 1 }} />
                  <input type="number" value={pts[i]} min={0}
                    onChange={(e) => { const n = [...pts]; n[i] = parseInt(e.target.value) || 0; setPts(n); }}
                    placeholder="pts"
                    style={{ ...inputBase, width: 62, textAlign: "center", padding: "8px 6px" }} />
                  <button type="button" onClick={() => removeOpt(i)} disabled={opts.length <= 2}
                    style={{
                      width: 26, height: 26, borderRadius: 5, flexShrink: 0,
                      cursor: opts.length <= 2 ? "not-allowed" : "pointer",
                      background: "rgba(220,60,60,0.06)", border: "1px solid rgba(220,60,60,0.15)",
                      color: "#f47373", opacity: opts.length <= 2 ? 0.3 : 1,
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13,
                    }}>✕</button>
                </div>
              ))}
              <button type="button" onClick={addOpt} style={{
                alignSelf: "flex-start", padding: "4px 12px", borderRadius: 6,
                cursor: "pointer", background: "transparent",
                border: "1px dashed rgba(255,255,255,0.15)",
                color: textMuted, fontSize: 12, marginTop: 2,
              }}>+ add option</button>
            </div>
          </div>

          <Field label="Explanation" hint="Revealed after user answers (if show correct answers is on)">
            <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)}
              placeholder="Emiway dropped Machayenge in..."
              style={{ ...inputBase, minHeight: 58, resize: "vertical" }} />
          </Field>
        </div>
      </div>

      {/* ── SETTINGS ── */}
      <div>
        <SectionDivider label="Settings" />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          <Field label="XP reward" hint="XP awarded to the user for answering this question">
            <FInput type="number" min={0} value={xpReward} onChange={(e) => setXpReward(e.target.value)} style={{ maxWidth: 120 }} />
          </Field>
          <div style={{ border, borderRadius: 9, overflow: "hidden" }}>
            <ToggleRow label="Active" description="Master switch that controls visibility to users" checked={active} onChange={setActive} />
            <ToggleRow label="Featured" description="Shown prominently in the Featured section" checked={featured} onChange={setFeatured} />
            <div style={{ padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <div>
                <div style={{ fontSize: 13, color: "#fff", marginBottom: 2 }}>Show correct answer</div>
                <div style={{ fontSize: 11, color: textDim, lineHeight: 1.4 }}>Reveal the right answer and explanation after the user responds</div>
              </div>
              <Toggle checked={showCorrect} onChange={setShowCorrect} />
            </div>
          </div>
        </div>
      </div>

      {/* ── SCHEDULE ── */}
      <div>
        <SectionDivider label="Schedule" />
        <div style={{ marginTop: 16 }}>
          <ScheduleFields
            schedType={schedType} setSchedType={setSchedType}
            schedStart={schedStart} setSchedStart={setSchedStart}
            schedEnd={schedEnd} setSchedEnd={setSchedEnd}
            schedTz={schedTz} setSchedTz={setSchedTz}
            recFreq={recFreq} setRecFreq={setRecFreq}
            recStart={recStart} setRecStart={setRecStart}
            recEnd={recEnd} setRecEnd={setRecEnd}
            recDays={recDays} setRecDays={setRecDays}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, paddingTop: 12, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <GoldBtn type="submit" disabled={saving}>
          {saving ? <><Spinner size={12} color="#111" /> Saving…</> : dq ? "Save changes" : "Create daily question"}
        </GoldBtn>
        {onCancel && <GhostBtn onClick={onCancel}>Cancel</GhostBtn>}
      </div>
    </form>
  );
}

/* ═══════════════════════════════════════════════════
   NEW: DAILY QUESTIONS PANEL (full standalone manager)
═══════════════════════════════════════════════════ */
function DailyQuestionsPanel() {
  const toast = useToast();
  const [dailyQs, setDailyQs] = useState([]);
  const [selectedDQ, setSelectedDQ] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, DAILY_Q_COLL, [
          Query.orderDesc("$createdAt"),
        ]);
        setDailyQs(res.documents.filter(q => !q.archived_at));
      } catch (err) {
        toast.show("Failed to load daily questions: " + err.message);
      } finally {
        setLoading(false);
      }
    })();

    // Realtime subscription for daily questions
    const channel = `databases.${DATABASE_ID}.collections.${DAILY_Q_COLL}.documents`;
    const unsubscribe = client.subscribe(channel, (response) => {
      const { events, payload } = response;
      if (events.some(e => e.includes(".create"))) {
        if (!payload.archived_at) {
          setDailyQs(prev => {
            if (prev.some(q => q.$id === payload.$id)) return prev;
            return [payload, ...prev];
          });
        }
      } else if (events.some(e => e.includes(".update"))) {
        if (payload.archived_at) {
          setDailyQs(prev => prev.filter(q => q.$id !== payload.$id));
          setSelectedDQ(prev => prev?.$id === payload.$id ? null : prev);
        } else {
          setDailyQs(prev => prev.map(q => q.$id === payload.$id ? payload : q));
          setSelectedDQ(prev => prev?.$id === payload.$id ? payload : prev);
        }
      } else if (events.some(e => e.includes(".delete"))) {
        setDailyQs(prev => prev.filter(q => q.$id !== payload.$id));
        setSelectedDQ(prev => prev?.$id === payload.$id ? null : prev);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSave = async (data) => {
    setSaving(true);
    try {
      if (selectedDQ) {
        const updated = await databases.updateDocument(DATABASE_ID, DAILY_Q_COLL, selectedDQ.$id, data);
        setDailyQs(prev => prev.map(q => q.$id === selectedDQ.$id ? updated : q));
        setSelectedDQ(updated);
        toast.show("Daily question saved.", "success");
      } else {
        const doc = await databases.createDocument(DATABASE_ID, DAILY_Q_COLL, "unique()", {
          ...data, archived_at: null,
        });
        setDailyQs(prev => [doc, ...prev]);
        setSelectedDQ(doc);
        setIsCreating(false);
        toast.show("Daily question created!", "success");
      }
    } catch (err) {
      toast.show("Save error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (dq) => {
    const original = dq.is_active;
    setDailyQs(prev => prev.map(q => q.$id === dq.$id ? { ...q, is_active: !original } : q));
    if (selectedDQ?.$id === dq.$id) setSelectedDQ(prev => ({ ...prev, is_active: !original }));
    try {
      const updated = await databases.updateDocument(DATABASE_ID, DAILY_Q_COLL, dq.$id, { is_active: !original });
      setDailyQs(prev => prev.map(q => q.$id === dq.$id ? updated : q));
      if (selectedDQ?.$id === dq.$id) setSelectedDQ(updated);
      
      if (!original) {
        try {
          await broadcastNotification({
            title: "New Daily Question Live! ⚡",
            message: `Attempt today's question: "${dq.question_text || 'Daily Quiz'}". Attempt now to maintain your daily streak!`,
            actionUrl: "/quiz"
          });
        } catch (pushErr) {
          console.warn("Auto daily Q push failed:", pushErr.message);
        }
      }
    } catch {
      setDailyQs(prev => prev.map(q => q.$id === dq.$id ? { ...q, is_active: original } : q));
      if (selectedDQ?.$id === dq.$id) setSelectedDQ(prev => ({ ...prev, is_active: original }));
      toast.show("Failed to update status.");
    }
  };

  const handleDelete = async (id) => {
    try {
      await databases.updateDocument(DATABASE_ID, DAILY_Q_COLL, id, { archived_at: new Date().toISOString() });
      setDailyQs(prev => prev.filter(q => q.$id !== id));
      if (selectedDQ?.$id === id) setSelectedDQ(null);
      toast.show("Daily question archived.", "success");
    } catch {
      toast.show("Failed to delete daily question.");
    }
  };

  const S = {
    shell: { display: "grid", gridTemplateColumns: "260px 1fr", minHeight: "calc(100vh - 64px)" },
    sidebar: { borderRight: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column" },
    sidebarHead: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 14px", borderBottom: "1px solid rgba(255,255,255,0.07)" },
    sidebarList: { flex: 1, overflowY: "auto", padding: "8px" },
    main: { display: "flex", flexDirection: "column", minHeight: 0 },
    tabBody: { padding: "24px 28px", flex: 1 },
  };

  const mainEmpty = !isCreating && !selectedDQ;

  return (
    <>
      {toast.el}
      <div style={S.shell}>

        {/* ── SIDEBAR ── */}
        <aside style={S.sidebar}>
          <div style={S.sidebarHead}>
            <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: textDim, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Daily Qs ({dailyQs.length})
            </span>
            <GoldBtn small onClick={() => { setSelectedDQ(null); setIsCreating(true); }}>+ New</GoldBtn>
          </div>
          <div style={S.sidebarList}>
            {loading ? (
              <div style={{ padding: 40, display: "flex", justifyContent: "center" }}><Spinner size={20} /></div>
            ) : dailyQs.length === 0 ? (
              <p style={{ fontSize: 12, color: textDim, textAlign: "center", padding: "28px 12px" }}>No daily questions yet.</p>
            ) : (
              dailyQs.map(dq => (
                <DailyQItem key={dq.$id} dq={dq}
                  selected={selectedDQ?.$id === dq.$id}
                  onSelect={(d) => { setSelectedDQ(d); setIsCreating(false); }}
                  onToggle={handleToggleActive}
                  onDelete={handleDelete}
                />
              ))
            )}
          </div>
        </aside>

        {/* ── MAIN ── */}
        <main style={S.main}>
          {mainEmpty && (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 40px" }}>
              <EmptyState
                icon="?"
                title="No daily question selected"
                body="Pick a daily question from the sidebar to edit, or create a new standalone question without a quiz container."
                action={
                  <button onClick={() => setIsCreating(true)} style={{
                    marginTop: 4, padding: "7px 18px", borderRadius: 8,
                    cursor: "pointer", background: GOLD_DIM,
                    border: `1px solid rgba(232,184,75,0.25)`,
                    color: GOLD, fontSize: 12,
                  }}>Create first daily question</button>
                }
              />
            </div>
          )}

          {isCreating && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "20px 28px 0" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 20 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 18, fontWeight: 500, color: "#fff" }}>New daily question</h2>
                    <p style={{ margin: "4px 0 0", fontSize: 12, color: textDim }}>
                      A standalone question shown directly to users, with no quiz wrapper needed.
                    </p>
                  </div>
                  <button onClick={() => setIsCreating(false)} style={{ background: "none", border: "none", color: textMuted, cursor: "pointer", fontSize: 20, lineHeight: 1, padding: 4 }}>×</button>
                </div>
              </div>
              <div style={S.tabBody}>
                <DailyQForm saving={saving} onSave={handleSave} onCancel={() => setIsCreating(false)} />
              </div>
            </motion.div>
          )}

          {selectedDQ && !isCreating && (
            <motion.div key={selectedDQ.$id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "20px 28px 0" }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 20 }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: textDim, textTransform: "uppercase", letterSpacing: "0.08em" }}>Daily Question</span>
                      <span style={{ fontSize: 10, color: selectedDQ.is_active ? "#4ade80" : textDim }}>
                        ● {selectedDQ.is_active ? "active" : "inactive"}
                      </span>
                      {selectedDQ.is_featured && <span style={{ fontSize: 10, color: GOLD }}>★ featured</span>}
                    </div>
                    <h2 style={{ margin: 0, fontSize: 16, fontWeight: 500, color: "#fff", lineHeight: 1.4 }}>
                      {selectedDQ.question_text}
                    </h2>
                  </div>
                  <GhostBtn onClick={() => handleDelete(selectedDQ.$id)}>Archive</GhostBtn>
                </div>
                <div style={{ height: 1, background: "rgba(255,255,255,0.07)", marginBottom: 24 }} />
              </div>
              <div style={S.tabBody}>
                <DailyQForm dq={selectedDQ} saving={saving} onSave={handleSave} />
              </div>
            </motion.div>
          )}
        </main>
      </div>
    </>
  );
}

/* ═══════════════════════════════════════════════════
   MAIN EXPORT  — now with top-level mode switcher
═══════════════════════════════════════════════════ */
export function Quizzes() {
  useFonts();
  const toast = useToast();

  /* top-level mode: "quizzes" | "daily" */
  const [mode, setMode] = useState("quizzes");

  /* ── Quiz manager state ── */
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [activeTab, setActiveTab] = useState("questions");
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, QUIZ_COLL, [
          Query.orderDesc("$createdAt"),
        ]);
        setQuizzes(res.documents.filter(q => !q.archived_at));
      } catch (err) {
        toast.show("Failed to load quizzes: " + err.message);
      } finally {
        setLoadingQuizzes(false);
      }
    })();

    // Realtime subscription for quizzes collection
    const channel = `databases.${DATABASE_ID}.collections.${QUIZ_COLL}.documents`;
    const unsubscribe = client.subscribe(channel, (response) => {
      const { events, payload } = response;
      if (events.some(e => e.includes(".create"))) {
        if (!payload.archived_at) {
          setQuizzes(prev => {
            if (prev.some(q => q.$id === payload.$id)) return prev;
            return [payload, ...prev];
          });
        }
      } else if (events.some(e => e.includes(".update"))) {
        if (payload.archived_at) {
          setQuizzes(prev => prev.filter(q => q.$id !== payload.$id));
          setSelectedQuiz(prev => prev?.$id === payload.$id ? null : prev);
        } else {
          setQuizzes(prev => prev.map(q => q.$id === payload.$id ? payload : q));
          setSelectedQuiz(prev => prev?.$id === payload.$id ? payload : prev);
        }
      } else if (events.some(e => e.includes(".delete"))) {
        setQuizzes(prev => prev.filter(q => q.$id !== payload.$id));
        setSelectedQuiz(prev => prev?.$id === payload.$id ? null : prev);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Realtime subscription for selected quiz's questions
  useEffect(() => {
    if (!selectedQuiz?.$id) return;
    const channel = `databases.${DATABASE_ID}.collections.${QUEST_COLL}.documents`;
    const unsubscribe = client.subscribe(channel, (response) => {
      const { events, payload } = response;
      if (payload.quiz_id !== selectedQuiz.$id) return;
      if (events.some(e => e.includes(".create"))) {
        setQuestions(prev => {
          if (prev.some(q => q.$id === payload.$id)) return prev;
          return [...prev, payload].sort((a, b) => a.order - b.order);
        });
      } else if (events.some(e => e.includes(".update"))) {
        setQuestions(prev => prev.map(q => q.$id === payload.$id ? payload : q).sort((a, b) => a.order - b.order));
      } else if (events.some(e => e.includes(".delete"))) {
        setQuestions(prev => prev.filter(q => q.$id !== payload.$id));
      }
    });
    return () => {
      unsubscribe();
    };
  }, [selectedQuiz?.$id]);

  const fetchQuestions = async (quizId) => {
    setLoadingQuestions(true);
    try {
      const res = await databases.listDocuments(DATABASE_ID, QUEST_COLL, [
        Query.equal("quiz_id", quizId), Query.orderAsc("order"),
      ]);
      setQuestions(res.documents);
    } catch (err) {
      toast.show("Failed to load questions: " + err.message);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSelectQuiz = (quiz) => {
    setSelectedQuiz(quiz); setIsCreatingQuiz(false);
    setActiveTab("questions"); setShowQuestionForm(false); setEditingQuestion(null);
    fetchQuestions(quiz.$id);
  };

  const handleSaveQuizSettings = async (data, localQuestions = []) => {
    setSaving(true);
    try {
      if (selectedQuiz) {
        const updated = await databases.updateDocument(DATABASE_ID, QUIZ_COLL, selectedQuiz.$id, data);
        setQuizzes(prev => prev.map(q => q.$id === selectedQuiz.$id ? updated : q));
        setSelectedQuiz(updated);
        toast.show("Settings saved.", "success");
      } else {
        const doc = await databases.createDocument(DATABASE_ID, QUIZ_COLL, "unique()", { ...data, created_at: new Date().toISOString() });
        if (localQuestions?.length > 0) {
          for (const q of localQuestions) {
            await databases.createDocument(DATABASE_ID, QUEST_COLL, "unique()", {
              quiz_id: doc.$id, question_text: q.question_text,
              options: q.options, points_mapping: q.points_mapping,
              order: q.order, correct_option_index: q.correct_option_index,
              explanation: q.explanation, image_url: q.image_url,
            });
          }
        }
        setQuizzes(prev => {
          if (prev.some(q => q.$id === doc.$id)) return prev;
          return [doc, ...prev];
        });
        setSelectedQuiz(doc); setIsCreatingQuiz(false); setActiveTab("questions");
        fetchQuestions(doc.$id);
        toast.show(localQuestions.length > 0 ? `Quiz created with ${localQuestions.length} question(s)!` : "Quiz created!", "success");
      }
    } catch (err) {
      toast.show("Save error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (quiz) => {
    const original = quiz.is_active;
    setQuizzes(prev => prev.map(q => q.$id === quiz.$id ? { ...q, is_active: !original } : q));
    if (selectedQuiz?.$id === quiz.$id) setSelectedQuiz(prev => ({ ...prev, is_active: !original }));
    try {
      const updated = await databases.updateDocument(DATABASE_ID, QUIZ_COLL, quiz.$id, { is_active: !original });
      setQuizzes(prev => prev.map(q => q.$id === quiz.$id ? updated : q));
      if (selectedQuiz?.$id === quiz.$id) setSelectedQuiz(updated);
      
      if (!original) {
        try {
          await broadcastNotification({
            title: "New Quiz Released! 🏆",
            message: `New quiz added: "${quiz.title}". Attempt now and grab free XP!`,
            actionUrl: "/quiz"
          });
        } catch (pushErr) {
          console.warn("Auto quiz push failed:", pushErr.message);
        }
      }
    } catch {
      setQuizzes(prev => prev.map(q => q.$id === quiz.$id ? { ...q, is_active: original } : q));
      if (selectedQuiz?.$id === quiz.$id) setSelectedQuiz(prev => ({ ...prev, is_active: original }));
      toast.show("Failed to update status.");
    }
  };

  const handleArchiveQuiz = async (quizId) => {
    try {
      await databases.updateDocument(DATABASE_ID, QUIZ_COLL, quizId, { archived_at: new Date().toISOString() });
      setQuizzes(prev => prev.filter(q => q.$id !== quizId));
      if (selectedQuiz?.$id === quizId) { setSelectedQuiz(null); setQuestions([]); }
      toast.show("Quiz archived.", "success");
    } catch {
      toast.show("Failed to archive quiz.");
    }
  };

  const handleSaveQuestion = async (qData) => {
    if (!selectedQuiz) return;
    setSaving(true);
    try {
      const payload = {
        quiz_id: selectedQuiz.$id,
        question_text: qData.text,
        options: JSON.stringify(qData.opts.filter(o => o.trim())),
        points_mapping: JSON.stringify(qData.pts),
        order: qData.order,
        correct_option_index: qData.correct_option_index,
        explanation: qData.explanation,
        image_url: qData.image_url,
      };
      if (editingQuestion) {
        const updated = await databases.updateDocument(DATABASE_ID, QUEST_COLL, editingQuestion.$id, payload);
        setQuestions(prev => prev.map(q => q.$id === editingQuestion.$id ? updated : q).sort((a, b) => a.order - b.order));
      } else {
        const created = await databases.createDocument(DATABASE_ID, QUEST_COLL, "unique()", payload);
        setQuestions(prev => [...prev, created].sort((a, b) => a.order - b.order));
      }
      setShowQuestionForm(false); setEditingQuestion(null);
      toast.show("Question saved.", "success");
    } catch (err) {
      toast.show("Failed to save question: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuestion = async (qId) => {
    try {
      await databases.deleteDocument(DATABASE_ID, QUEST_COLL, qId);
      setQuestions(prev => prev.filter(q => q.$id !== qId));
      toast.show("Question deleted.", "success");
    } catch {
      toast.show("Failed to delete question.");
    }
  };

  const handleEditQuestion = (q) => {
    setEditingQuestion(q); setShowQuestionForm(true);
    setTimeout(() => document.getElementById("qm-question-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const mainIsEmpty = !isCreatingQuiz && !selectedQuiz;

  const S = {
    page: { fontFamily: "'Inter', system-ui, sans-serif", color: "#fff", minHeight: "100vh", background: "linear-gradient(160deg, #0e0e10 0%, #111113 100%)" },
    topBar: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px 0 24px" },
    shell: { display: "grid", gridTemplateColumns: "260px 1fr", minHeight: "calc(100vh - 64px)" },
    sidebar: { borderRight: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column" },
    sidebarHead: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 14px", borderBottom: "1px solid rgba(255,255,255,0.07)" },
    sidebarList: { flex: 1, overflowY: "auto", padding: "8px" },
    main: { display: "flex", flexDirection: "column", minHeight: 0 },
    mainHeader: { padding: "20px 28px 0" },
    mainTitleRow: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 20 },
    tabBar: { display: "flex", gap: 0, borderBottom: "1px solid rgba(255,255,255,0.08)" },
    tab: (active) => ({
      padding: "10px 20px", fontSize: 13, cursor: "pointer",
      color: active ? "#fff" : textMuted, fontWeight: active ? 600 : 400,
      background: "none", border: "none",
      borderBottom: `2px solid ${active ? GOLD : "transparent"}`,
      transition: "color 0.15s", marginBottom: -1,
    }),
    tabBody: { padding: "24px 28px", flex: 1 },
  };

  /* Mode switcher tab style */
  const modeTab = (isActive, accent = GOLD) => ({
    padding: "7px 18px", fontSize: 12, fontWeight: isActive ? 600 : 400,
    cursor: "pointer", borderRadius: 7,
    background: isActive ? (accent === GOLD ? GOLD_DIM : "rgba(129,140,248,0.12)") : "transparent",
    border: `1px solid ${isActive ? (accent === GOLD ? "rgba(232,184,75,0.3)" : "rgba(129,140,248,0.3)") : "rgba(255,255,255,0.08)"}`,
    color: isActive ? (accent === GOLD ? GOLD : "#818cf8") : textMuted,
    transition: "all 0.15s",
  });

  return (
    <div style={S.page}>
      {toast.el}

      {/* ── TOP BAR ── */}
      <div style={S.topBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: GOLD }} />
          <h1 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontSize: "clamp(20px,3vw,26px)", fontWeight: 400 }}>
            Quiz Manager
          </h1>
        </div>

        {/* ── MODE SWITCHER ── */}
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button style={modeTab(mode === "quizzes", GOLD)} onClick={() => setMode("quizzes")}>
            ◈ Quizzes
          </button>
          <button style={modeTab(mode === "daily", "#818cf8")} onClick={() => setMode("daily")}>
            ✦ Daily Questions
          </button>
        </div>

        {/* ── ACTION BUTTON ── */}
        <div style={{ paddingBottom: 20 }}>
          {mode === "quizzes" ? (
            <GoldBtn small onClick={() => { setSelectedQuiz(null); setIsCreatingQuiz(true); setActiveTab("settings"); }}>
              + New quiz
            </GoldBtn>
          ) : null}
        </div>
      </div>

      {/* ── CONTENT ── */}
      {mode === "daily" ? (
        <DailyQuestionsPanel />
      ) : (

        /* ════════ QUIZ MANAGER (original layout) ════════ */
        <div style={S.shell}>

          {/* SIDEBAR */}
          <aside style={S.sidebar}>
            <div style={S.sidebarHead}>
              <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: textDim, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                Quizzes ({quizzes.length})
              </span>
            </div>
            <div style={S.sidebarList}>
              {loadingQuizzes ? (
                <div style={{ padding: 40, display: "flex", justifyContent: "center" }}><Spinner size={20} /></div>
              ) : quizzes.length === 0 ? (
                <p style={{ fontSize: 12, color: textDim, textAlign: "center", padding: "28px 12px" }}>No quizzes yet.</p>
              ) : (
                quizzes.map(quiz => (
                  <QuizItem key={quiz.$id} quiz={quiz}
                    selected={selectedQuiz?.$id === quiz.$id}
                    onSelect={handleSelectQuiz}
                    onToggle={handleToggleActive}
                    onDelete={handleArchiveQuiz}
                  />
                ))
              )}
            </div>
          </aside>

          {/* MAIN PANEL */}
          <main style={S.main}>
            {mainIsEmpty && (
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 40px" }}>
                <EmptyState icon="◈" title="No quiz selected"
                  body="Pick a quiz from the sidebar to manage its questions and settings, or create a new one." />
              </div>
            )}

            {isCreatingQuiz && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <div style={S.mainHeader}>
                  <div style={S.mainTitleRow}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 500, color: "#fff" }}>New quiz</h2>
                      <p style={{ margin: "4px 0 0", fontSize: 12, color: textDim }}>Fill in settings and save, then you can add questions afterward.</p>
                    </div>
                    <button onClick={() => setIsCreatingQuiz(false)} style={{ background: "none", border: "none", color: textMuted, cursor: "pointer", fontSize: 20, lineHeight: 1, padding: 4 }}>×</button>
                  </div>
                </div>
                <div style={{ ...S.tabBody, paddingTop: 20 }}>
                  <QuizSettingsForm saving={saving} onSave={handleSaveQuizSettings} />
                </div>
              </motion.div>
            )}

            {selectedQuiz && !isCreatingQuiz && (
              <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                <div style={S.mainHeader}>
                  <div style={S.mainTitleRow}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 500, color: "#fff" }}>{selectedQuiz.title}</h2>
                      <p style={{ margin: "4px 0 0", fontSize: 12, color: textDim, fontFamily: "'DM Mono', monospace" }}>
                        {questions.length} question{questions.length !== 1 ? "s" : ""}
                        {" · "}
                        <span style={{ color: selectedQuiz.is_active ? "#4ade80" : textDim }}>
                          {selectedQuiz.is_active ? "active" : "inactive"}
                        </span>
                        {selectedQuiz.is_featured && <span style={{ color: GOLD }}> · featured</span>}
                      </p>
                    </div>
                    <GhostBtn onClick={() => { if (window.confirm("Archive this quiz?")) handleArchiveQuiz(selectedQuiz.$id); }}>Archive</GhostBtn>
                  </div>
                  <div style={S.tabBar}>
                    {["questions", "settings"].map(tab => (
                      <button key={tab} style={S.tab(activeTab === tab)} onClick={() => setActiveTab(tab)}>
                        {tab === "questions" ? "Questions" : "Settings & schedule"}
                      </button>
                    ))}
                  </div>
                </div>

                {activeTab === "questions" && (
                  <div style={S.tabBody}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                      <span style={{ fontSize: 13, color: textMuted }}>{questions.length} question{questions.length !== 1 ? "s" : ""}</span>
                      <GoldBtn small onClick={() => { setEditingQuestion(null); setShowQuestionForm(p => !p); }}>
                        {showQuestionForm && !editingQuestion ? "✕ Cancel" : "+ Add question"}
                      </GoldBtn>
                    </div>
                    <AnimatePresence>
                      {showQuestionForm && (
                        <div id="qm-question-form">
                          <QuestionForm
                            editing={editingQuestion} saving={saving}
                            onSubmit={handleSaveQuestion}
                            onCancel={() => { setShowQuestionForm(false); setEditingQuestion(null); }}
                          />
                        </div>
                      )}
                    </AnimatePresence>
                    {loadingQuestions ? (
                      <div style={{ padding: 48, display: "flex", justifyContent: "center" }}><Spinner size={22} /></div>
                    ) : questions.length === 0 ? (
                      <EmptyState icon="?" title="No questions yet" body="Add your first question using the button above."
                        action={
                          <button onClick={() => setShowQuestionForm(true)} style={{ marginTop: 4, padding: "7px 18px", borderRadius: 8, cursor: "pointer", background: GOLD_DIM, border: `1px solid rgba(232,184,75,0.25)`, color: GOLD, fontSize: 12 }}>
                            Add first question
                          </button>
                        }
                      />
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {questions.map((q, i) => (
                          <QuestionCard key={q.$id} q={q} index={i} onEdit={handleEditQuestion} onDelete={handleDeleteQuestion} />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "settings" && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={S.tabBody}>
                    <QuizSettingsForm quiz={selectedQuiz} saving={saving} onSave={handleSaveQuizSettings} />
                  </motion.div>
                )}
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
}