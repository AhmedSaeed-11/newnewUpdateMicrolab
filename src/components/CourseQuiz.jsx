import { useEffect, useState } from "react";
import { useAuth } from "../state/AuthContext";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  getRandomQuestions,
  gradeQuiz,
  claimQuizAttempt,
  getAttemptInfo,
  submitQuizAttempt,
  updateFinalGrade,
  upsertUserProgress,
  lockQuizAttempts,
} from "../lib/db";

export default function CourseQuiz({ courseId }) {
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [attemptInfo, setAttemptInfo] = useState(null);
  const [attemptNumber, setAttemptNumber] = useState(null);
  const [result, setResult] = useState(null);
  const [msg, setMsg] = useState("");

  const goToContentTab = () => {
    try {
      const btn = document.querySelector('[data-bs-target="#contentTab"]');
      if (btn) btn.click();
      else window.location.hash = "#contentTab";
    } catch {}
  };

  const refreshAttempts = async () => {
    if (!user) return;
    const info = await getAttemptInfo(user.uid, courseId);
    setAttemptInfo(info);
    return info;
  };

  useEffect(() => {
    refreshAttempts().catch(() => {});
  }, [user?.uid, courseId]);

  const start = async () => {
    setMsg("");
    setResult(null);

    if (!user?.email) {
      setMsg("You must sign in first.");
      return;
    }

    setLoading(true);
    try {
      const currentAttemptInfo = await refreshAttempts();
      if (currentAttemptInfo?.locked) {
        setMsg("You have used all quiz attempts. Please reopen the course content, read it again from the beginning to the end, then come back to unlock 3 new attempts.");
      }

      // Claim attempt (max 3)
      const n = await claimQuizAttempt(user.uid, courseId);
      setAttemptNumber(n);

      const q = await getRandomQuestions(courseId, 10);
      if (!q.length) {
        setMsg("No questions were found for this course. Ask the admin to add a question bank.");
        return;
      }

      setAnswers({});
      setQuestions(q);
      await refreshAttempts();
    } catch (e) {
      const rawMessage = e?.message || "Unable to start the quiz.";
      if (String(rawMessage).toLowerCase().includes("maximum number of attempts")) {
        setMsg("You have used all quiz attempts. Please reopen the course content, read it again from the beginning to the end, then come back to unlock 3 new attempts.");
      } else {
        setMsg(rawMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    setMsg("");
    if (!user?.email) return;

    const { score, total } = gradeQuiz(questions, answers);

    setLoading(true);
    try {
      await submitQuizAttempt({
        userId: user.uid,
        email: user.email,
        courseId,
        questionIds: questions.map((x) => x.id),
        answers,
        score,
        totalQuestions: total,
        attemptNumber: attemptNumber ?? 0,
      });

      const bestScore = await updateFinalGrade(user.uid, courseId, score, total);

      // ✅ Update progress:
      // A score of 5/10 or higher counts as passing and sets progress to 100%.
      // Otherwise keep progress capped at 75% after the AR step.
      const passed = Number(score) >= 5;
      await upsertUserProgress(user.uid, courseId, {
        quizScore: score,
        quizTotal: total,
        quizPassed: passed,
        progressPct: passed ? 100 : 75,
      });

      // If the learner uses all 3 attempts and still fails, require re-reading the content before unlocking again.
      if (!passed && Number(attemptNumber) === 3) {
        await lockQuizAttempts(user.uid, courseId);
      }

      setResult({ score, total, bestScore, attemptNumber });
      setQuestions([]);
      await refreshAttempts();
    } catch (e) {
      setMsg(e?.message || "Failed to save the quiz result.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card p-3 shadow-sm">
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <button className="btn btn-primary" onClick={start} disabled={loading}>
          {loading ? "Loading..." : "Start Quiz (10 Questions)"}
        </button>

        {questions.length > 0 && (
          <button className="btn btn-success" onClick={submit} disabled={loading}>
            Submit
          </button>
        )}

        {attemptInfo && (
          <span className="badge bg-dark ms-auto">
            Attempts: {attemptInfo.attempts}/3 — Remaining: {attemptInfo.remaining}
          </span>
        )}

        {attemptNumber && <span className="badge bg-secondary">Attempt #{attemptNumber}</span>}
      </div>

      {msg && (
        <div className="alert alert-warning">
          <div>{msg}</div>
          {(String(msg).toLowerCase().includes("study") || String(msg).toLowerCase().includes("read it again") || String(msg).toLowerCase().includes("unlock 3 new attempts")) && (
            <button className="btn btn-sm btn-outline-primary mt-2" onClick={goToContentTab}>
              Open the Content tab and study
            </button>
          )}
        </div>
      )}

      {result && (
        <div className="alert alert-info">
          Your score: <b>{result.score}</b> / {result.total} (Attempt #{result.attemptNumber})
          <br />
          Final Grade (Best of 3): <b>{result.bestScore}</b>
        </div>
      )}

      {questions.map((q, idx) => (
        <div key={q.id} className="mb-4">
          <div className="fw-bold mb-2 quiz-question-text" dir="auto">
            <span className="me-1">{idx + 1})</span>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{String(q.text || "")}</ReactMarkdown>
          </div>

          {q.options?.map((opt, i) => (
            <label key={i} className="d-flex gap-2 align-items-start quiz-option-text" dir="auto">
              <input
                className="mt-1"
                type="radio"
                name={q.id}
                checked={answers[q.id] === i}
                onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: i }))}
              />
              <span>{String(opt || "")}</span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}