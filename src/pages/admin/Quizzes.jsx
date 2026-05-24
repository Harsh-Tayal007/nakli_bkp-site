import { useState, useEffect, useRef } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { motion, AnimatePresence } from "framer-motion";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const QUEST_COLL = "quiz_questions";

const GOLD = "#E8B84B";
const GOLD_DIM = "rgba(232,184,75,0.12)";

/* ── Font injection ── */
function useFonts() {
  useEffect(() => {
    if (!document.getElementById("quizzes-page-fonts")) {
      const l = document.createElement("link");
      l.id = "quizzes-page-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap";
      document.head.appendChild(l);
    }
  }, []);
}

/* ── Spinner ── */
function Spinner({ size = 14, color = GOLD }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      style={{ animation: "qz-spin 0.75s linear infinite", flexShrink: 0 }}>
      <style>{`@keyframes qz-spin{to{transform:rotate(360deg)}}`}</style>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2.5" strokeDasharray="28 14" strokeLinecap="round" />
    </svg>
  );
}

/* ── Toggle Switch ── */
function Toggle({ checked, onChange, disabled }) {
  return (
    <div
      onClick={(e) => { e.stopPropagation(); !disabled && onChange(!checked); }}
      style={{
        width: 36, height: 20, borderRadius: 10, flexShrink: 0,
        background: checked ? GOLD : "rgba(255,255,255,0.1)",
        border: `1.5px solid ${checked ? GOLD : "rgba(255,255,255,0.15)"}`,
        position: "relative", cursor: disabled ? "not-allowed" : "pointer",
        transition: "background 0.2s, border-color 0.2s",
      }}
    >
      <div style={{
        position: "absolute", top: 2, left: checked ? 16 : 2,
        width: 12, height: 12, borderRadius: "50%",
        background: checked ? "#111" : "rgba(255,255,255,0.4)",
        transition: "left 0.2s",
      }} />
    </div>
  );
}

/* ── Shared input styles ── */
const inputBase = {
  width: "100%", boxSizing: "border-box",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 8, padding: "9px 12px",
  color: "#fff", fontSize: 13, fontFamily: "'Inter', sans-serif",
  outline: "none", transition: "border-color 0.15s",
};

function Field({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 500, color: "rgba(255,255,255,0.4)", letterSpacing: "0.05em", textTransform: "uppercase" }}>{label}</span>
      {children}
    </div>
  );
}

function FInput({ value, onChange, placeholder, required, type = "text", min, style: extra }) {
  const [focused, setFocused] = useState(false);
  return (
    <input
      type={type} value={value} onChange={onChange} placeholder={placeholder}
      required={required} min={min}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={{ ...inputBase, borderColor: focused ? GOLD : "rgba(255,255,255,0.1)", ...extra }}
    />
  );
}

/* ── Inline Confirm ── */
function ConfirmPopover({ message, onConfirm, onCancel }) {
  const ref = useRef();
  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) onCancel(); };
    document.addEventListener("mousedown", fn);
    return () => document.removeEventListener("mousedown", fn);
  }, [onCancel]);
  return (
    <motion.div ref={ref}
      initial={{ opacity: 0, scale: 0.93, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.93, y: -4 }} transition={{ duration: 0.11 }}
      style={{
        position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 400,
        background: "#18181b", border: "1px solid rgba(220,60,60,0.3)",
        borderRadius: 10, padding: "13px 15px", width: 210,
        boxShadow: "0 10px 40px rgba(0,0,0,0.7)",
      }}>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "rgba(255,255,255,0.5)", lineHeight: 1.5 }}>{message}</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onCancel} style={{ flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer", background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.45)", fontSize: 12 }}>Cancel</button>
        <button onClick={onConfirm} style={{ flex: 1, padding: "6px 0", borderRadius: 7, cursor: "pointer", background: "rgba(220,60,60,0.15)", border: "1px solid rgba(220,60,60,0.3)", color: "#f47373", fontSize: 12, fontWeight: 600 }}>Delete</button>
      </div>
    </motion.div>
  );
}

/* ── Gold button ── */
function GoldBtn({ children, onClick, type = "button", disabled, small }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: small ? "6px 14px" : "8px 18px",
      borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer",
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
      padding: "7px 14px", borderRadius: 8, cursor: disabled ? "not-allowed" : "pointer",
      background: "transparent", border: "1px solid rgba(255,255,255,0.12)",
      color: "rgba(255,255,255,0.5)", fontSize: 12,
      transition: "all 0.15s", whiteSpace: "nowrap",
    }}>{children}</button>
  );
}

/* ── Toast ── */
function useToast() {
  const [toast, setToast] = useState(null);
  const show = (msg, type = "error") => { setToast({ msg, type }); setTimeout(() => setToast(null), 4000); };
  const el = (
    <AnimatePresence>
      {toast && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
          style={{
            position: "fixed", top: 16, right: 16, zIndex: 600,
            padding: "10px 16px", borderRadius: 10, fontSize: 13, maxWidth: 300,
            background: toast.type === "success" ? "rgba(50,180,100,0.12)" : "rgba(220,60,60,0.12)",
            border: `1px solid ${toast.type === "success" ? "rgba(50,180,100,0.3)" : "rgba(220,60,60,0.3)"}`,
            color: toast.type === "success" ? "#5ce89b" : "#f47373",
          }}>{toast.msg}</motion.div>
      )}
    </AnimatePresence>
  );
  return { show, el };
}

/* ═══════════════════════════════════════════════════
   QUIZ LIST ITEM
═══════════════════════════════════════════════════ */
function QuizItem({ quiz, selected, onSelect, onToggle, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div
      onClick={() => onSelect(quiz)}
      style={{
        position: "relative", padding: "12px 14px",
        borderRadius: 10, cursor: "pointer",
        background: selected ? GOLD_DIM : "rgba(255,255,255,0.025)",
        border: `1px solid ${selected ? "rgba(232,184,75,0.35)" : "rgba(255,255,255,0.07)"}`,
        borderLeft: `3px solid ${selected ? GOLD : "rgba(255,255,255,0.1)"}`,
        transition: "all 0.15s",
        display: "flex", alignItems: "center", gap: 10,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: selected ? GOLD : "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{quiz.title}</p>
        {quiz.description && <p style={{ margin: "2px 0 0", fontSize: 11, color: "rgba(255,255,255,0.3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{quiz.description}</p>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        <Toggle checked={quiz.is_active} onChange={() => onToggle(quiz)} />
        <div style={{ position: "relative" }}>
          <button
            onClick={(e) => { e.stopPropagation(); setConfirmDelete(true); }}
            style={{ width: 26, height: 26, borderRadius: 6, cursor: "pointer", background: "rgba(220,60,60,0.07)", border: "1px solid rgba(220,60,60,0.15)", color: "#f47373", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}
          >✕</button>
          <AnimatePresence>
            {confirmDelete && (
              <ConfirmPopover
                message="Delete this quiz? Questions are not auto-deleted."
                onConfirm={() => { setConfirmDelete(false); onDelete(quiz.$id); }}
                onCancel={() => setConfirmDelete(false)}
              />
            )}
          </AnimatePresence>
        </div>
        <svg width="6" height="10" viewBox="0 0 6 10" fill="none" style={{ opacity: 0.25 }}>
          <path d="M1 1l4 4-4 4" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   QUIZ CREATE FORM (panel)
═══════════════════════════════════════════════════ */
function QuizCreatePanel({ saving, onSubmit, onCancel }) {
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [desc, setDesc] = useState("");
  const [active, setActive] = useState(true);

  const handle = (e) => {
    e.preventDefault();
    onSubmit({ title, slug, desc, active });
  };

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderLeft: `3px solid ${GOLD}`, borderRadius: 10, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: GOLD, textTransform: "uppercase" }}>New Quiz</span>
      <form onSubmit={handle} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Field label="Title">
          <FInput value={title} onChange={(e) => { setTitle(e.target.value); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "-")); }} placeholder="Are you NAKLI BKP?" required />
        </Field>
        <Field label="Slug">
          <FInput value={slug} onChange={(e) => setSlug(e.target.value)} required />
        </Field>
        <Field label="Description">
          <FInput value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Optional description…" />
        </Field>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 12, color: "rgba(255,255,255,0.45)" }}>Active / Visible</span>
          <Toggle checked={active} onChange={setActive} />
        </div>
        <div style={{ display: "flex", gap: 8, paddingTop: 4 }}>
          <GoldBtn type="submit" disabled={saving} small>{saving ? <><Spinner size={12} color="#111" /> Saving…</> : "Create Quiz"}</GoldBtn>
          <GhostBtn onClick={onCancel}>Cancel</GhostBtn>
        </div>
      </form>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════
   QUESTION CARD
═══════════════════════════════════════════════════ */
function QuestionCard({ q, onEdit, onDelete }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  let opts = [], pts = [];
  try { opts = JSON.parse(q.options); pts = JSON.parse(q.points_mapping); } catch { }

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      style={{
        background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 10, padding: "14px 16px",
      }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
        <div>
          <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: GOLD, textTransform: "uppercase" }}>Q{q.order}</span>
          <p style={{ margin: "3px 0 0", fontSize: 14, fontWeight: 600, color: "#fff", lineHeight: 1.4 }}>{q.question_text}</p>
        </div>
        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          <button onClick={() => onEdit(q)} style={{ padding: "5px 10px", borderRadius: 7, cursor: "pointer", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>edit</button>
          <div style={{ position: "relative" }}>
            <button onClick={() => setConfirmDelete(true)} style={{ padding: "5px 10px", borderRadius: 7, cursor: "pointer", background: "rgba(220,60,60,0.07)", border: "1px solid rgba(220,60,60,0.15)", color: "#f47373", fontSize: 11, fontFamily: "'DM Mono', monospace" }}>del</button>
            <AnimatePresence>
              {confirmDelete && (
                <ConfirmPopover message="Delete this question?" onConfirm={() => { setConfirmDelete(false); onDelete(q.$id); }} onCancel={() => setConfirmDelete(false)} />
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 6 }}>
        {opts.map((opt, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "6px 10px", borderRadius: 7,
            background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
            fontSize: 12, color: "rgba(255,255,255,0.65)",
          }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{opt}</span>
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: GOLD, marginLeft: 8, flexShrink: 0 }}>{pts[i] ?? 0}pt</span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════
   QUESTION FORM
═══════════════════════════════════════════════════ */
function QuestionForm({ editing, saving, onSubmit, onCancel }) {
  const [text, setText] = useState(editing?.question_text || "");
  const [order, setOrder] = useState(editing?.order || 1);
  const [opts, setOpts] = useState(() => { try { return JSON.parse(editing?.options || "null") || ["", ""]; } catch { return ["", ""]; } });
  const [pts, setPts] = useState(() => { try { return JSON.parse(editing?.points_mapping || "null") || [0, 0]; } catch { return [0, 0]; } });

  const addOpt = () => { setOpts([...opts, ""]); setPts([...pts, 0]); };
  const removeOpt = (i) => { if (opts.length <= 2) return; setOpts(opts.filter((_, x) => x !== i)); setPts(pts.filter((_, x) => x !== i)); };

  const handle = (e) => {
    e.preventDefault();
    onSubmit({ text, order: parseInt(order) || 1, opts, pts });
  };

  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.09)", borderLeft: `3px solid ${GOLD}`, borderRadius: 10, padding: 20 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: GOLD, textTransform: "uppercase" }}>{editing ? "Edit Question" : "New Question"}</span>
        <button onClick={onCancel} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 18, lineHeight: 1, padding: 0 }}>×</button>
      </div>
      <form onSubmit={handle} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Field label="Question Text">
          <FInput value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. What is Emiway's real name?" required />
        </Field>

        <div>
          <span style={{ fontSize: 11, fontWeight: 500, color: "rgba(255,255,255,0.4)", letterSpacing: "0.05em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Options & Points</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
            {opts.map((opt, i) => (
              <div key={i} style={{ display: "flex", gap: 7, alignItems: "center" }}>
                <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", color: "rgba(255,255,255,0.25)", width: 16, flexShrink: 0 }}>{i + 1}</span>
                <FInput value={opt} onChange={(e) => { const n = [...opts]; n[i] = e.target.value; setOpts(n); }} placeholder={`Option ${i + 1}`} required style={{ flex: 1 }} />
                <input type="number" value={pts[i]} min={0}
                  onChange={(e) => { const n = [...pts]; n[i] = parseInt(e.target.value) || 0; setPts(n); }}
                  placeholder="pts"
                  style={{ ...inputBase, width: 64, textAlign: "center", padding: "9px 8px" }} />
                <button type="button" onClick={() => removeOpt(i)} disabled={opts.length <= 2}
                  style={{ width: 28, height: 28, borderRadius: 6, cursor: opts.length <= 2 ? "not-allowed" : "pointer", background: "rgba(220,60,60,0.07)", border: "1px solid rgba(220,60,60,0.15)", color: "#f47373", opacity: opts.length <= 2 ? 0.3 : 1, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, flexShrink: 0 }}>✕</button>
              </div>
            ))}
            <button type="button" onClick={addOpt}
              style={{ alignSelf: "flex-start", padding: "5px 12px", borderRadius: 7, cursor: "pointer", background: "transparent", border: "1px dashed rgba(255,255,255,0.15)", color: "rgba(255,255,255,0.4)", fontSize: 12, marginTop: 2 }}>
              + add option
            </button>
          </div>
        </div>

        <Field label="Sort Order">
          <FInput type="number" value={order} onChange={(e) => setOrder(e.target.value)} min={1} style={{ maxWidth: 100 }} />
        </Field>

        <div style={{ display: "flex", gap: 8, paddingTop: 4 }}>
          <GoldBtn type="submit" disabled={saving} small>{saving ? <><Spinner size={12} color="#111" /> Saving…</> : "Save Question"}</GoldBtn>
          <GhostBtn onClick={onCancel}>Cancel</GhostBtn>
        </div>
      </form>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════
   MAIN
═══════════════════════════════════════════════════ */
export function Quizzes() {
  useFonts();
  const toast = useToast();

  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);

  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [showQuestionForm, setShowQuestionForm] = useState(false);

  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await databases.listDocuments(DATABASE_ID, QUIZ_COLL, [Query.orderDesc("created_at")]);
        setQuizzes(res.documents);
      } catch (err) { toast.show("Failed to load quizzes: " + err.message); }
      finally { setLoadingQuizzes(false); }
    })();
  }, []);

  const fetchQuestions = async (quizId) => {
    setLoadingQuestions(true);
    try {
      const res = await databases.listDocuments(DATABASE_ID, QUEST_COLL, [Query.equal("quiz_id", quizId), Query.orderAsc("order")]);
      setQuestions(res.documents);
    } catch (err) { toast.show("Failed to load questions: " + err.message); }
    finally { setLoadingQuestions(false); }
  };

  const handleSelectQuiz = (quiz) => {
    setSelectedQuiz(quiz); fetchQuestions(quiz.$id);
    setShowQuestionForm(false); setEditingQuestion(null);
  };

  const handleCreateQuiz = async ({ title, slug, desc, active }) => {
    setSaving(true);
    try {
      const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
      const doc = await databases.createDocument(DATABASE_ID, QUIZ_COLL, "unique()", {
        title: title.trim(), slug: cleanSlug, description: desc.trim(),
        is_active: active, created_at: new Date().toISOString(),
      });
      setQuizzes([doc, ...quizzes]);
      setIsCreatingQuiz(false);
    } catch (err) { toast.show(err.message || "Failed to create quiz."); }
    finally { setSaving(false); }
  };

  const handleToggleActive = async (quiz) => {
    try {
      const updated = await databases.updateDocument(DATABASE_ID, QUIZ_COLL, quiz.$id, { is_active: !quiz.is_active });
      setQuizzes((p) => p.map((q) => q.$id === quiz.$id ? updated : q));
      if (selectedQuiz?.$id === quiz.$id) setSelectedQuiz(updated);
    } catch (err) { toast.show("Failed to update status."); }
  };

  const handleDeleteQuiz = async (quizId) => {
    try {
      await databases.deleteDocument(DATABASE_ID, QUIZ_COLL, quizId);
      setQuizzes((p) => p.filter((q) => q.$id !== quizId));
      if (selectedQuiz?.$id === quizId) { setSelectedQuiz(null); setQuestions([]); }
    } catch (err) { toast.show("Failed to delete quiz."); }
  };

  const handleSaveQuestion = async ({ text, order, opts, pts }) => {
    if (!selectedQuiz) return;
    setSaving(true);
    try {
      const data = {
        quiz_id: selectedQuiz.$id,
        question_text: text.trim(),
        options: JSON.stringify(opts.filter((o) => o.trim())),
        points_mapping: JSON.stringify(pts),
        order,
      };
      if (editingQuestion) {
        const updated = await databases.updateDocument(DATABASE_ID, QUEST_COLL, editingQuestion.$id, data);
        setQuestions((p) => p.map((q) => q.$id === editingQuestion.$id ? updated : q));
      } else {
        const created = await databases.createDocument(DATABASE_ID, QUEST_COLL, "unique()", data);
        setQuestions((p) => [...p, created].sort((a, b) => a.order - b.order));
      }
      setShowQuestionForm(false); setEditingQuestion(null);
    } catch (err) { toast.show(err.message || "Failed to save question."); }
    finally { setSaving(false); }
  };

  const handleDeleteQuestion = async (qId) => {
    try {
      await databases.deleteDocument(DATABASE_ID, QUEST_COLL, qId);
      setQuestions((p) => p.filter((q) => q.$id !== qId));
    } catch (err) { toast.show("Failed to delete question."); }
  };

  const handleEditQuestion = (q) => { setEditingQuestion(q); setShowQuestionForm(true); };

  /* ── root styles ── */
  const root = {
    fontFamily: "'Inter', system-ui, sans-serif",
    color: "#fff",
    minHeight: "100vh",
    background: "linear-gradient(160deg, #0e0e10 0%, #111113 100%)",
    padding: "clamp(20px, 4vw, 40px) clamp(16px, 4vw, 32px)",
  };

  return (
    <div style={root}>
      {toast.el}

      {/* Page header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: GOLD }} />
        <h1 style={{ margin: 0, fontFamily: "'Instrument Serif', serif", fontSize: "clamp(22px, 4vw, 30px)", fontWeight: 400 }}>Quiz Manager</h1>
      </div>

      {/* Two-column layout */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: 20, alignItems: "start" }}>

        {/* ── Column 1: Quiz list ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 2 }}>
            <span style={{ fontSize: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", color: "rgba(255,255,255,0.3)", textTransform: "uppercase" }}>Quizzes ({quizzes.length})</span>
            <button
              onClick={() => setIsCreatingQuiz((p) => !p)}
              style={{ padding: "4px 12px", borderRadius: 7, cursor: "pointer", background: isCreatingQuiz ? GOLD_DIM : "transparent", border: `1px solid ${isCreatingQuiz ? "rgba(232,184,75,0.3)" : "rgba(255,255,255,0.12)"}`, color: isCreatingQuiz ? GOLD : "rgba(255,255,255,0.5)", fontSize: 12, fontFamily: "'DM Mono', monospace" }}
            >+ new</button>
          </div>

          <AnimatePresence>
            {isCreatingQuiz && <QuizCreatePanel saving={saving} onSubmit={handleCreateQuiz} onCancel={() => setIsCreatingQuiz(false)} />}
          </AnimatePresence>

          {loadingQuizzes ? (
            <div style={{ padding: 40, display: "flex", justifyContent: "center" }}><Spinner size={20} /></div>
          ) : quizzes.length === 0 ? (
            <p style={{ fontSize: 12, color: "rgba(255,255,255,0.25)", textAlign: "center", padding: "24px 0" }}>No quizzes yet.</p>
          ) : (
            quizzes.map((quiz) => (
              <QuizItem key={quiz.$id} quiz={quiz} selected={selectedQuiz?.$id === quiz.$id}
                onSelect={handleSelectQuiz} onToggle={handleToggleActive} onDelete={handleDeleteQuiz} />
            ))
          )}
        </div>

        {/* ── Column 2: Questions panel ── */}
        <div>
          {selectedQuiz ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Panel header */}
              <div style={{
                display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "14px 18px",
                background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderLeft: `3px solid ${GOLD}`,
                borderRadius: 10,
              }}>
                <div>
                  <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "#fff" }}>{selectedQuiz.title}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: "rgba(255,255,255,0.3)", fontFamily: "'DM Mono', monospace" }}>
                    {questions.length} question{questions.length !== 1 ? "s" : ""} · {selectedQuiz.is_active ? <span style={{ color: "#86EFAC" }}>active</span> : <span style={{ color: "rgba(255,255,255,0.3)" }}>inactive</span>}
                  </p>
                </div>
                <GoldBtn small onClick={() => { setEditingQuestion(null); setShowQuestionForm((p) => !p); }}>
                  {showQuestionForm && !editingQuestion ? "✕ cancel" : "+ add question"}
                </GoldBtn>
              </div>

              {/* Question form */}
              <AnimatePresence>
                {showQuestionForm && (
                  <QuestionForm
                    editing={editingQuestion}
                    saving={saving}
                    onSubmit={handleSaveQuestion}
                    onCancel={() => { setShowQuestionForm(false); setEditingQuestion(null); }}
                  />
                )}
              </AnimatePresence>

              {/* Question list */}
              {loadingQuestions ? (
                <div style={{ padding: 48, display: "flex", justifyContent: "center" }}><Spinner size={20} /></div>
              ) : questions.length === 0 ? (
                <div style={{
                  padding: 48, textAlign: "center",
                  border: "1px dashed rgba(255,255,255,0.08)", borderRadius: 12,
                }}>
                  <p style={{ margin: 0, fontSize: 28, opacity: 0.15 }}>?</p>
                  <p style={{ margin: "10px 0 0", fontSize: 13, color: "rgba(255,255,255,0.3)" }}>No questions yet.</p>
                  <button onClick={() => setShowQuestionForm(true)}
                    style={{ marginTop: 14, padding: "7px 18px", borderRadius: 8, cursor: "pointer", background: GOLD_DIM, border: `1px solid rgba(232,184,75,0.25)`, color: GOLD, fontSize: 12 }}>
                    Add first question
                  </button>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {questions.map((q) => (
                    <QuestionCard key={q.$id} q={q}
                      onEdit={handleEditQuestion}
                      onDelete={handleDeleteQuestion}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{
              minHeight: 320, display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", textAlign: "center",
              border: "1px dashed rgba(255,255,255,0.07)", borderRadius: 12, padding: 40,
            }}>
              <div style={{ fontSize: 36, opacity: 0.1, marginBottom: 12 }}>◈</div>
              <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "rgba(255,255,255,0.35)" }}>No quiz selected</p>
              <p style={{ margin: "6px 0 0", fontSize: 12, color: "rgba(255,255,255,0.2)", maxWidth: 240, lineHeight: 1.6 }}>Pick a quiz from the left to manage its questions and settings.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}