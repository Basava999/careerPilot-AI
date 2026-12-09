import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Sliders, Sparkles, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import type { StudentProfile, WhatIfResponse } from '../types';

const SUGGESTED_SKILLS = [
  'DSA',
  'Python',
  'SQL',
  'Flask',
  'Java',
  'C++',
  'Docker',
  'Django',
  'FastAPI',
  'Spring Boot',
  'Machine Learning',
  'System Design',
  'LLMs',
  'Pandas',
  'Node.js',
  'Redis',
];

const BRANCH_OPTIONS = [
  'Artificial Intelligence and Data Science',
  'Computer Science and Engineering',
  'Information Technology',
  'Artificial Intelligence and Machine Learning',
  'Data Science',
  'Electronics and Communication',
];

export const WhatIfSimulator: React.FC<{ student: StudentProfile }> = ({ student }) => {
  const [cgpa, setCgpa] = useState<number>(student.cgpa ?? 7.0);
  const [backlogs, setBacklogs] = useState<number>(student.backlogs ?? 0);
  const [branch, setBranch] = useState<string>(
    student.branch || 'Artificial Intelligence and Data Science',
  );
  const [skills, setSkills] = useState<string[]>(student.skills);
  const [sim, setSim] = useState<WhatIfResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setCgpa(student.cgpa ?? 7.0);
    setBacklogs(student.backlogs ?? 0);
    setBranch(student.branch || 'Artificial Intelligence and Data Science');
    setSkills(student.skills);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id, student.updated_at]);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.simulateWhatIf({
          cgpa,
          backlogs,
          branch,
          skills,
        });
        setSim(res);
      } catch {
        // ignore transient cancel
      } finally {
        setLoading(false);
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [cgpa, backlogs, branch, skills]);

  const toggleSkill = (sk: string) => {
    setSkills((prev) =>
      prev.some((s) => s.toLowerCase() === sk.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== sk.toLowerCase())
        : [...prev, sk],
    );
  };

  const resetToBaseline = () => {
    setCgpa(student.cgpa ?? 7.0);
    setBacklogs(student.backlogs ?? 0);
    setBranch(student.branch || 'Artificial Intelligence and Data Science');
    setSkills(student.skills);
  };

  const allSkillChips = Array.from(new Set([...skills, ...SUGGESTED_SKILLS]));

  return (
    <div className="space-y-5">
      <div className="glass-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Deterministic What-If Career Simulator
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust CGPA, backlogs, branch, or add skills to see which companies flip from ineligible to eligible.
              </p>
            </div>
          </div>
          <button onClick={resetToBaseline} className="btn-secondary text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Profile
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Simulated CGPA
                  </label>
                  <span className="font-mono text-sm font-bold text-cyan-400">
                    {cgpa.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={5.0}
                  max={10.0}
                  step={0.05}
                  value={cgpa}
                  onChange={(e) => setCgpa(parseFloat(e.target.value))}
                  className="mt-3 w-full accent-cyan-400"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400">
                  <span>5.0</span>
                  <span>7.5</span>
                  <span>10.0</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Active Backlogs
                  </label>
                  <span className="font-mono text-sm font-bold text-violet-400">{backlogs}</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {[0, 1, 2, 3].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setBacklogs(val)}
                      className={`flex-1 rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
                        backlogs === val
                          ? 'border-violet-400 bg-violet-500/20 text-violet-300'
                          : 'border-slate-300 dark:border-white/10 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Simulated Branch
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Toggle Technical Skills (click to add/remove)
              </p>
              <div className="flex flex-wrap gap-2">
                {allSkillChips.map((sk) => {
                  const active = skills.some((s) => s.toLowerCase() === sk.toLowerCase());
                  return (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => toggleSkill(sk)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                          : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {sk}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Impact Output */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-cyan-500/25 bg-gradient-to-br from-blue-600/10 via-indigo-600/10 to-violet-600/10 p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Eligible Roles Impact
                </span>
                {loading && (
                  <span className="font-mono text-[10px] text-cyan-400">Recalculating...</span>
                )}
              </div>
              {sim && (
                <div className="mt-3 flex items-baseline gap-3">
                  <span className="font-mono text-2xl font-bold text-slate-400">
                    {sim.baseline_eligible_count}
                  </span>
                  <ArrowRight className="h-4 w-4 text-cyan-400" />
                  <span className="font-mono text-4xl font-extrabold text-slate-900 dark:text-white">
                    {sim.simulated_eligible_count}
                  </span>
                  {sim.delta_eligible !== 0 && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                        sim.delta_eligible > 0
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {sim.delta_eligible > 0 ? `+${sim.delta_eligible}` : sim.delta_eligible} jobs
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Skill Unlock Insights */}
            {sim && sim.skill_unlock_insights.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
                  Highest-Leverage Next Skills
                </p>
                <div className="space-y-2">
                  {sim.skill_unlock_insights.slice(0, 4).map((ins) => (
                    <button
                      key={ins.skill}
                      type="button"
                      onClick={() => toggleSkill(ins.skill)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-cyan-400/50 dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {ins.message}
                      </span>
                      <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-400">
                        + Test
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Newly Unlocked Jobs */}
            {sim && sim.newly_unlocked_jobs.length > 0 && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Newly Unlocked Opportunities ({sim.newly_unlocked_jobs.length})
                </p>
                <div className="space-y-1.5">
                  {sim.newly_unlocked_jobs.map((job) => (
                    <div
                      key={job.job_id}
                      className="flex items-center justify-between text-xs text-slate-800 dark:text-emerald-100"
                    >
                      <span className="flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        {job.company_name} — {job.role}
                      </span>
                      <span className="font-mono text-emerald-400">
                        {job.skill_match_percentage.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
