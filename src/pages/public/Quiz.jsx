// Quiz.jsx — Barlow Condensed + DM Sans design system
import { useState, useEffect, useRef } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { motion, AnimatePresence } from "framer-motion";
import {
  Award, HelpCircle, ArrowRight, RotateCcw, Download,
  User, Check, ShieldAlert, ShieldCheck, Save, Loader2
} from "lucide-react";
import html2canvas from "html2canvas";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const QUEST_COLL = "quiz_questions";
const RESULTS_COLL = "quiz_results";

/* ── Styles ─────────────────────────────────────────────────── */
const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=DM+Sans:wght@400;500;600&display=swap');

  :root {
    --qz-red: #D0021B;
    --qz-bg: #0c0c0c;
    --qz-surface: #151515;
    --qz-surface2: #1e1e1e;
    --qz-border: #272727;
    --qz-text: #f0f0f0;
    --qz-muted: #777;
    --qz-dim: #3a3a3a;
    --qz-font-display: 'Barlow Condensed', sans-serif;
    --qz-font-body: 'DM Sans', sans-serif;
    --qz-radius: 8px;
  }

  .qz-wrap { font-family: var(--qz-font-body); background: var(--qz-bg); min-height: 100vh; box-sizing: border-box; }
  .qz-wrap * { box-sizing: border-box; }

  /* Page header */
  .qz-page-title {
    font-family: var(--qz-font-display);
    font-weight: 900;
    font-size: clamp(32px, 6vw, 52px);
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--qz-text);
    line-height: 1;
    margin: 0;
  }
  .qz-page-title span { color: var(--qz-red); }

  /* Card */
  .qz-card {
    background: var(--qz-surface);
    border: 1px solid var(--qz-border);
    border-radius: var(--qz-radius);
    overflow: hidden;
  }
  .qz-card-inner { padding: 24px; }

  /* Quiz select row */
  .qz-quiz-row {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding: 18px 20px;
    background: var(--qz-surface);
    border: 1px solid var(--qz-border);
    border-radius: var(--qz-radius);
    cursor: pointer;
    text-decoration: none;
    transition: border-color 0.15s, background 0.15s, transform 0.12s;
  }
  .qz-quiz-row:hover { border-color: rgba(208,2,27,0.45); background: var(--qz-surface2); transform: translateX(3px); }
  .qz-quiz-title {
    font-family: var(--qz-font-display);
    font-weight: 700; font-size: 18px;
    letter-spacing: 0.04em; text-transform: uppercase;
    color: var(--qz-text);
    transition: color 0.15s;
    margin: 0 0 3px;
  }
  .qz-quiz-row:hover .qz-quiz-title { color: var(--qz-red); }
  .qz-quiz-desc { font-size: 12px; color: var(--qz-muted); font-family: var(--qz-font-body); margin: 0; }

  /* Arrow button */
  .qz-arrow-btn {
    width: 38px; height: 38px;
    border-radius: 6px;
    background: var(--qz-red);
    border: none;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
    transition: background 0.15s, transform 0.12s;
    cursor: pointer;
  }
  .qz-quiz-row:hover .qz-arrow-btn { background: #aa0015; transform: translateX(2px); }

  /* Progress bar */
  .qz-progress-track {
    height: 4px;
    background: var(--qz-dim);
    border-radius: 2px;
    overflow: hidden;
  }
  .qz-progress-fill {
    height: 100%; background: var(--qz-red);
    border-radius: 2px;
    transition: width 0.3s ease;
  }

  /* Question card */
  .qz-question-box {
    background: var(--qz-surface);
    border: 1px solid var(--qz-border);
    border-radius: var(--qz-radius);
    padding: 28px 24px;
  }
  .qz-question-text {
    font-family: var(--qz-font-display);
    font-weight: 800; font-size: clamp(20px,4vw,28px);
    letter-spacing: 0.03em;
    color: var(--qz-text);
    line-height: 1.2;
    margin: 0 0 24px;
  }

  /* Answer option */
  .qz-option {
    width: 100%; text-align: left;
    padding: 14px 18px;
    background: var(--qz-surface2);
    border: 1px solid var(--qz-border);
    border-radius: 6px;
    color: var(--qz-text);
    font-family: var(--qz-font-body);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    transition: border-color 0.15s, background 0.15s, transform 0.1s;
  }
  .qz-option:hover {
    border-color: rgba(208,2,27,0.5);
    background: rgba(208,2,27,0.05);
    transform: translateX(4px);
  }
  .qz-option:active { transform: scale(0.99); }
  .qz-option-hint {
    font-size: 10px; font-weight: 700;
    letter-spacing: 0.1em; text-transform: uppercase;
    color: var(--qz-dim);
    transition: color 0.15s;
    white-space: nowrap;
    font-family: var(--qz-font-display);
  }
  .qz-option:hover .qz-option-hint { color: rgba(208,2,27,0.6); }

  /* Result badge */
  .qz-rank-badge {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 7px 16px;
    border-radius: 30px;
    border: 1px solid;
    font-family: var(--qz-font-display);
    font-weight: 700; font-size: 15px;
    letter-spacing: 0.06em; text-transform: uppercase;
  }

  /* ID Card */
  .qz-id-card {
    background: var(--qz-surface);
    border: 2px solid var(--qz-border);
    border-radius: 12px;
    overflow: hidden;
    position: relative;
    max-width: 400px;
    width: 100%;
  }
  .qz-card-top-bar { height: 4px; width: 100%; }
  .qz-card-watermark {
    position: absolute; bottom: -20px; right: -20px;
    opacity: 0.03; pointer-events: none; user-select: none;
  }
  .qz-card-label {
    font-family: var(--qz-font-display);
    font-size: 9px; font-weight: 700;
    letter-spacing: 0.25em; text-transform: uppercase;
    color: var(--qz-muted);
  }

  /* Buttons */
  .qz-btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    font-family: var(--qz-font-display);
    font-weight: 700; font-size: 15px;
    letter-spacing: 0.06em; text-transform: uppercase;
    padding: 12px 24px;
    border-radius: 6px;
    border: none; cursor: pointer;
    transition: background 0.15s, opacity 0.15s, transform 0.1s;
  }
  .qz-btn:active { transform: scale(0.97); }
  .qz-btn:disabled { opacity: 0.4; cursor: not-allowed; pointer-events: none; }
  .qz-btn-primary { background: var(--qz-red); color: #fff; }
  .qz-btn-primary:hover { background: #aa0015; }
  .qz-btn-outline { background: transparent; border: 1px solid var(--qz-border); color: var(--qz-muted); }
  .qz-btn-outline:hover { border-color: rgba(208,2,27,0.4); color: var(--qz-text); }
  .qz-btn-success { background: transparent; border: 1px solid rgba(0,190,90,0.3); color: #00be5a; }

  /* Input */
  .qz-input {
    width: 100%;
    background: var(--qz-surface2);
    border: 1px solid var(--qz-border);
    border-radius: 6px;
    color: var(--qz-text);
    font-family: var(--qz-font-body);
    font-size: 14px;
    padding: 11px 14px;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .qz-input:focus { border-color: var(--qz-red); box-shadow: 0 0 0 3px rgba(208,2,27,0.1); }
  .qz-input::placeholder { color: var(--qz-dim); }

  /* Eyebrow */
  .qz-eyebrow {
    font-family: var(--qz-font-display);
    font-size: 10px; font-weight: 700;
    letter-spacing: 0.3em; text-transform: uppercase;
    color: var(--qz-red);
  }

  .qz-divider { height: 1px; background: var(--qz-border); }

  @keyframes qz-spin { to { transform: rotate(360deg); } }
  .qz-spin { animation: qz-spin 0.9s linear infinite; }
  @keyframes qz-pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
  .qz-pulse { animation: qz-pulse 1.5s ease-in-out infinite; }
`;

function injectStyles() {
  if (document.getElementById("qz-styles")) return;
  const el = document.createElement("style");
  el.id = "qz-styles";
  el.textContent = STYLES;
  document.head.appendChild(el);
}

/* ── Rank helper ─────────────────────────────────────────────── */
function getBkpRank(score, max) {
  const ratio = max > 0 ? score / max : 0;
  if (ratio >= 0.8) return {
    badge: "Certified REAL BKP",
    badgeColor: "#f59e0b", badgeBg: "rgba(245,158,11,0.1)", badgeBorder: "rgba(245,158,11,0.3)",
    gradientFrom: "#f59e0b", gradientTo: "#D0021B",
    desc: "You know Emiway inside out! You are officially street-certified REAL BKP.",
    icon: <ShieldCheck size={16} color="#f59e0b" />,
  };
  if (ratio >= 0.4) return {
    badge: "Macha BKP",
    badgeColor: "#c084fc", badgeBg: "rgba(168,85,247,0.1)", badgeBorder: "rgba(168,85,247,0.3)",
    gradientFrom: "#a855f7", gradientTo: "#6366f1",
    desc: "Good knowledge. You are definitely in the circle, Machayenge!",
    icon: <Award size={16} color="#c084fc" />,
  };
  return {
    badge: "Certified NAKLI BKP",
    badgeColor: "#ff4455", badgeBg: "rgba(208,2,27,0.1)", badgeBorder: "rgba(208,2,27,0.3)",
    gradientFrom: "#D0021B", gradientTo: "#7f1d1d",
    desc: "Oho! You need to stream the albums again. Certified NAKLI BKP!",
    icon: <ShieldAlert size={16} color="#ff4455" />,
  };
}

/* ── Main Component ──────────────────────────────────────────── */
export function Quiz() {
  injectStyles();
  const { user, profile } = useAuthStore();
  const cardRef = useRef(null);

  const [quizzes, setQuizzes] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [step, setStep] = useState("select");
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  const [guestName, setGuestName] = useState("");
  const [verificationCode] = useState(() => `BKP-${Math.floor(Math.random() * 90000) + 10000}`);
  const [loading, setLoading] = useState(true);
  const [savingResult, setSavingResult] = useState(false);
  const [resultSaved, setResultSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await databases.listDocuments(DATABASE_ID, QUIZ_COLL, [Query.equal("is_active", true)]);
        setQuizzes(res.documents);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    })();
  }, []);

  const handleStartQuiz = async (quiz) => {
    if (!user && !guestName.trim()) { alert("Please enter a display name or login first!"); return; }
    try {
      setLoading(true);
      const res = await databases.listDocuments(DATABASE_ID, QUEST_COLL, [Query.equal("quiz_id", quiz.$id), Query.orderAsc("order")]);
      if (!res.documents.length) { alert("This quiz has no questions yet."); return; }
      setQuestions(res.documents);
      setSelectedQuiz(quiz);
      setCurrentQ(0); setScore(0); setResultSaved(false);
      let max = 0;
      res.documents.forEach(q => {
        try { max += Math.max(...JSON.parse(q.points_mapping)); } catch { max += 10; }
      });
      setMaxScore(max);
      setStep("play");
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleAnswer = (points) => {
    const newScore = score + points;
    setScore(newScore);
    if (currentQ + 1 < questions.length) {
      setCurrentQ(p => p + 1);
    } else {
      setStep("calculating");
      setTimeout(() => setStep("result"), 2000);
    }
  };

  const handleDownloadCard = async () => {
    if (!cardRef.current) return;
    try {
      const canvas = await html2canvas(cardRef.current, { useCORS: true, allowTaint: true, backgroundColor: "#151515" });
      const link = document.createElement("a");
      link.download = `${(profile?.username || user?.name || guestName).replace(/\s+/g, "_")}_BKP_Card.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch { alert("Failed to save. Please screenshot instead!"); }
  };

  const handleSaveResult = async () => {
    if (!user || !selectedQuiz) return;
    setSavingResult(true);
    try {
      await databases.createDocument(DATABASE_ID, RESULTS_COLL, "unique()", {
        quiz_id: selectedQuiz.$id, user_id: user.$id, score, badge: rank.badge, is_public: true
      });
      setResultSaved(true);
    } catch { alert("Failed to link result."); }
    finally { setSavingResult(false); }
  };

  const rank = getBkpRank(score, maxScore);
  const displayName = profile?.username || user?.name || guestName;

  if (loading && step === "select") {
    return (
      <div className="qz-wrap" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <Loader2 size={24} color="#D0021B" className="qz-spin" />
      </div>
    );
  }

  return (
    <div className="qz-wrap">
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 16px 80px" }}>

        {/* ── SELECT ── */}
        {step === "select" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div style={{ textAlign: "center", marginBottom: 40 }}>
              <div className="qz-eyebrow" style={{ marginBottom: 10 }}>Prove Your Street Cred</div>
              <h1 className="qz-page-title">BKP <span>Quotient</span> Quiz</h1>
              <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "#777", marginTop: 12, lineHeight: 1.6, maxWidth: 460, margin: "12px auto 0" }}>
                Are you a true independent follower of Emiway Bantai, or just a NAKLI BKP?
              </p>
            </div>

            {!user && (
              <div style={{ background: "var(--qz-surface)", border: "1px solid var(--qz-border)", borderRadius: "var(--qz-radius)", padding: "20px 20px", marginBottom: 24 }}>
                <label style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 12, fontWeight: 700, color: "var(--qz-muted)", letterSpacing: "0.08em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>
                  Your Display Name
                </label>
                <input
                  className="qz-input"
                  value={guestName}
                  onChange={e => setGuestName(e.target.value)}
                  placeholder="e.g. Bunty Fan 07"
                />
                <p style={{ fontSize: 11, color: "var(--qz-dim)", marginTop: 8, fontFamily: "'DM Sans',sans-serif", lineHeight: 1.5 }}>
                  Or <a href="/login" style={{ color: "var(--qz-red)", fontWeight: 600, textDecoration: "none" }}>login</a> to link results to your public profile card.
                </p>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {quizzes.length === 0 ? (
                <div style={{ padding: "48px 24px", border: "1.5px dashed var(--qz-border)", borderRadius: "var(--qz-radius)", textAlign: "center" }}>
                  <HelpCircle size={28} color="var(--qz-dim)" style={{ margin: "0 auto 10px", display: "block" }} />
                  <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "var(--qz-muted)" }}>No active quizzes right now. Check back soon!</p>
                </div>
              ) : (
                quizzes.map(quiz => (
                  <div key={quiz.$id} className="qz-quiz-row" onClick={() => handleStartQuiz(quiz)}>
                    <div>
                      <p className="qz-quiz-title">{quiz.title}</p>
                      {quiz.description && <p className="qz-quiz-desc">{quiz.description}</p>}
                    </div>
                    <div className="qz-arrow-btn">
                      <ArrowRight size={16} color="#fff" />
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* ── PLAY ── */}
        {step === "play" && selectedQuiz && questions[currentQ] && (
          <div style={{ maxWidth: 600, margin: "0 auto" }}>
            {/* Progress */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 12, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--qz-muted)" }}>
                  Question {currentQ + 1} of {questions.length}
                </span>
                <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 12, letterSpacing: "0.1em", color: "var(--qz-muted)" }}>
                  {score} pts
                </span>
              </div>
              <div className="qz-progress-track">
                <div className="qz-progress-fill" style={{ width: `${((currentQ + 1) / questions.length) * 100}%` }} />
              </div>
            </div>

            {/* Question */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQ}
                className="qz-question-box"
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.25 }}
              >
                <p className="qz-question-text">{questions[currentQ].question_text}</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {JSON.parse(questions[currentQ].options).map((option, idx) => {
                    let points = 0;
                    try { points = JSON.parse(questions[currentQ].points_mapping)[idx] || 0; } catch { }
                    return (
                      <button key={idx} className="qz-option" onClick={() => handleAnswer(points)}>
                        <span>{option}</span>
                        <span className="qz-option-hint">Select</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* ── CALCULATING ── */}
        {step === "calculating" && (
          <div style={{ textAlign: "center", padding: "80px 24px" }}>
            <Loader2 size={40} color="#D0021B" className="qz-spin" style={{ margin: "0 auto 20px", display: "block" }} />
            <div className="qz-page-title qz-pulse" style={{ fontSize: 28, marginBottom: 10 }}>Calculating BKP Quotient...</div>
            <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "var(--qz-muted)" }}>
              Validating your answers against Emiway's lyrics and credentials.
            </p>
          </div>
        )}

        {/* ── RESULT ── */}
        {step === "result" && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            {/* Banner */}
            <div style={{ textAlign: "center", marginBottom: 36 }}>
              <span className="qz-rank-badge" style={{ background: rank.badgeBg, borderColor: rank.badgeBorder, color: rank.badgeColor, marginBottom: 16, display: "inline-flex" }}>
                {rank.icon} {rank.badge}
              </span>
              <h1 className="qz-page-title" style={{ marginBottom: 10 }}>
                Your Score: <span>{score}</span> / {maxScore}
              </h1>
              <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "var(--qz-muted)", lineHeight: 1.6 }}>{rank.desc}</p>
            </div>

            {/* ID Card */}
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 32 }}>
              <div ref={cardRef} className="qz-id-card">
                <div className="qz-card-top-bar" style={{ background: `linear-gradient(90deg, ${rank.gradientFrom}, ${rank.gradientTo})` }} />
                <div style={{ padding: "24px" }}>
                  {/* Card header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "1px solid var(--qz-border)", paddingBottom: 14, marginBottom: 20 }}>
                    <div>
                      <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 18, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--qz-red)" }}>BKP IDENTITY CARD</div>
                      <div className="qz-card-label">Verified Fan Network</div>
                    </div>
                    <div style={{ padding: "3px 8px", background: "rgba(208,2,27,0.1)", border: "1px solid rgba(208,2,27,0.2)", borderRadius: 4 }}>
                      <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", color: "var(--qz-red)" }}>LEVEL 1</span>
                    </div>
                  </div>

                  {/* Card body */}
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, textAlign: "center" }}>
                    {/* Avatar */}
                    <div style={{ width: 84, height: 84, borderRadius: "50%", overflow: "hidden", border: "2px solid rgba(208,2,27,0.3)", background: "var(--qz-surface2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {profile?.avatar_url
                        ? <img src={profile.avatar_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        : user?.name
                          ? <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 32, color: "var(--qz-red)" }}>{user.name.charAt(0).toUpperCase()}</div>
                          : <User size={28} color="var(--qz-dim)" />}
                    </div>

                    {/* Name */}
                    <div>
                      <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 22, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--qz-text)", lineHeight: 1 }}>{displayName}</div>
                      <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 11, color: "var(--qz-muted)", marginTop: 3 }}>@{profile?.username || displayName.toLowerCase().replace(/\s+/g, "")}</div>
                    </div>

                    {/* Rank badge */}
                    <div style={{ background: rank.badgeBg, border: `1px solid ${rank.badgeBorder}`, borderRadius: 6, padding: "8px 16px" }}>
                      <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 900, fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: rank.badgeColor }}>{rank.badge}</div>
                      <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 10, color: "var(--qz-muted)", marginTop: 2 }}>
                        BKP Quotient: {score} pts ({Math.round((score / maxScore) * 100)}%)
                      </div>
                    </div>

                    {/* Footer */}
                    <div style={{ width: "100%", borderTop: "1px solid var(--qz-border)", paddingTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", textAlign: "left", gap: 12 }}>
                      {[["Card Issued", new Date().toLocaleDateString()], ["Verification Code", verificationCode]].map(([lbl, val]) => (
                        <div key={lbl}>
                          <div className="qz-card-label" style={{ marginBottom: 2 }}>{lbl}</div>
                          <div style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 13, color: "var(--qz-text)", letterSpacing: "0.04em" }}>{val}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
              <button className="qz-btn qz-btn-primary" onClick={handleDownloadCard}>
                <Download size={15} /> Save ID Card
              </button>
              {user && !resultSaved && (
                <button className="qz-btn qz-btn-outline" onClick={handleSaveResult} disabled={savingResult}>
                  {savingResult ? <Loader2 size={14} className="qz-spin" /> : <><Save size={14} /> Link to Profile</>}
                </button>
              )}
              {user && resultSaved && (
                <button className="qz-btn qz-btn-success" disabled>
                  <Check size={14} /> Linked to Profile
                </button>
              )}
              <button className="qz-btn qz-btn-outline" onClick={() => setStep("select")}>
                <RotateCcw size={14} /> Retake Quiz
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}