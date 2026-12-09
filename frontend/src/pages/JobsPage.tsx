import React, { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2, MapPin, Search, XCircle } from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { CardSkeleton } from '../components/Skeletons';
import { TiltCard3D } from '../components/TiltCard3D';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import type { JobRecord } from '../types';

export const JobsPage: React.FC = () => {
  const { student } = useAppContext();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All');
  const [onlyEligible, setOnlyEligible] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const res = await api.getJobs();
        setJobs(res.jobs);
        setRoles(res.roles);
      } finally {
        setLoading(false);
      }
    })();
  }, [student]);

  const filtered = jobs.filter((job) => {
    if (selectedRole !== 'All' && job.role !== selectedRole) return false;
    if (onlyEligible && !job.eligibility?.eligible) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        job.company_name.toLowerCase().includes(q) ||
        job.role.toLowerCase().includes(q) ||
        job.required_skills.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <DemoBanner />

      <div className="glass-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company, role, or skill (e.g. Company A, Flask, PyTorch)..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
            />
          </div>

          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-cyan-400 dark:border-white/10 dark:bg-navy-900 dark:text-white"
          >
            <option value="All">All Roles ({jobs.length})</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          {student && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:text-slate-200">
              <input
                type="checkbox"
                checked={onlyEligible}
                onChange={(e) => setOnlyEligible(e.target.checked)}
                className="accent-cyan-400"
              />
              Eligible Only
            </label>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((job) => {
            const elig = job.eligibility;
            const matchedSet = new Set(
              (elig?.matched_skills || []).map((s) => s.toLowerCase()),
            );
            return (
              <TiltCard3D
                key={job.id}
                intensity={5}
                className="glass-card glass-card-hover p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {job.company_name}
                        </h3>
                        <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                          DEMO
                        </span>
                      </div>
                      <p className="mt-0.5 flex items-center gap-2 text-sm font-medium text-cyan-500 dark:text-cyan-300">
                        <Briefcase className="h-3.5 w-3.5" />
                        {job.role} • <span className="font-mono">{job.package_lpa} LPA</span>
                      </p>
                    </div>

                    {elig && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          elig.eligible
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {elig.eligible ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {elig.eligible ? 'Eligible' : 'Ineligible'}
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                    {job.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-mono">
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-700 dark:bg-white/[0.05] dark:text-slate-300">
                      Min CGPA: {job.min_cgpa.toFixed(1)}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-700 dark:bg-white/[0.05] dark:text-slate-300">
                      Max Backlogs: {job.max_backlogs}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-700 dark:bg-white/[0.05] dark:text-slate-300">
                      <MapPin className="h-3 w-3" /> {job.location}
                    </span>
                  </div>

                  <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Accepted Branches:{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {job.accepted_branches.join(', ')}
                    </span>
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.required_skills.map((skill) => {
                      const has = elig ? matchedSet.has(skill.toLowerCase()) : false;
                      return (
                        <span
                          key={skill}
                          className={`rounded-lg border px-2 py-0.5 text-xs font-medium ${
                            elig
                              ? has
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                                : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                              : 'border-slate-300 bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
                          }`}
                        >
                          {skill}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {elig && (
                  <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/[0.06]">
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Skill Match</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {elig.skill_match_percentage.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          elig.skill_match_percentage >= job.min_skill_match_pct
                            ? 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                            : 'bg-amber-400'
                        }`}
                        style={{ width: `${elig.skill_match_percentage}%` }}
                      />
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
