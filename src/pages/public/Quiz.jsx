// Quiz.jsx — Barlow Condensed + DM Sans design system (Production Rehaul)
import { useState, useEffect, useRef, useCallback } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { client, databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { motion, AnimatePresence } from "framer-motion";
import {
  Award, HelpCircle, ArrowRight, RotateCcw,
  User, Check, ShieldAlert, ShieldCheck, Save, Loader2,
  Clock, CheckCircle2, AlertTriangle, Play, ChevronDown, ChevronUp, Folder, FolderOpen
} from "lucide-react";
import { awardXP } from "@/lib/xp";
import { isQuizActive, getScheduleLabel, getHumanScheduleDescription } from "@/lib/scheduleUtils";
import { useToast } from "@/context/ToastContext";
import { RatingInteraction } from "@/components/ui/RatingInteraction";
import { cacheKey, clearCache, getOrFetch } from "@/lib/queryCache";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const QUEST_COLL = "quiz_questions";
const RESULTS_COLL = "quiz_results";
const DAILY_Q_COLL = "daily_questions";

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
    --qz-radius: 12px;
  }

  .qz-wrap { font-family: var(--qz-font-body); background: var(--qz-bg); min-height: 100vh; box-sizing: border-box; }
  .qz-wrap * { box-sizing: border-box; }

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

  .qz-card {
    background: var(--qz-surface);
    border: 1px solid var(--qz-border);
    border-radius: var(--qz-radius);
    overflow: hidden;
  }
  .qz-card-inner { padding: 24px; }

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
  
  .qz-quiz-row.completed {
    border-left: 4px solid #10B981;
  }

  .qz-quiz-title {
    font-family: var(--qz-font-display);
    font-weight: 700; font-size: 18px;
    letter-spacing: 0.04em; text-transform: uppercase;
    color: var(--qz-text);
    transition: color 0.15s;
    margin: 0 0 3px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .qz-quiz-row:hover .qz-quiz-title { color: var(--qz-red); }
  .qz-quiz-desc { font-size: 12px; color: var(--qz-muted); font-family: var(--qz-font-body); margin: 0 0 4px 0; }
  .qz-quiz-meta { font-size: 10px; font-family: var(--qz-font-display); font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--qz-muted); }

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

  .qz-progress-track {
    height: 6px;
    background: var(--qz-dim);
    border-radius: 3px;
    overflow: hidden;
  }
  .qz-progress-fill {
    height: 100%; background: var(--qz-red);
    border-radius: 3px;
    transition: width 0.3s ease;
  }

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
  .qz-option:hover:not(:disabled) {
    border-color: rgba(208,2,27,0.5);
    background: rgba(208,2,27,0.05);
    transform: translateX(4px);
  }
  .qz-option:active:not(:disabled) { transform: scale(0.99); }
  
  .qz-option.correct {
    border-color: #10B981 !important;
    background: rgba(16, 185, 129, 0.08) !important;
    color: #10B981 !important;
  }
  .qz-option.incorrect {
    border-color: #EF4444 !important;
    background: rgba(239, 68, 68, 0.08) !important;
    color: #EF4444 !important;
  }

  .qz-option-hint {
    font-size: 10px; font-weight: 700;
    letter-spacing: 0.1em; text-transform: uppercase;
    color: var(--qz-dim);
    transition: color 0.15s;
    white-space: nowrap;
    font-family: var(--qz-font-display);
  }
  .qz-option:hover:not(:disabled) .qz-option-hint { color: rgba(208,2,27,0.6); }

  .qz-rank-badge {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 7px 16px;
    border-radius: 30px;
    border: 1px solid;
    font-family: var(--qz-font-display);
    font-weight: 700; font-size: 15px;
    letter-spacing: 0.06em; text-transform: uppercase;
  }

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

  .qz-folder-card {
    background: var(--qz-surface);
    border: 1px solid var(--qz-border);
    border-radius: var(--qz-radius);
    overflow: hidden;
    transition: border-color 0.15s, background 0.15s;
    margin-bottom: 12px;
  }
  .qz-folder-header {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding: 16px 20px;
    cursor: pointer;
    user-select: none;
    transition: background 0.15s;
  }
  .qz-folder-header:hover {
    background: var(--qz-surface2);
  }
  .qz-folder-title {
    font-family: var(--qz-font-display);
    font-weight: 700; font-size: 18px;
    letter-spacing: 0.04em; text-transform: uppercase;
    color: var(--qz-text);
    display: flex; align-items: center; gap: 10px;
  }
  .qz-folder-meta {
    font-size: 11px;
    font-family: var(--qz-font-display);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #c084fc;
    background: rgba(168, 85, 247, 0.1);
    padding: 2px 8px;
    border-radius: 12px;
  }
  .qz-folder-content {
    border-top: 1px solid var(--qz-border);
    background: rgba(0, 0, 0, 0.15);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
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
  const { user, profile } = useAuthStore();
  const { showSuccess, showError } = useToast();

  // Inject styles once on mount
  useEffect(() => { injectStyles(); }, []);

  const [quizzes, setQuizzes] = useState([]);
  const [dailyQuestions, setDailyQuestions] = useState([]);
  const [completedQuizIds, setCompletedQuizIds] = useState(new Set());
  const [questions, setQuestions] = useState([]);
  const [step, setStep] = useState("select");
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  
  // Game Play States
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  
  // Countdown Timer
  const [timeLeft, setTimeLeft] = useState(0);
  const timerRef = useRef(null);
  const quizStartTime = useRef(null);

  // Education Mode Review states
  const [selectedOptIdx, setSelectedOptIdx] = useState(null);
  const [feedbackRevealed, setFeedbackRevealed] = useState(false);

  // Verification & Database integration states
  const [loading, setLoading] = useState(true);
  const [savingResult, setSavingResult] = useState(false);
  const [xpStatus, setXpStatus] = useState(null); // { type: 'first'|'claimed', amount, code }
  const [resultSaved, setResultSaved] = useState(false);

  // Folder states for categories
  const [expandedCategories, setExpandedCategories] = useState({});
  const toggleCategory = (catName) => {
    setExpandedCategories(prev => ({
      ...prev,
      [catName]: !prev[catName]
    }));
  };

  // Debounce ref to prevent realtime subscription stampede
  const realtimeDebounceRef = useRef(null);

  const fetchQuizzesAndResults = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      // Fetch active quizzes
      const res = await getOrFetch(
        cacheKey("quizzes", "active"),
        () => databases.listDocuments(DATABASE_ID, QUIZ_COLL, [
          Query.equal("is_active", true)
        ]),
        15 * 60 * 1000
      );

      // Dynamic schedule filtration
      const activeQuizzes = res.documents.filter(q => !q.archived_at && isQuizActive(q));
      setQuizzes(activeQuizzes);

      // Fetch active daily questions
      try {
        const dqRes = await getOrFetch(
          cacheKey("quizzes", "daily_questions"),
          () => databases.listDocuments(DATABASE_ID, DAILY_Q_COLL, [
            Query.equal("is_active", true)
          ]),
          15 * 60 * 1000
        );
        const activeDQs = dqRes.documents.filter(dq => !dq.archived_at && isQuizActive(dq));
        setDailyQuestions(activeDQs);
      } catch (dqErr) {
        console.error("Failed loading daily questions:", dqErr);
      }

      // Load logged-in user results
      if (user) {
        const resultsRes = await getOrFetch(
          cacheKey("quizzes", "results", user.$id),
          () => databases.listDocuments(DATABASE_ID, RESULTS_COLL, [
            Query.equal("user_id", user.$id)
          ]),
          1 * 60 * 1000
        );
        const completedIds = new Set(resultsRes.documents.map(d => d.quiz_id));
        setCompletedQuizIds(completedIds);
      }
    } catch (err) {
      console.error("Failed loading quizzes:", err);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [user]);

  // Fetch quizzes and attempts on mount; debounce realtime updates
  useEffect(() => {
    fetchQuizzesAndResults(true);

    const channels = [
      `databases.${DATABASE_ID}.collections.${QUIZ_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.${DAILY_Q_COLL}.documents`,
      `databases.${DATABASE_ID}.collections.${RESULTS_COLL}.documents`,
    ];

    const unsubscribe = client.subscribe(channels, (event) => {
      const { events, payload } = event;
      const isWrite = events?.some((e) =>
        e.includes(".create") || e.includes(".update") || e.includes(".delete")
      );
      if (!isWrite) return;

      // Filter user results: Only update if the result is for the current user
      const isResultsCollection = events.some(e => e.includes(`.${RESULTS_COLL}.`));
      if (isResultsCollection && payload?.user_id && payload.user_id !== user?.$id) {
        return;
      }

      // Debounce: collapse rapid-fire events into a single refresh
      clearTimeout(realtimeDebounceRef.current);
      realtimeDebounceRef.current = setTimeout(() => {
        clearCache("quizzes");
        fetchQuizzesAndResults(false);
      }, 600);
    });

    return () => {
      unsubscribe();
      clearTimeout(realtimeDebounceRef.current);
    };
  }, [fetchQuizzesAndResults, user]);

  // Timer tick effect
  useEffect(() => {
    if (step === "play" && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [step, timeLeft]);

  const handleStartQuiz = useCallback(async (quiz) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to take Quiz" } }));
      return;
    }
    try {
      setLoading(true);
      const res = await databases.listDocuments(DATABASE_ID, QUEST_COLL, [
        Query.equal("quiz_id", quiz.$id),
        Query.orderAsc("order")
      ]);

      if (!res.documents.length) {
        showError("This quiz has no questions yet.");
        setLoading(false);
        return;
      }

      setQuestions(res.documents);
      setSelectedQuiz(quiz);
      setCurrentQ(0);
      setScore(0);
      setSelectedOptIdx(null);
      setFeedbackRevealed(false);
      setResultSaved(false);
      setXpStatus(null);

      // Semantic sum of best answers per question
      let max = 0;
      res.documents.forEach(q => {
        try {
          const pts = JSON.parse(q.points_mapping);
          max += pts.length ? Math.max(...pts) : 10;
        } catch {
          max += 10;
        }
      });
      setMaxScore(max);

      // Initialize Time Limit
      setTimeLeft(quiz.time_limit_seconds > 0 ? quiz.time_limit_seconds : 0);

      quizStartTime.current = Date.now();
      setStep("play");
    } catch (err) {
      console.error("Failed starting quiz:", err);
      showError("Failed to load questions. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [showError, user]);

  const handleStartDailyQuestion = (dq) => {
    if (!user) {
      window.dispatchEvent(new CustomEvent("trigger-auth-modal", { detail: { title: "Sign in to take Quiz" } }));
      return;
    }
    setQuestions([dq]);
    setSelectedQuiz({
      ...dq,
      title: dq.question_text,
      time_limit_seconds: 0,
      is_daily_question: true
    });
    setCurrentQ(0);
    setScore(0);
    setSelectedOptIdx(null);
    setFeedbackRevealed(false);
    setResultSaved(false);
    setXpStatus(null);
    
    // Semantic sum of best answers per question
    let max = 0;
    try {
      const pts = JSON.parse(dq.points_mapping);
      max += pts.length ? Math.max(...pts) : 10;
    } catch {
      max += 10;
    }
    setMaxScore(max);
    setTimeLeft(0);
    quizStartTime.current = Date.now();
    setStep("play");
  };

  const handleOptionClick = (optIdx, points) => {
    if (feedbackRevealed) return; // Prevent double select
    setSelectedOptIdx(optIdx);
    
    // Add score
    setScore(prev => prev + points);

    if (selectedQuiz.show_correct_answers) {
      setFeedbackRevealed(true);
    } else {
      // Continue directly if review is disabled
      setTimeout(() => proceedNext(optIdx), 150);
    }
  };

  const proceedNext = useCallback(() => {
    setSelectedOptIdx(null);
    setFeedbackRevealed(false);
    setCurrentQ(prev => {
      const next = prev + 1;
      if (next < questions.length) return next;
      // Last question — trigger submission outside setState
      setTimeout(triggerSubmission, 0);
      return prev;
    });
  }, [questions.length]);

  const handleAutoSubmit = useCallback(() => {
    clearInterval(timerRef.current);
    showError("⏰ Time's up! Submitting your answers now.");
    triggerSubmission();
  }, [showError]);

  const triggerSubmission = async () => {
    setStep("calculating");
    clearInterval(timerRef.current);
    
    const timeTaken = quizStartTime.current ? Math.round((Date.now() - quizStartTime.current) / 1000) : 0;
    
    // Auto Save Score & XP check
    setTimeout(async () => {
      setStep("result");
      if (user && selectedQuiz) {
        setSavingResult(true);
        try {
          const code = `BKP-${Math.floor(Math.random() * 90000) + 10000}`;
          
          // 1. Write the results document first (Appwrite Server unique composite index triggers here)
          const doc = await databases.createDocument(DATABASE_ID, RESULTS_COLL, "unique()", {
            quiz_id: selectedQuiz.$id,
            user_id: user.$id,
            score: score,
            badge: getBkpRank(score, maxScore).badge,
            is_public: true,
            xp_awarded: 0, 
            is_first_attempt: false, 
            verification_code: code,
            time_taken_seconds: timeTaken,
            completed_at: new Date().toISOString()
          });

          // 2. If successfully created, it is the FIRST attempt! Award XP
          const finalXpAmount = selectedQuiz.xp_reward && selectedQuiz.xp_reward > 0 
            ? selectedQuiz.xp_reward 
            : score;
            
          const xpRes = await awardXP(user.$id, finalXpAmount, `Completed Quiz: ${selectedQuiz.title || selectedQuiz.question_text || "Daily Question"}`);
          
          if (xpRes.success) {
            // Update document to lock-in the awarded XP values
            await databases.updateDocument(DATABASE_ID, RESULTS_COLL, doc.$id, {
              xp_awarded: finalXpAmount,
              is_first_attempt: true
            });
            setXpStatus({ type: "first", amount: finalXpAmount, code });
          } else {
            setXpStatus({ type: "first", amount: finalXpAmount, code });
          }
          
          // Update local checklist state
          setCompletedQuizIds(prev => new Set([...prev, selectedQuiz.$id]));
          setResultSaved(true);
        } catch (err) {
          console.error("Save error:", err);
          if (err.code === 409 || (err.message && err.message.includes("unique"))) {
            // Uniqueness composite index hit! User has already completed this quiz.
            setXpStatus({ type: "claimed", amount: 0, code: "N/A" });
            setResultSaved(true);
          } else {
            setXpStatus({ type: "error", amount: 0, code: "N/A" });
          }
        } finally {
          setSavingResult(false);
        }
      }
    }, 2000);
  };

  const rank = getBkpRank(score, maxScore);
  const displayName = profile?.username || user?.name || "Guest";

  // Dynamic splits
  const featuredQuizzes = quizzes.filter(q => q.is_featured);
  const regularQuizzes = quizzes.filter(q => !q.is_featured);

  const featuredDQs = dailyQuestions.filter(q => q.is_featured);
  const regularDQs = dailyQuestions.filter(q => !q.is_featured);
  const allFeaturedEvents = [...featuredQuizzes, ...featuredDQs];
  
  // Categorize regular quizzes
  const standaloneQuizzes = regularQuizzes.filter(q => !q.category || q.category === "Individual");
  const groupedCategories = regularQuizzes.reduce((acc, q) => {
    if (q.category && q.category !== "Individual") {
      if (!acc[q.category]) {
        acc[q.category] = [];
      }
      acc[q.category].push(q);
    }
    return acc;
  }, {});

  if (loading && step === "select") {
    return (
      <div className="qz-wrap" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "70vh" }}>
        <Loader2 size={32} color="#D0021B" className="qz-spin" />
      </div>
    );
  }

  return (
    <div className="qz-wrap">
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "40px 16px 80px" }}>

        {/* ── SELECT SCREEN ── */}
        {step === "select" && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div style={{ textAlign: "center", marginBottom: 40 }}>
              <div className="qz-eyebrow" style={{ marginBottom: 10 }}>Prove Your Street Cred</div>
              <h1 className="qz-page-title">BKP <span>Quotient</span> Hub</h1>
              <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 14, color: "#777", marginTop: 12, lineHeight: 1.6, maxWidth: 460, margin: "12px auto 0" }}>
                Claim XP daily, prove your organic loyalty, and rise on the street credentials ladder.
              </p>
            </div>

            {/* Featured Section */}
            {allFeaturedEvents.length > 0 && (
              <div style={{ marginBottom: 32 }}>
                <span style={{ fontSize: 11, fontFamily: "'Barlow Condensed', monospace", letterSpacing: "0.15em", color: "#E8B84B", textTransform: "uppercase", display: "block", marginBottom: 12 }}>
                  🔥 Featured Daily Events
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {allFeaturedEvents.map(event => {
                    const isDone = completedQuizIds.has(event.$id);
                    const isDQ = !!event.question_text;
                    const eventTitle = isDQ ? event.question_text : event.title;
                    const startHandler = isDone ? null : (isDQ ? () => handleStartDailyQuestion(event) : () => handleStartQuiz(event));
                    return (
                      <div
                        key={event.$id}
                        className={`qz-quiz-row ${isDone ? "completed" : ""}`}
                        style={{
                          border: isDone ? "1px solid rgba(16, 185, 129, 0.25)" : "1px solid rgba(232, 184, 75, 0.35)",
                          background: isDone ? "rgba(16, 185, 129, 0.02)" : "rgba(232, 184, 75, 0.03)",
                          borderLeft: isDone ? "4px solid #10B981" : "4px solid #E8B84B",
                          cursor: isDone ? "not-allowed" : "pointer",
                          opacity: isDone ? 0.75 : 1
                        }}
                        onClick={startHandler}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p className="qz-quiz-title" style={{ color: "#E8B84B" }}>
                            {eventTitle}
                            {isDone && <CheckCircle2 size={15} color="#10B981" style={{ display: "inline", marginLeft: 6 }} />}
                          </p>
                          {event.description && <p className="qz-quiz-desc">{event.description}</p>}
                          <div className="qz-quiz-meta" style={{ display: "flex", gap: 14, color: "rgba(232,184,75,0.6)" }}>
                            <span>🎯 {event.xp_reward > 0 ? `+${event.xp_reward} XP` : "Score XP"}</span>
                            <span>⏱️ {event.time_limit_seconds > 0 ? `${Math.round(event.time_limit_seconds / 60)}m limit` : "no limit"}</span>
                            {isDone && <span style={{ color: "#10B981" }}>XP CLAIMED</span>}
                          </div>
                        </div>
                        <div className="qz-arrow-btn" style={{ background: isDone ? "#222" : "#E8B84B", border: isDone ? "1px solid rgba(16,185,129,0.3)" : "none" }}>
                          {isDone ? <Check size={14} color="#10B981" /> : <Play size={14} color="#111" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Empty state */}
            {regularQuizzes.length === 0 && featuredQuizzes.length === 0 && dailyQuestions.length === 0 && (
              <div style={{ padding: "48px 24px", border: "1.5px dashed var(--qz-border)", borderRadius: "var(--qz-radius)", textAlign: "center", marginBottom: 24 }}>
                <HelpCircle size={28} color="var(--qz-dim)" style={{ margin: "0 auto 10px", display: "block" }} />
                <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "var(--qz-muted)" }}>No active events right now. Check back soon!</p>
              </div>
            )}

            {/* Grouped Campaigns & Series */}
            {Object.keys(groupedCategories).length > 0 && (
              <div style={{ marginBottom: 32 }}>
                <span style={{ fontSize: 11, fontFamily: "'Barlow Condensed', monospace", letterSpacing: "0.15em", color: "var(--qz-muted)", textTransform: "uppercase", display: "block", marginBottom: 12 }}>
                  📂 Grouped Campaigns & Series
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {Object.entries(groupedCategories).map(([catName, catQuizzes]) => {
                    const isExpanded = !!expandedCategories[catName];
                    const completedCount = catQuizzes.filter(q => completedQuizIds.has(q.$id)).length;
                    
                    return (
                      <div key={catName} className="qz-folder-card">
                        <div className="qz-folder-header" onClick={() => toggleCategory(catName)}>
                          <div className="qz-folder-title">
                            {isExpanded ? <FolderOpen size={20} color="#c084fc" /> : <Folder size={20} color="#c084fc" />}
                            <span>{catName}</span>
                            <span className="qz-folder-meta">
                              {completedCount}/{catQuizzes.length} DONE
                            </span>
                          </div>
                          <div>
                            {isExpanded ? <ChevronUp size={16} color="var(--qz-muted)" /> : <ChevronDown size={16} color="var(--qz-muted)" />}
                          </div>
                        </div>
                        
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              style={{ overflow: "hidden" }}
                            >
                              <div className="qz-folder-content">
                                {catQuizzes.map(quiz => {
                                  const isDone = completedQuizIds.has(quiz.$id);
                                  return (
                                    <div
                                      key={quiz.$id}
                                      className={`qz-quiz-row ${isDone ? "completed" : ""}`}
                                      onClick={isDone ? null : () => handleStartQuiz(quiz)}
                                      style={{
                                        cursor: isDone ? "not-allowed" : "pointer",
                                        opacity: isDone ? 0.75 : 1
                                      }}
                                    >
                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <p className="qz-quiz-title">
                                          {quiz.title}
                                          {isDone && <CheckCircle2 size={15} color="#10B981" style={{ display: "inline", marginLeft: 6 }} />}
                                        </p>
                                        {quiz.description && <p className="qz-quiz-desc">{quiz.description}</p>}
                                        <div className="qz-quiz-meta" style={{ display: "flex", gap: 14 }}>
                                          <span style={{ color: isDone ? "#10B981" : "var(--qz-red)" }}>🎯 {quiz.xp_reward > 0 ? `+${quiz.xp_reward} XP` : "Score XP"}</span>
                                          <span>⏱️ {quiz.time_limit_seconds > 0 ? `${Math.round(quiz.time_limit_seconds / 60)}m` : "untimed"}</span>
                                        </div>
                                      </div>
                                      <div className="qz-arrow-btn" style={{ background: isDone ? "#222" : "rgba(255,255,255,0.06)", border: isDone ? "1px solid rgba(16,185,129,0.3)" : "1px solid var(--qz-border)" }}>
                                        {isDone ? <Check size={14} color="#10B981" /> : <ArrowRight size={16} color="#fff" />}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Standalone Quizzes Grid */}
            {standaloneQuizzes.length > 0 && (
              <div style={{ marginBottom: 32 }}>
                <span style={{ fontSize: 11, fontFamily: "'Barlow Condensed', monospace", letterSpacing: "0.15em", color: "var(--qz-muted)", textTransform: "uppercase", display: "block", marginBottom: 12 }}>
                  📚 Standalone Trivia & Questions
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {standaloneQuizzes.map(quiz => {
                    const isDone = completedQuizIds.has(quiz.$id);
                    return (
                      <div
                        key={quiz.$id}
                        className={`qz-quiz-row ${isDone ? "completed" : ""}`}
                        onClick={isDone ? null : () => handleStartQuiz(quiz)}
                        style={{
                          cursor: isDone ? "not-allowed" : "pointer",
                          opacity: isDone ? 0.75 : 1
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p className="qz-quiz-title">
                            {quiz.title}
                            {isDone && <CheckCircle2 size={15} color="#10B981" style={{ display: "inline", marginLeft: 6 }} />}
                          </p>
                          {quiz.description && <p className="qz-quiz-desc">{quiz.description}</p>}
                          <div className="qz-quiz-meta" style={{ display: "flex", gap: 14 }}>
                            <span style={{ color: isDone ? "#10B981" : "var(--qz-red)" }}>🎯 {quiz.xp_reward > 0 ? `+${quiz.xp_reward} XP` : "Score XP"}</span>
                            <span>⏱️ {quiz.time_limit_seconds > 0 ? `${Math.round(quiz.time_limit_seconds / 60)}m` : "untimed"}</span>
                            {quiz.schedule_type !== "always" && <span>🕒 Scheduled</span>}
                          </div>
                        </div>
                        <div className="qz-arrow-btn" style={{ background: isDone ? "#222" : "rgba(255,255,255,0.06)", border: isDone ? "1px solid rgba(16,185,129,0.3)" : "1px solid var(--qz-border)" }}>
                          {isDone ? <Check size={14} color="#10B981" /> : <ArrowRight size={16} color="#fff" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Standalone Daily Questions List */}
            {regularDQs.length > 0 && (
              <div>
                <span style={{ fontSize: 11, fontFamily: "'Barlow Condensed', monospace", letterSpacing: "0.15em", color: "var(--qz-muted)", textTransform: "uppercase", display: "block", marginBottom: 12 }}>
                  ✦ Daily Standalone Questions
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {regularDQs.map(dq => {
                    const isDone = completedQuizIds.has(dq.$id);
                    return (
                      <div
                        key={dq.$id}
                        className={`qz-quiz-row ${isDone ? "completed" : ""}`}
                        onClick={isDone ? null : () => handleStartDailyQuestion(dq)}
                        style={{
                          cursor: isDone ? "not-allowed" : "pointer",
                          opacity: isDone ? 0.75 : 1
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p className="qz-quiz-title">
                            {dq.question_text}
                            {isDone && <CheckCircle2 size={15} color="#10B981" style={{ display: "inline", marginLeft: 6 }} />}
                          </p>
                          <div className="qz-quiz-meta" style={{ display: "flex", gap: 14 }}>
                            <span style={{ color: isDone ? "#10B981" : "var(--qz-red)" }}>🎯 {dq.xp_reward > 0 ? `+${dq.xp_reward} XP` : "Score XP"}</span>
                            <span>⏱️ untimed</span>
                            {dq.schedule_type !== "always" && <span>🕒 Scheduled</span>}
                          </div>
                        </div>
                        <div className="qz-arrow-btn" style={{ background: isDone ? "#222" : "rgba(255,255,255,0.06)", border: isDone ? "1px solid rgba(16,185,129,0.3)" : "1px solid var(--qz-border)" }}>
                          {isDone ? <Check size={14} color="#10B981" /> : <ArrowRight size={16} color="#fff" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ── GAME PLAY SCREEN ── */}
        {step === "play" && selectedQuiz && questions[currentQ] && (
          <div style={{ maxWidth: 600, margin: "0 auto" }}>
            
            {/* HUD Status bar */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 13, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--qz-muted)" }}>
                  Question {currentQ + 1} of {questions.length}
                </span>
                
                <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                  {timeLeft > 0 && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 13, color: timeLeft <= 10 ? "var(--qz-red)" : "#f59e0b" }}>
                      <Clock size={14} /> {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                    </span>
                  )}
                  <span style={{ fontFamily: "'Barlow Condensed',sans-serif", fontWeight: 700, fontSize: 13, letterSpacing: "0.1em", color: "#E8B84B" }}>
                    Score: {score} pts
                  </span>
                </div>
              </div>
              <div className="qz-progress-track">
                <div className="qz-progress-fill" style={{ width: `${((currentQ + 1) / questions.length) * 100}%` }} />
              </div>
            </div>

            {/* Question Box */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQ}
                className="qz-question-box"
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.25 }}
              >
                {/* Optional Question Image */}
                {questions[currentQ].image_url && (
                  <div style={{ width: "100%", maxHeight: 180, overflow: "hidden", borderRadius: 8, marginBottom: 18 }}>
                    <img src={questions[currentQ].image_url} alt="Question Graphic" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </div>
                )}

                <p className="qz-question-text">{questions[currentQ].question_text}</p>
                
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {JSON.parse(questions[currentQ].options).map((option, idx) => {
                    let points = 0;
                    try {
                      points = JSON.parse(questions[currentQ].points_mapping)[idx] || 0;
                    } catch {}
                    
                    // Education highlight colors
                    let optClass = "";
                    if (feedbackRevealed) {
                      const isCorrect = idx === (questions[currentQ].correct_option_index || 0);
                      const isSelected = idx === selectedOptIdx;
                      if (isCorrect) optClass = "correct";
                      else if (isSelected && !isCorrect) optClass = "incorrect";
                    }

                    return (
                      <button
                        key={idx}
                        className={`qz-option ${optClass}`}
                        disabled={feedbackRevealed}
                        onClick={() => handleOptionClick(idx, points)}
                      >
                        <span>{option}</span>
                        {!feedbackRevealed && <span className="qz-option-hint">Select</span>}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation container (Education Review Mode) */}
                {feedbackRevealed && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--qz-border)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#10B981", fontSize: 13, fontWeight: 700, fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 6 }}>
                      <CheckCircle2 size={16} /> Solution Explanation
                    </div>
                    <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.7)", lineHeight: 1.6 }}>
                      {questions[currentQ].explanation || "The points have been mapped to your score according to street consensus values."}
                    </p>
                    <button className="qz-btn qz-btn-primary" style={{ marginTop: 18, width: "100%" }} onClick={proceedNext}>
                      Next Question <ArrowRight size={14} />
                    </button>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {/* ── CALCULATING SCREEN ── */}
        {step === "calculating" && (
          <div style={{ textAlign: "center", padding: "80px 24px" }}>
            <Loader2 size={40} color="#D0021B" className="qz-spin" style={{ margin: "0 auto 20px", display: "block" }} />
            <div className="qz-page-title qz-pulse" style={{ fontSize: 28, marginBottom: 10 }}>Saving credentials...</div>
            <p style={{ fontFamily: "'DM Sans',sans-serif", fontSize: 13, color: "var(--qz-muted)" }}>
              Atomic synchronization with your BKP Verified Identity Card on server database.
            </p>
          </div>
        )}

        {/* ── RESULT SCREEN ── */}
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
              
              {/* Secured transactional XP feedback banner */}
              {savingResult ? (
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 16px", borderRadius: 8, background: "rgba(255,255,255,0.03)", border: "1px solid var(--qz-border)", marginTop: 14, color: "var(--qz-muted)", fontSize: 12 }}>
                  <Loader2 size={13} className="qz-spin" /> Verifying score tokens with backend...
                </div>
              ) : xpStatus ? (
                <div style={{ display: "inline-block", marginTop: 14 }}>
                  {xpStatus.type === "first" ? (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, background: "rgba(16, 185, 129, 0.08)", border: "1px solid rgba(16,185,129,0.3)", color: "#10B981", fontSize: 12, fontWeight: 500 }}>
                      <CheckCircle2 size={14} /> Score recorded securely! You earned +{xpStatus.amount} XP.
                    </div>
                  ) : xpStatus.type === "claimed" ? (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, background: "rgba(245, 158, 11, 0.08)", border: "1px solid rgba(245,158,11,0.3)", color: "#E8B84B", fontSize: 12, fontWeight: 500 }}>
                      <AlertTriangle size={14} /> Already completed. Attempts are saved, but no new XP credited.
                    </div>
                  ) : (
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 16px", borderRadius: 8, background: "rgba(239, 68, 68, 0.08)", border: "1px solid rgba(239,68,68,0.3)", color: "#EF4444", fontSize: 12, fontWeight: 500 }}>
                      <ShieldAlert size={14} /> Offline mode: Score local, authenticate to save points globally.
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Rating Interaction */}
            <div style={{ display: "flex", justifyContent: "center", marginTop: 24, marginBottom: 24 }}>
              <RatingInteraction
                onChange={(rating) => {
                  showSuccess(`Thanks for rating this quiz as "${["Terrible", "Poor", "Okay", "Good", "Amazing"][rating - 1]}"!`);
                }}
              />
            </div>

            {/* Actions */}
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
              {!user && (
                <button className="qz-btn qz-btn-outline" onClick={() => window.location.href = "/login"}>
                  Login to save & claim XP
                </button>
              )}
              
              <button className="qz-btn qz-btn-outline" style={{ background: "var(--qz-red)", color: "#fff" }} onClick={() => setStep("select")}>
                <RotateCcw size={14} /> Back to Hub
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}