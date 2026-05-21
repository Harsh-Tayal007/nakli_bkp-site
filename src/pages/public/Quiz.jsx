import { useState, useEffect, useRef } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Award, 
  HelpCircle, 
  ArrowRight, 
  RotateCcw, 
  Download, 
  User, 
  Check, 
  ShieldAlert, 
  ShieldCheck, 
  Save, 
  Loader2 
} from "lucide-react";
import html2canvas from "html2canvas";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const QUEST_COLL = "quiz_questions";
const RESULTS_COLL = "quiz_results";

export function Quiz() {
  const { user, profile } = useAuthStore();
  const cardRef = useRef(null);

  // Lists
  const [quizzes, setQuizzes] = useState([]);
  const [questions, setQuestions] = useState([]);

  // Flow State
  const [step, setStep] = useState("select"); // select, play, calculating, result
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  const [guestName, setGuestName] = useState("");
  const [verificationCode] = useState(() => `BKP-${Math.floor(Math.random() * 90000) + 10000}`);

  // Loaders & Saving States
  const [loading, setLoading] = useState(true);
  const [savingResult, setSavingResult] = useState(false);
  const [resultSaved, setResultSaved] = useState(false);

  useEffect(() => {
    const fetchActiveQuizzes = async () => {
      try {
        setLoading(true);
        const res = await databases.listDocuments(DATABASE_ID, QUIZ_COLL, [
          Query.equal("is_active", true)
        ]);
        setQuizzes(res.documents);
      } catch (err) {
        console.error("Failed to load active quizzes:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchActiveQuizzes();
  }, []);

  const handleStartQuiz = async (quiz) => {
    if (!user && !guestName.trim()) {
      alert("Please enter a display name or login first!");
      return;
    }

    try {
      setLoading(true);
      const res = await databases.listDocuments(DATABASE_ID, QUEST_COLL, [
        Query.equal("quiz_id", quiz.$id),
        Query.orderAsc("order")
      ]);

      if (res.documents.length === 0) {
        alert("This quiz doesn't have any questions yet.");
        return;
      }

      setQuestions(res.documents);
      setSelectedQuiz(quiz);
      setCurrentQuestionIndex(0);
      setScore(0);
      setResultSaved(false);
      
      // Calculate max possible score
      let calculatedMax = 0;
      res.documents.forEach((q) => {
        try {
          const points = JSON.parse(q.points_mapping);
          calculatedMax += Math.max(...points);
        } catch {
          calculatedMax += 10; // Default fallback
        }
      });
      setMaxScore(calculatedMax);
      setStep("play");
    } catch (err) {
      console.error("Failed to load quiz questions:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (points) => {
    setScore((prev) => prev + points);

    if (currentQuestionIndex + 1 < questions.length) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      // Finished
      setStep("calculating");
      setTimeout(() => {
        setStep("result");
      }, 2000);
    }
  };

  // Determine Badge Rank
  const getBkpRank = (score, max) => {
    const ratio = max > 0 ? score / max : 0;
    if (ratio >= 0.8) {
      return {
        badge: "Certified REAL BKP",
        color: "from-amber-500 to-red-500 text-amber-400",
        bg: "bg-amber-500/10 border-amber-500/30",
        description: "You know Emiway inside out! You are officially street-certified REAL BKP.",
        icon: <ShieldCheck className="h-6 w-6 text-amber-400" />
      };
    } else if (ratio >= 0.40) {
      return {
        badge: "Macha BKP",
        color: "from-purple-500 to-indigo-500 text-purple-400",
        bg: "bg-purple-500/10 border-purple-500/30",
        description: "Good knowledge. You are definitely in the circle, Machayenge!",
        icon: <Award className="h-6 w-6 text-purple-400" />
      };
    } else {
      return {
        badge: "Certified NAKLI BKP",
        color: "from-red-600 to-rose-900 text-red-500",
        bg: "bg-red-500/10 border-red-500/30",
        description: "Oho! You need to stream the albums again. Certified NAKLI BKP!",
        icon: <ShieldAlert className="h-6 w-6 text-red-500" />
      };
    }
  };

  const rank = getBkpRank(score, maxScore);

  const handleDownloadCard = async () => {
    if (!cardRef.current) return;
    try {
      const canvas = await html2canvas(cardRef.current, {
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#0d0d0e"
      });
      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = `${(profile?.username || user?.name || guestName).replace(/\s+/g, "_")}_BKP_ID_Card.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to generate ID card image:", err);
      alert("Failed to save image. Please screenshot it instead!");
    }
  };

  const handleSaveResult = async () => {
    if (!user || !selectedQuiz) return;
    setSavingResult(true);
    try {
      await databases.createDocument(DATABASE_ID, RESULTS_COLL, "unique()", {
        quiz_id: selectedQuiz.$id,
        user_id: user.$id,
        score: score,
        badge: rank.badge,
        is_public: true
      });
      setResultSaved(true);
    } catch (err) {
      console.error("Failed to save result:", err);
      alert("Failed to link result to your profile.");
    } finally {
      setSavingResult(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex justify-center items-center">
        <Loader2 className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 py-12 max-w-4xl min-h-[80vh] flex flex-col justify-center">
      {/* ─── STEP 1: SELECT QUIZ ─── */}
      {step === "select" && (
        <div className="space-y-8 text-center max-w-xl mx-auto">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-6xl font-black font-heading tracking-tight">
              BKP <span className="text-primary">Quotient</span> Quiz
            </h1>
            <p className="text-muted-foreground text-lg">
              Prove your street cred. Are you a true independent follower of Emiway Bantai, or are you just a NAKLI BKP?
            </p>
          </div>

          {!user && (
            <div className="bg-card border border-border p-6 rounded-2xl space-y-4 text-left">
              <Label htmlFor="guestName">Enter Your Name (for BKP ID Card)</Label>
              <Input 
                id="guestName"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Bunty Fan 07"
              />
              <p className="text-xs text-muted-foreground">
                Alternatively, <a href="/login" className="text-primary hover:underline font-semibold">Login</a> to link results directly to your public profile card!
              </p>
            </div>
          )}

          <div className="grid gap-4">
            {quizzes.length === 0 ? (
              <div className="p-8 border border-dashed border-border rounded-2xl text-center">
                <HelpCircle className="h-10 w-10 mx-auto text-muted-foreground/50 mb-2" />
                <p className="text-muted-foreground">No active quizzes found. Please check back later!</p>
              </div>
            ) : (
              quizzes.map((quiz) => (
                <div 
                  key={quiz.$id}
                  className="bg-card border border-border rounded-2xl p-6 text-left flex justify-between items-center hover:border-primary/50 transition-all group cursor-pointer"
                  onClick={() => handleStartQuiz(quiz)}
                >
                  <div className="space-y-1">
                    <h3 className="text-xl font-heading font-bold group-hover:text-primary transition-colors">{quiz.title}</h3>
                    <p className="text-sm text-muted-foreground">{quiz.description}</p>
                  </div>
                  <Button size="icon" className="shrink-0 group-hover:translate-x-1 transition-transform">
                    <ArrowRight className="h-5 w-5" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ─── STEP 2: PLAYING QUIZ ─── */}
      {step === "play" && selectedQuiz && questions[currentQuestionIndex] && (
        <div className="max-w-2xl mx-auto w-full space-y-8">
          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-muted-foreground font-bold tracking-wider uppercase">
              <span>Question {currentQuestionIndex + 1} of {questions.length}</span>
              <span>Score: {score} pts</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>

          {/* Question Box */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQuestionIndex}
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.3 }}
              className="bg-card border border-border rounded-3xl p-8 space-y-6 shadow-xl"
            >
              <h2 className="text-2xl md:text-3xl font-heading font-black tracking-tight leading-snug">
                {questions[currentQuestionIndex].question_text}
              </h2>

              <div className="grid gap-3 pt-4">
                {JSON.parse(questions[currentQuestionIndex].options).map((option, index) => {
                  let points = 0;
                  try {
                    points = JSON.parse(questions[currentQuestionIndex].points_mapping)[index] || 0;
                  } catch { /* ignore error */ }

                  return (
                    <button
                      key={index}
                      onClick={() => handleAnswer(points)}
                      className="w-full text-left p-5 rounded-xl border border-border bg-background hover:bg-primary/5 hover:border-primary transition-all flex items-center justify-between group"
                    >
                      <span className="font-medium text-lg group-hover:text-primary transition-colors">{option}</span>
                      <span className="text-xs font-bold text-muted-foreground/30 group-hover:text-primary/50 transition-colors">Select</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* ─── STEP 3: CALCULATING RESULTS ─── */}
      {step === "calculating" && (
        <div className="text-center py-20 space-y-6">
          <Loader2 className="h-16 w-16 mx-auto text-primary animate-spin" />
          <h2 className="text-3xl font-heading font-black animate-pulse">Calculating BKP Quotient...</h2>
          <p className="text-muted-foreground">Validating your answers against Emiway's lyrics and credentials.</p>
        </div>
      )}

      {/* ─── STEP 4: RESULTS & ID CARD ─── */}
      {step === "result" && (
        <div className="space-y-12">
          {/* Rank Banner */}
          <div className="text-center space-y-4 max-w-xl mx-auto">
            <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-black border ${rank.bg}`}>
              {rank.icon}
              {rank.badge}
            </span>
            <h1 className="text-4xl md:text-5xl font-black font-heading">
              Your Score: <span className="text-primary">{score}</span> / {maxScore}
            </h1>
            <p className="text-muted-foreground">{rank.description}</p>
          </div>

          {/* Gamified ID Card */}
          <div className="flex justify-center">
            <div 
              ref={cardRef}
              className="w-full max-w-md bg-card border-2 border-border rounded-3xl p-8 relative overflow-hidden shadow-2xl"
              style={{ minHeight: "450px" }}
            >
              {/* Card Hologram line */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary via-amber-500 to-red-500" />
              
              {/* Watermark Logo */}
              <div className="absolute -bottom-10 -right-10 opacity-5 select-none pointer-events-none">
                <Award className="w-64 h-64 text-white" />
              </div>

              {/* Card Header */}
              <div className="flex justify-between items-start border-b border-border/50 pb-4 mb-6">
                <div>
                  <h3 className="font-heading font-black text-xl tracking-wider text-primary">BKP IDENTITY CARD</h3>
                  <p className="text-[10px] text-muted-foreground tracking-widest uppercase">Verified Fan Network</p>
                </div>
                <div className="px-2 py-0.5 bg-primary/10 text-primary text-[10px] rounded font-bold border border-primary/20">
                  LEVEL 1
                </div>
              </div>

              {/* Card Body */}
              <div className="flex flex-col items-center text-center space-y-6">
                {/* Photo */}
                <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-primary/40 bg-muted/50 p-1">
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="Profile" className="w-full h-full object-cover rounded-full" />
                  ) : user?.name ? (
                    <div className="w-full h-full bg-muted rounded-full flex items-center justify-center font-bold text-4xl text-primary">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    <div className="w-full h-full bg-muted rounded-full flex items-center justify-center">
                      <User className="h-10 w-10 text-muted-foreground" />
                    </div>
                  )}
                </div>

                {/* Name */}
                <div className="space-y-1">
                  <h2 className="text-2xl font-black font-heading tracking-wide">
                    {profile?.username || user?.name || guestName}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    @{profile?.username ? profile.username : (user?.name ? user.name.toLowerCase().replace(/\s+/g, "") : "bkp_guest")}
                  </p>
                </div>

                {/* Rank Badge */}
                <div className="space-y-1 w-full">
                  <span className={`inline-flex items-center px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-gradient-to-r ${rank.color} border border-white/10 shadow`}>
                    {rank.badge}
                  </span>
                  <div className="text-[10px] text-muted-foreground uppercase pt-1">
                    BKP Quotient Score: {score} pts ({Math.round((score / maxScore) * 100)}%)
                  </div>
                </div>

                {/* Card Footer Details */}
                <div className="w-full pt-4 border-t border-border/50 grid grid-cols-2 text-left text-[10px] text-muted-foreground uppercase gap-4">
                  <div>
                    <span className="block text-[8px] opacity-60">Card Issued</span>
                    <span className="font-bold text-foreground">{new Date().toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="block text-[8px] opacity-60">Verification Code</span>
                    <span className="font-bold text-foreground">{verificationCode}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap justify-center gap-4">
            <Button onClick={handleDownloadCard} className="font-bold">
              <Download className="mr-2 h-4 w-4" /> Save ID Card
            </Button>

            {user && !resultSaved && (
              <Button 
                variant="outline" 
                onClick={handleSaveResult} 
                disabled={savingResult}
                className="border-primary/20 text-primary hover:bg-primary/10"
              >
                {savingResult ? "Linking..." : <><Save className="mr-2 h-4 w-4" /> Link to Profile</>}
              </Button>
            )}

            {user && resultSaved && (
              <Button variant="outline" disabled className="text-emerald-500 border-emerald-500/20 bg-emerald-500/10">
                <Check className="mr-2 h-4 w-4" /> Linked to Profile
              </Button>
            )}

            <Button variant="outline" onClick={() => setStep("select")} className="font-bold">
              <RotateCcw className="mr-2 h-4 w-4" /> Retake Quiz
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
