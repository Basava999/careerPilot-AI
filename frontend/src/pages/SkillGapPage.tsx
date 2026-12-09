import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Layers } from 'lucide-react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { EmptyStateCard } from '../components/Skeletons';
import { TiltCard3D } from '../components/TiltCard3D';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import type { SkillGapItem, SkillRadarPoint } from '../types';

export const SkillGapPage: React.FC = () => {
  const { student, loadDemoStudent, setActivePage } = useAppContext();
  const [gaps, setGaps] = useState<SkillGapItem[]>([]);
  const [radar, setRadar] = useState<SkillRadarPoint[]>([]);

  useEffect(() => {
    if (!student) return;
    void (async () => {
      const res = await api.checkEligibility('All');
      setGaps(res.skill_gaps);
      setRadar(res.skill_radar);
    })();
  }, [student]);

  if (!student) {
    return (
      <EmptyStateCard
        title="Analyze Skill Gaps"
        description="Load Arun's demo student profile or upload a resume to generate your Skill Radar and demand-ranked gap heatmap."
        primaryLabel="Load Demo Student"
        onPrimary={() => void loadDemoStudent()}
        secondaryLabel="Upload Resume"
        onSecondary={() => setActivePage('resume')}
      />
    );
  }

  const owned = gaps.filter((g) => g.student_has);
  const missing = gaps.filter((g) => !g.student_has);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Radar Chart */}
        <TiltCard3D intensity={4} className="glass-card p-5 lg:col-span-6">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Candidate vs Target Market Skill Radar
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Coverage across 6 engineering capability domains
              </p>
            </div>
            <Layers className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="h-80 w-full">
            {radar.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Loading skill radar...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radar}>
                  <PolarGrid stroke="rgba(148,163,184,0.22)" />
                  <PolarAngleAxis
                    dataKey="domain"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: '#64748b', fontSize: 10 }}
                  />
                  <Radar
                    name="Target Benchmark"
                    dataKey="target_score"
                    stroke="#8B5CF6"
                    fill="#8B5CF6"
                    fillOpacity={0.18}
                    isAnimationActive={false}
                  />
                  <Radar
                    name={student.name || 'Student'}
                    dataKey="student_score"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.42}
                    isAnimationActive={false}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: 'rgba(56,189,248,0.3)',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>
        </TiltCard3D>

        {/* Priority Gap Heatmap */}
        <div className="glass-card p-5 lg:col-span-6 flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Flame className="h-4 w-4 text-amber-400" />
                  Missing Skills Demand Heatmap
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sorted by number of fictional companies requiring each skill
                </p>
              </div>
              <button
                onClick={() => setActivePage('roadmap')}
                className="btn-primary text-xs"
              >
                Build Roadmap <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {missing.map((gap) => {
                const intensity = Math.min(100, Math.round((gap.demand_count / 8) * 100));
                return (
                  <div
                    key={gap.skill}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.06] dark:bg-white/[0.02]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {gap.skill}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-slate-400">
                          {gap.demand_count} job(s)
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            gap.priority === 'High'
                              ? 'bg-rose-500/15 text-rose-400'
                              : gap.priority === 'Medium'
                                ? 'bg-amber-500/15 text-amber-400'
                                : 'bg-cyan-500/15 text-cyan-400'
                          }`}
                        >
                          {gap.priority}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full ${
                          gap.priority === 'High'
                            ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                            : 'bg-cyan-400'
                        }`}
                        style={{ width: `${intensity}%` }}
                      />
                    </div>
                    <p className="mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      Needed by: {gap.companies_requiring.join(', ')}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Existing vs Required Summary */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Verified Existing Skills ({student.skills.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {student.skills.map((sk) => (
              <span
                key={sk}
                className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400"
              >
                {sk}
              </span>
            ))}
          </div>
          {owned.length > 0 && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Your top matched market skills:{' '}
              {owned.map((o) => `${o.skill} (${o.demand_count})`).join(', ')}
            </p>
          )}
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Recommended Upskilling Order
          </h3>
          <ol className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300">
            {missing.slice(0, 5).map((gap, i) => (
              <li key={gap.skill} className="flex items-center justify-between">
                <span>
                  <span className="font-mono font-bold text-cyan-400 mr-2">0{i + 1}.</span>
                  Learn <strong>{gap.skill}</strong>
                </span>
                <span className="font-mono text-slate-400">
                  Unlocks demand in {gap.demand_count} roles
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
};
