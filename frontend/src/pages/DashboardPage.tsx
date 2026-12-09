import React from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Cpu,
  FileUp,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CareerCore3D } from '../components/CareerCore3D';
import { DemoBanner } from '../components/DemoBanner';
import { ReadinessGauge } from '../components/ReadinessGauge';
import { CardSkeleton } from '../components/Skeletons';
import { TiltCard3D } from '../components/TiltCard3D';
import { useAppContext } from '../hooks/useAppContext';
import { useCountUp } from '../hooks/useCountUp';

export const DashboardPage: React.FC = () => {
  const {
    stats,
    student,
    isLoading,
    loadDemoStudent,
    runFullDemo,
    setActivePage,
    isStreaming,
  } = useAppContext();

  const completionAnim = useCountUp(stats?.profile_completion_pct ?? 0);
  const analyzedAnim = useCountUp(stats?.total_jobs_analyzed ?? 0);
  const eligibleAnim = useCountUp(stats?.eligible_opportunities ?? 0);
  const matchAnim = useCountUp(stats?.average_skill_match ?? 0);

  if (isLoading && !stats) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DemoBanner compact />

      {!stats?.has_profile ? (
        <div className="space-y-6">
          {/* Split 3D Hero Showcase */}
          <div className="glass-card relative overflow-hidden p-6 sm:p-8">
            <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-violet-600/15 blur-3xl" />

            <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-500 dark:text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                  NEXT-GEN AGENTIC PLACEMENT INTELLIGENCE
                </div>

                <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:text-5xl">
                  <span className="gradient-text">Welcome to CareerPilot AI</span>
                </h2>

                <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                  Upload your engineering resume PDF or load our built-in candidate{' '}
                  <strong className="text-slate-900 dark:text-white">(Arun, BE AI &amp; DS, CGPA 7.65)</strong>{' '}
                  to watch 5 autonomous agents evaluate 20 placements, map skill gaps, and stream live orchestration telemetry in 3D.
                </p>

                <div className="flex flex-wrap gap-2">
                  {[
                    { icon: Cpu, text: '5 Specialized Agents' },
                    { icon: Bot, text: 'Google Antigravity SDK' },
                    { icon: ShieldCheck, text: 'Deterministic Math' },
                    { icon: Layers, text: 'Live SSE 3D Topology' },
                  ].map((pill) => {
                    const PIcon = pill.icon;
                    return (
                      <span
                        key={pill.text}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200"
                      >
                        <PIcon className="h-3.5 w-3.5 text-cyan-400" />
                        {pill.text}
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    onClick={() => void runFullDemo()}
                    disabled={isStreaming}
                    className="btn-primary px-5 py-2.5 text-sm"
                  >
                    <Sparkles className="h-4 w-4" />
                    Run Full Demo (Live Agents)
                  </button>
                  <button
                    onClick={() => setActivePage('resume')}
                    className="btn-secondary px-5 py-2.5 text-sm"
                  >
                    <FileUp className="h-4 w-4 text-cyan-400" />
                    Upload Resume PDF
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <CareerCore3D score={75} isStreaming={isStreaming} height={320} />
              </div>
            </div>
          </div>

          {/* 3D Tilt Capability Pillars */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                tag: '01 / EXTRACT',
                tone: 'text-cyan-400',
                glow: 'rgba(34, 211, 238, 0.18)',
                title: 'Resume Analysis Agent',
                desc: 'PyMuPDF parses your PDF with per-field confidence badges and never fabricates missing academic metrics.',
              },
              {
                tag: '02 / MATCH',
                tone: 'text-violet-400',
                glow: 'rgba(139, 92, 246, 0.18)',
                title: 'Deterministic Eligibility Engine',
                desc: 'Pure Python rules check branch, CGPA, backlogs, alias-normalized skill match %, and interactive What-If unlocks.',
              },
              {
                tag: '03 / PREPARE',
                tone: 'text-emerald-400',
                glow: 'rgba(16, 185, 129, 0.18)',
                title: 'Roadmap & Mock Interviewer',
                desc: 'Generates 7-day & 30-day study sprints and evaluates interview answers in Gemini or offline rubric mode.',
              },
            ].map((card, i) => (
              <motion.div
                key={card.tag}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
              >
                <TiltCard3D glowColor={card.glow} className="glass-card glass-card-hover h-full p-5">
                  <p className={`font-mono text-xs font-bold tracking-wider ${card.tone}`}>
                    {card.tag}
                  </p>
                  <h4 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">
                    {card.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {card.desc}
                  </p>
                </TiltCard3D>
              </motion.div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Hero Asymmetric Bento + 3D Core */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <TiltCard3D intensity={4} className="glass-card relative overflow-hidden p-6 xl:col-span-7">
              <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-cyan-500/15 blur-3xl" />
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-cyan-500 dark:text-cyan-300">
                    <Sparkles className="h-3 w-3" />
                    ACTIVE PLACEMENT COMMAND CENTER
                  </span>
                  <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    Welcome back, <span className="gradient-text">{student?.name || 'Candidate'}</span>
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    {student?.degree || 'Degree N/A'} • {student?.branch || 'Branch N/A'} • CGPA{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {student?.cgpa ?? 'N/A'}
                    </span>{' '}
                    • Backlogs:{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {student?.backlogs ?? 'N/A'}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => void runFullDemo()}
                    disabled={isStreaming}
                    className="btn-primary text-xs"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Stream Multi-Agent Run
                  </button>
                  <button
                    onClick={() => setActivePage('resume')}
                    className="btn-secondary text-xs"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    Edit / Upload Resume
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: 'Profile Completion',
                    val: `${Math.round(completionAnim)}%`,
                    cls: 'text-slate-900 dark:text-white',
                  },
                  {
                    label: 'Jobs Analyzed',
                    val: `${Math.round(analyzedAnim)}`,
                    cls: 'text-cyan-500 dark:text-cyan-300',
                  },
                  {
                    label: 'Eligible Roles',
                    val: `${Math.round(eligibleAnim)}`,
                    cls: 'text-emerald-500 dark:text-emerald-400',
                  },
                  {
                    label: 'Avg Skill Match',
                    val: `${matchAnim.toFixed(1)}%`,
                    cls: 'text-violet-500 dark:text-violet-300',
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 transition hover:border-cyan-400/40 dark:border-white/[0.08] dark:bg-white/[0.03]"
                  >
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </p>
                    <p className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${kpi.cls}`}>
                      {kpi.val}
                    </p>
                  </div>
                ))}
              </div>
            </TiltCard3D>

            <div className="glass-card flex flex-col justify-between gap-4 p-5 xl:col-span-5">
              <div className="flex items-center justify-around gap-3">
                <ReadinessGauge
                  score={stats.readiness_score}
                  label="Placement Readiness"
                  sublabel="Eligibility + Skill Fit"
                  size={134}
                />
                <div className="h-24 w-px bg-slate-200 dark:bg-white/10" />
                <ReadinessGauge
                  score={stats.resume_strength_score}
                  label="Resume Strength"
                  sublabel="Completeness & Projects"
                  size={134}
                />
              </div>
              <CareerCore3D
                score={stats.readiness_score}
                isStreaming={isStreaming}
                height={138}
                compact
              />
            </div>
          </div>

          {/* Chart + Missing Skills & Actions */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="glass-card p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Average Skill Match by Engineering Role
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Deterministic match percentage across all 7 fictional role tracks
                  </p>
                </div>
                <button
                  onClick={() => setActivePage('eligibility')}
                  className="flex items-center gap-1 text-xs font-semibold text-cyan-500 hover:underline"
                >
                  Open Comparison <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.role_match_summary}
                    margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                    <XAxis
                      dataKey="role"
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      angle={-14}
                      textAnchor="end"
                      interval={0}
                      height={52}
                    />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#070c1c',
                        borderColor: 'rgba(56,189,248,0.35)',
                        borderRadius: '12px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                      formatter={(val: number) => [`${val}%`, 'Avg Match']}
                    />
                    <Bar dataKey="avg_match" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                      {stats.role_match_summary.map((entry, idx) => (
                        <Cell
                          key={entry.role}
                          fill={idx % 2 === 0 ? '#22D3EE' : '#8B5CF6'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card flex flex-col justify-between p-5 lg:col-span-5">
              <div>
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-white">
                  <Target className="h-4 w-4 text-amber-400" />
                  Top Priority Missing Skills
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Ranked by demand across the 20 fictional job specs
                </p>

                <div className="mt-4 space-y-2.5">
                  {stats.top_missing_skills.slice(0, 5).map((gap) => (
                    <div
                      key={gap.skill}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 transition hover:border-cyan-400/35 dark:border-white/[0.06] dark:bg-white/[0.02]"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {gap.skill}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Required by {gap.demand_count} role(s)
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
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
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-slate-200/70 pt-4 dark:border-white/[0.08]">
                <p className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Recommended Next Actions
                </p>
                <ul className="space-y-1.5">
                  {stats.recommended_actions.map((act, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Recent Multi-Agent Runs */}
          <div className="glass-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-400" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Recent Multi-Agent Pipeline Runs
                </h3>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => void loadDemoStudent()}
                  className="btn-secondary text-xs"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Reload Demo
                </button>
                <button
                  onClick={() => setActivePage('agents')}
                  className="btn-secondary text-xs"
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  Inspect Agent Graph
                </button>
              </div>
            </div>

            {stats.recent_analyses.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 py-6 text-center text-xs text-slate-400 dark:border-white/10">
                No full pipeline runs saved yet. Click <strong>Run Full Demo</strong> above to execute the 5-agent workflow and record audit logs.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200/80 text-slate-500 dark:border-white/10 dark:text-slate-400">
                      <th className="pb-2.5 font-semibold">Run ID</th>
                      <th className="pb-2.5 font-semibold">Target Role</th>
                      <th className="pb-2.5 font-semibold">Route Taken</th>
                      <th className="pb-2.5 font-semibold">Eligible</th>
                      <th className="pb-2.5 font-semibold">Avg Match</th>
                      <th className="pb-2.5 font-semibold">Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                    {stats.recent_analyses.map((run) => (
                      <tr key={run.run_id} className="transition hover:bg-cyan-500/[0.04]">
                        <td className="py-2.5 font-mono text-cyan-400">{run.run_id}</td>
                        <td className="py-2.5 font-medium text-slate-900 dark:text-white">
                          {run.target_role}
                        </td>
                        <td className="py-2.5">
                          <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[10px] text-violet-400">
                            {run.route_taken}
                          </span>
                        </td>
                        <td className="py-2.5 font-mono">
                          {run.eligible_count}/{run.total_jobs}
                        </td>
                        <td className="py-2.5 font-mono">{run.average_skill_match}%</td>
                        <td className="py-2.5 font-mono text-slate-400">{run.mode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
