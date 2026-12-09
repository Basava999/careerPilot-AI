import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Sliders,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { EmptyStateCard } from '../components/Skeletons';
import { TiltCard3D } from '../components/TiltCard3D';
import { WhatIfSimulator } from '../components/WhatIfSimulator';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import type { EligibilityResult } from '../types';

export const EligibilityPage: React.FC = () => {
  const { student, loadDemoStudent, setActivePage } = useAppContext();
  const [tab, setTab] = useState<'comparison' | 'simulator'>('comparison');
  const [results, setResults] = useState<EligibilityResult[]>([]);
  const [expandedWhy, setExpandedWhy] = useState<Record<string, boolean>>({ 'job-001': true });
  const [roleFilter, setRoleFilter] = useState('All');

  useEffect(() => {
    if (!student) return;
    void (async () => {
      const res = await api.checkEligibility(roleFilter);
      setResults(res.results);
    })();
  }, [student, roleFilter]);

  if (!student) {
    return (
      <EmptyStateCard
        title="No Student Profile Loaded"
        description="Load Arun's demo profile or upload your PDF resume to run deterministic eligibility checks across all 20 companies."
        primaryLabel="Load Demo Student (Arun)"
        onPrimary={() => void loadDemoStudent()}
        secondaryLabel="Upload Resume"
        onSecondary={() => setActivePage('resume')}
      />
    );
  }

  const roles = Array.from(new Set(results.map((r) => r.role)));
  const eligibleCount = results.filter((r) => r.eligible).length;

  return (
    <div className="space-y-5">
      <DemoBanner compact />

      {/* Sub-navigation + summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-white/[0.03]">
          <button
            onClick={() => setTab('comparison')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'comparison'
                ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Company Comparison ({eligibleCount}/{results.length} Eligible)
          </button>
          <button
            onClick={() => setTab('simulator')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'simulator'
                ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            What-If Simulator
          </button>
        </div>

        {tab === 'comparison' && (
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 outline-none dark:border-white/10 dark:bg-navy-900 dark:text-white"
          >
            <option value="All">All Roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === 'simulator' ? (
        <WhatIfSimulator student={student} />
      ) : (
        <div className="space-y-4">
          {results.map((res) => {
            const isOpen = !!expandedWhy[res.job_id];
            return (
              <TiltCard3D key={res.job_id} intensity={4} className="glass-card glass-card-hover p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {res.company_name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          res.eligible
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {res.eligible ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {res.eligible ? 'Eligible' : 'Not Eligible'}
                      </span>
                      <span className="font-mono text-xs font-bold text-cyan-400">
                        {res.skill_match_percentage.toFixed(0)}% Match
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {res.role} • {res.package_lpa} LPA • {res.explanation}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedWhy((prev) => ({ ...prev, [res.job_id]: !prev[res.job_id] }))
                    }
                    className="btn-secondary text-xs"
                  >
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5" />
                    )}
                    Explain Why
                  </button>
                </div>

                {/* Criteria Chips */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {res.criteria_breakdown.map((c) => (
                    <div
                      key={c.criterion}
                      className={`rounded-xl border p-3 ${
                        c.passed
                          ? 'border-emerald-500/30 bg-emerald-500/10'
                          : 'border-rose-500/30 bg-rose-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={c.passed ? 'text-emerald-400' : 'text-rose-400'}>
                          {c.criterion}
                        </span>
                        <span>{c.passed ? 'PASS' : 'FAIL'}</span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                        You: {c.student_value}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Req: {c.required_value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Matched vs Missing Skill Chips */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase text-slate-400">
                    Skills:
                  </span>
                  {res.matched_skills.map((sk) => (
                    <span
                      key={`m-${sk}`}
                      className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-400"
                    >
                      ✓ {sk}
                    </span>
                  ))}
                  {res.missing_skills.map((sk) => (
                    <span
                      key={`x-${sk}`}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-400"
                    >
                      Missing: {sk}
                    </span>
                  ))}
                  {Object.keys(res.alias_matches).length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-400">
                      <Sparkles className="h-3 w-3" />
                      Alias matched:{' '}
                      {Object.entries(res.alias_matches)
                        .map(([k, v]) => `${k}→${v}`)
                        .join(', ')}
                    </span>
                  )}
                </div>

                {/* Expandable Rule Audit */}
                {isOpen && (
                  <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-white/[0.08] dark:bg-black/25">
                    <p className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                      Deterministic Rule Audit Log
                    </p>
                    <div className="space-y-2">
                      {res.criteria_breakdown.map((c) => (
                        <div
                          key={c.criterion}
                          className="flex flex-col gap-0.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span className="text-slate-700 dark:text-slate-200">{c.reason}</span>
                          <code className="font-mono text-[11px] text-slate-400">{c.rule}</code>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </TiltCard3D>
            );
          })}
        </div>
      )}
    </div>
  );
};
