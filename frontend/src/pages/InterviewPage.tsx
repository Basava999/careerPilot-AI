import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  MessageSquareCode,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import type {
  InterviewFeedbackResponse,
  InterviewHistoryItem,
  InterviewQuestion,
} from '../types';

const ROLES = [
  'All',
  'Python Developer',
  'Software Engineer',
  'Java Developer',
  'Data Analyst',
  'Machine Learning Engineer',
  'AI Engineer',
  'Backend Developer',
];

const CATEGORIES = ['All', 'Technical', 'DSA', 'Aptitude', 'HR'];

export const InterviewPage: React.FC = () => {
  const { student, pushToast } = useAppContext();
  const [role, setRole] = useState(student?.preferred_role || 'Python Developer');
  const [category, setCategory] = useState('All');
  const [mode, setMode] = useState<'mock' | 'study'>('mock');
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [history, setHistory] = useState<InterviewHistoryItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<InterviewFeedbackResponse | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void (async () => {
      const res = await api.getInterviewQuestions(role, category);
      setQuestions(res.questions);
      setHistory(res.history);
      setActiveIdx(0);
      setFeedback(null);
      setAnswer('');
    })();
  }, [role, category]);

  const currentQ = questions[activeIdx];

  const handleSubmitAnswer = async () => {
    if (!currentQ || answer.trim().length < 5) {
      pushToast({
        type: 'warning',
        title: 'Write a fuller answer',
        description: 'Enter at least a short explanation so the evaluator can score it.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.submitInterviewFeedback({
        question_id: currentQ.id,
        question_text: currentQ.question,
        category: currentQ.category,
        target_role: role === 'All' ? 'Python Developer' : role,
        key_concepts: currentQ.key_concepts,
        model_answer: currentQ.model_answer,
        user_answer: answer,
      });
      setFeedback(res.feedback);
      setHistory(res.history);
      pushToast({
        type: 'success',
        title: `Scored ${res.feedback.score}/100`,
        description: `Evaluated via ${res.feedback.mode}`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Evaluation Failed',
        description: err instanceof Error ? err.message : 'Unable to evaluate answer.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const chartData = history.map((h, i) => ({
    attempt: `#${i + 1}`,
    score: h.score,
    category: h.category,
  }));

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none dark:border-white/10 dark:bg-navy-900 dark:text-white"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40'
                    : 'border border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-white/[0.03]">
          <button
            onClick={() => setMode('mock')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'mock'
                ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Mock Interview Mode
          </button>
          <button
            onClick={() => setMode('study')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'study'
                ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Question Bank & Model Answers
          </button>
        </div>
      </div>

      {mode === 'mock' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="glass-card p-6 lg:col-span-7">
            {currentQ ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-400">
                      {currentQ.category}
                    </span>
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] text-violet-400">
                      {currentQ.difficulty}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
                    <button
                      onClick={() => {
                        setActiveIdx((i) => Math.max(0, i - 1));
                        setFeedback(null);
                        setAnswer('');
                      }}
                      disabled={activeIdx === 0}
                      className="rounded-lg border border-white/10 p-1 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span>
                      {activeIdx + 1} / {questions.length}
                    </span>
                    <button
                      onClick={() => {
                        setActiveIdx((i) => Math.min(questions.length - 1, i + 1));
                        setFeedback(null);
                        setAnswer('');
                      }}
                      disabled={activeIdx >= questions.length - 1}
                      className="rounded-lg border border-white/10 p-1 disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-4 text-base font-bold leading-relaxed text-slate-900 dark:text-white">
                  {currentQ.question}
                </h3>
                <p className="mt-2 text-xs text-cyan-500 dark:text-cyan-300">
                  Hint: {currentQ.hint}
                </p>

                <textarea
                  rows={6}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Type your interview response here (mention key concepts, trade-offs, or complexity)..."
                  className="mt-4 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {currentQ.key_concepts.map((c) => (
                      <span
                        key={c}
                        className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-white/[0.05] dark:text-slate-400"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => void handleSubmitAnswer()}
                    disabled={submitting}
                    className="btn-primary text-xs"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Evaluate Answer
                  </button>
                </div>

                {feedback && (
                  <div className="mt-5 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                        <Sparkles className="h-4 w-4" />
                        Evaluation Feedback ({feedback.mode})
                      </span>
                      <span className="rounded-full bg-emerald-500/15 px-3 py-0.5 font-mono text-sm font-extrabold text-emerald-400">
                        {feedback.score} / 100
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      {feedback.overall_feedback}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <p className="font-bold text-emerald-400">Strengths</p>
                        <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                          {feedback.strengths.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-bold text-amber-400">Improvements</p>
                        <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                          {feedback.improvements.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900 p-3 text-xs text-slate-200">
                      <p className="mb-1 font-mono text-[10px] uppercase text-cyan-400">
                        Model Reference Answer
                      </p>
                      {feedback.model_answer}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="py-12 text-center text-sm text-slate-400">
                No questions match the selected filters.
              </p>
            )}
          </div>

          {/* Score History Chart */}
          <div className="glass-card p-6 lg:col-span-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquareCode className="h-4 w-4 text-violet-400" />
                Mock Interview Score History
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Persisted in SQLite across practice attempts
              </p>

              {chartData.length === 0 ? (
                <div className="my-12 rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-400 dark:border-white/10">
                  Submit your first mock answer on the left to plot your progress trend.
                </div>
              ) : chartData.length === 1 ? (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="attempt" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: 'rgba(56,189,248,0.3)',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="score"
                        fill="#38BDF8"
                        radius={[8, 8, 0, 0]}
                        barSize={48}
                        isAnimationActive={false}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="attempt" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          borderColor: 'rgba(56,189,248,0.3)',
                          borderRadius: '12px',
                          color: '#f8fafc',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#38BDF8"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#8B5CF6' }}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => {
            const open = !!revealedIds[q.id];
            return (
              <div key={q.id} className="glass-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-400">
                        {q.category}
                      </span>
                      <span className="rounded bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] text-violet-400">
                        {q.role}
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                      {q.question}
                    </h4>
                  </div>
                  <button
                    onClick={() =>
                      setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="btn-secondary text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {open ? 'Hide Model Answer' : 'View Model Answer'}
                  </button>
                </div>
                {open && (
                  <div className="mt-3 rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-200">
                    {q.model_answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
