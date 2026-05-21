import { useState, useEffect } from "react";
import { databases } from "@/lib/appwrite";
import { Query } from "appwrite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Edit2, ChevronRight, HelpCircle, Save, Loader2, ToggleLeft, ToggleRight, X } from "lucide-react";

const DATABASE_ID = "nakli_bkp_db";
const QUIZ_COLL = "quizzes";
const QUEST_COLL = "quiz_questions";

export function Quizzes() {
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);

  // States for CRUD modes
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [isEditingQuestion, setIsEditingQuestion] = useState(null); // question object
  const [isCreatingQuestion, setIsCreatingQuestion] = useState(false);

  // Loaders
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form States - Quiz
  const [quizTitle, setQuizTitle] = useState("");
  const [quizSlug, setQuizSlug] = useState("");
  const [quizDesc, setQuizDesc] = useState("");
  const [quizActive, setQuizActive] = useState(true);

  // Form States - Question
  const [questText, setQuestText] = useState("");
  const [questOptions, setQuestOptions] = useState(["", ""]);
  const [questPoints, setQuestPoints] = useState([0, 0]);
  const [questOrder, setQuestOrder] = useState(1);

  const fetchQuizzes = async () => {
    try {
      setLoadingQuizzes(true);
      const res = await databases.listDocuments(DATABASE_ID, QUIZ_COLL, [
        Query.orderDesc("created_at")
      ]);
      setQuizzes(res.documents);
    } catch (err) {
      console.error("Failed to load quizzes:", err);
    } finally {
      setLoadingQuizzes(false);
    }
  };

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    fetchQuizzes();
  }, []);

  const fetchQuestions = async (quizId) => {
    try {
      setLoadingQuestions(true);
      const res = await databases.listDocuments(DATABASE_ID, QUEST_COLL, [
        Query.equal("quiz_id", quizId),
        Query.orderAsc("order")
      ]);
      setQuestions(res.documents);
    } catch (err) {
      console.error("Failed to load questions:", err);
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSelectQuiz = (quiz) => {
    setSelectedQuiz(quiz);
    fetchQuestions(quiz.$id);
    setIsCreatingQuestion(false);
    setIsEditingQuestion(null);
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    if (!quizTitle.trim() || !quizSlug.trim()) return;

    setSaving(true);
    try {
      const slug = quizSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
      const newQuiz = await databases.createDocument(DATABASE_ID, QUIZ_COLL, "unique()", {
        title: quizTitle.trim(),
        slug,
        description: quizDesc.trim(),
        is_active: quizActive,
        created_at: new Date().toISOString(),
      });
      setQuizzes([newQuiz, ...quizzes]);
      setIsCreatingQuiz(false);
      resetQuizForm();
    } catch (err) {
      console.error("Failed to create quiz:", err);
      alert(err.message || "Failed to create quiz.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (quiz) => {
    try {
      const updated = await databases.updateDocument(DATABASE_ID, QUIZ_COLL, quiz.$id, {
        is_active: !quiz.is_active
      });
      setQuizzes(quizzes.map(q => q.$id === quiz.$id ? updated : q));
      if (selectedQuiz?.$id === quiz.$id) {
        setSelectedQuiz(updated);
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const handleDeleteQuiz = async (quizId) => {
    if (!confirm("Are you sure you want to delete this quiz? All associated questions will need to be cleaned up.")) return;
    try {
      await databases.deleteDocument(DATABASE_ID, QUIZ_COLL, quizId);
      setQuizzes(quizzes.filter(q => q.$id !== quizId));
      if (selectedQuiz?.$id === quizId) {
        setSelectedQuiz(null);
        setQuestions([]);
      }
    } catch (err) {
      console.error("Failed to delete quiz:", err);
    }
  };

  const handleAddOption = () => {
    setQuestOptions([...questOptions, ""]);
    setQuestPoints([...questPoints, 0]);
  };

  const handleRemoveOption = (index) => {
    if (questOptions.length <= 2) return;
    setQuestOptions(questOptions.filter((_, i) => i !== index));
    setQuestPoints(questPoints.filter((_, i) => i !== index));
  };

  const handleOptionChange = (val, index) => {
    const updated = [...questOptions];
    updated[index] = val;
    setQuestOptions(updated);
  };

  const handlePointChange = (val, index) => {
    const updated = [...questPoints];
    updated[index] = parseInt(val) || 0;
    setQuestPoints(updated);
  };

  const handleCreateQuestion = async (e) => {
    e.preventDefault();
    if (!selectedQuiz || !questText.trim()) return;

    setSaving(true);
    try {
      const data = {
        quiz_id: selectedQuiz.$id,
        question_text: questText.trim(),
        options: JSON.stringify(questOptions.filter(o => o.trim() !== "")),
        points_mapping: JSON.stringify(questPoints),
        order: parseInt(questOrder) || 1,
      };

      if (isEditingQuestion) {
        const updated = await databases.updateDocument(DATABASE_ID, QUEST_COLL, isEditingQuestion.$id, data);
        setQuestions(questions.map(q => q.$id === isEditingQuestion.$id ? updated : q));
        setIsEditingQuestion(null);
      } else {
        const created = await databases.createDocument(DATABASE_ID, QUEST_COLL, "unique()", data);
        setQuestions([...questions, created].sort((a, b) => a.order - b.order));
        setIsCreatingQuestion(false);
      }
      resetQuestionForm();
    } catch (err) {
      console.error("Failed to save question:", err);
      alert(err.message || "Failed to save question.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditQuestionClick = (q) => {
    setIsEditingQuestion(q);
    setQuestText(q.question_text);
    try {
      setQuestOptions(JSON.parse(q.options));
      setQuestPoints(JSON.parse(q.points_mapping));
    } catch {
      setQuestOptions(["", ""]);
      setQuestPoints([0, 0]);
    }
    setQuestOrder(q.order);
    setIsCreatingQuestion(true); // Open form
  };

  const handleDeleteQuestion = async (qId) => {
    if (!confirm("Delete this question?")) return;
    try {
      await databases.deleteDocument(DATABASE_ID, QUEST_COLL, qId);
      setQuestions(questions.filter(q => q.$id !== qId));
    } catch (err) {
      console.error("Failed to delete question:", err);
    }
  };

  const resetQuizForm = () => {
    setQuizTitle("");
    setQuizSlug("");
    setQuizDesc("");
    setQuizActive(true);
  };

  const resetQuestionForm = () => {
    setQuestText("");
    setQuestOptions(["", ""]);
    setQuestPoints([0, 0]);
    setQuestOrder(1);
    setIsEditingQuestion(null);
  };

  return (
    <div className="grid gap-6 md:grid-cols-3 items-start">
      {/* ─── Column 1: Quizzes List ─── */}
      <div className="md:col-span-1 space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-heading font-black">Quizzes</h2>
          <Button size="sm" onClick={() => setIsCreatingQuiz(!isCreatingQuiz)}>
            <Plus className="h-4 w-4 mr-1" /> New
          </Button>
        </div>

        {isCreatingQuiz && (
          <form onSubmit={handleCreateQuiz} className="bg-card border border-border p-4 rounded-xl space-y-4">
            <div className="space-y-2">
              <Label>Quiz Title</Label>
              <Input
                value={quizTitle}
                onChange={(e) => {
                  setQuizTitle(e.target.value);
                  setQuizSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "-"));
                }}
                placeholder="Are you NAKLI BKP?"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input value={quizSlug} onChange={(e) => setQuizSlug(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={quizDesc} onChange={(e) => setQuizDesc(e.target.value)} placeholder="Quiz description..." />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is_active"
                checked={quizActive}
                onChange={(e) => setQuizActive(e.target.checked)}
                className="rounded border-border bg-background text-primary"
              />
              <Label htmlFor="is_active">Active / Visible</Label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={saving} className="flex-1">
                {saving ? "Saving..." : "Create"}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setIsCreatingQuiz(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {loadingQuizzes ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 text-primary animate-spin" />
            </div>
          ) : quizzes.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No quizzes configured.</p>
          ) : (
            quizzes.map((quiz) => {
              const isSelected = selectedQuiz?.$id === quiz.$id;
              return (
                <div
                  key={quiz.$id}
                  onClick={() => handleSelectQuiz(quiz)}
                  className={`p-4 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                    isSelected
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-card border-border hover:bg-muted/50"
                  }`}
                >
                  <div className="flex-1 min-w-0 pr-2">
                    <h3 className="font-heading font-bold truncate">{quiz.title}</h3>
                    <p className="text-xs text-muted-foreground truncate">{quiz.description || "No description"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleActive(quiz);
                      }}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {quiz.is_active ? <ToggleRight className="h-5 w-5 text-primary" /> : <ToggleLeft className="h-5 w-5" />}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteQuiz(quiz.$id);
                      }}
                      className="text-muted-foreground hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ─── Column 2: Selected Quiz Questions ─── */}
      <div className="md:col-span-2 space-y-4">
        {selectedQuiz ? (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-border pb-4">
              <div>
                <h1 className="text-2xl font-heading font-black">{selectedQuiz.title}</h1>
                <p className="text-sm text-muted-foreground">Manage questions, choices, and points mapping.</p>
              </div>
              <Button size="sm" onClick={() => { setIsCreatingQuestion(true); resetQuestionForm(); }}>
                <Plus className="h-4 w-4 mr-1" /> Add Question
              </Button>
            </div>

            {/* Question editor form overlay/inline */}
            {isCreatingQuestion && (
              <form onSubmit={handleCreateQuestion} className="bg-card border border-border p-6 rounded-2xl space-y-4">
                <div className="flex justify-between items-center border-b border-border pb-2 mb-2">
                  <h3 className="font-heading font-black text-lg">
                    {isEditingQuestion ? "Edit Question" : "Add Question"}
                  </h3>
                  <button type="button" onClick={() => setIsCreatingQuestion(false)} className="text-muted-foreground hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <Label>Question Text</Label>
                  <Input value={questText} onChange={(e) => setQuestText(e.target.value)} placeholder="e.g. What is Emiway's real name?" required />
                </div>

                <div className="space-y-3">
                  <Label>Options & Points Configuration</Label>
                  {questOptions.map((opt, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <span className="text-xs text-muted-foreground w-6">{idx + 1}.</span>
                      <Input
                        value={opt}
                        onChange={(e) => handleOptionChange(e.target.value, idx)}
                        placeholder={`Option ${idx + 1}`}
                        required
                        className="flex-1"
                      />
                      <Input
                        type="number"
                        value={questPoints[idx]}
                        onChange={(e) => handlePointChange(e.target.value, idx)}
                        placeholder="Points"
                        className="w-20"
                        min={0}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(idx)}
                        disabled={questOptions.length <= 2}
                        className="text-muted-foreground hover:text-red-500 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={handleAddOption}>
                    Add Option
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Sort Order</Label>
                    <Input type="number" value={questOrder} onChange={(e) => setQuestOrder(e.target.value)} min={1} />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button type="submit" size="sm" disabled={saving}>
                    {saving ? "Saving..." : <><Save className="h-4 w-4 mr-1" /> Save Question</>}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => { setIsCreatingQuestion(false); resetQuestionForm(); }}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {loadingQuestions ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" />
                </div>
              ) : questions.length === 0 ? (
                <div className="p-8 border border-dashed border-border rounded-2xl text-center text-muted-foreground">
                  <HelpCircle className="h-10 w-10 mx-auto mb-2 text-muted-foreground/50" />
                  <p>No questions added to this quiz yet.</p>
                  <Button variant="outline" size="sm" className="mt-4" onClick={() => setIsCreatingQuestion(true)}>
                    Add Your First Question
                  </Button>
                </div>
              ) : (
                questions.map((q) => {
                  let opts = [];
                  let pts = [];
                  try {
                    opts = JSON.parse(q.options);
                    pts = JSON.parse(q.points_mapping);
                  } catch { /* ignore error */ }

                  return (
                    <div key={q.$id} className="p-5 bg-card border border-border rounded-xl space-y-3 relative group">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-xs font-bold text-primary uppercase tracking-wider">Question #{q.order}</span>
                          <h4 className="font-semibold text-lg mt-0.5">{q.question_text}</h4>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditQuestionClick(q)}
                            className="p-1.5 rounded bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteQuestion(q.$id)}
                            className="p-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        {opts.map((opt, i) => (
                          <div key={i} className="px-3 py-2 bg-muted/30 border border-border/50 rounded-lg text-sm flex justify-between">
                            <span>{opt}</span>
                            <span className="text-xs font-bold text-amber-500">{pts[i] || 0} pts</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="min-h-[300px] border border-dashed border-border rounded-2xl flex flex-col items-center justify-center text-center p-6 text-muted-foreground">
            <HelpCircle className="h-12 w-12 text-muted-foreground/30 mb-2" />
            <h3 className="font-heading font-black text-lg">No Quiz Selected</h3>
            <p className="text-sm max-w-xs">Select a quiz from the left panel to configure its questions, points, and visibility settings.</p>
          </div>
        )}
      </div>
    </div>
  );
}
