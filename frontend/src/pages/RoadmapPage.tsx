import React, { useEffect, useState } from 'react';
import {
  CheckSquare,
  Clock,
  Flame,
  Loader2,
  Map,
  Sparkles,
  Square,
} from 'lucide-react';
import { EmptyStateCard } from '../components/Skeletons';
import { useAppContext } from '../hooks/useAppContext';
import { api } from '../services/api';
import type { RoadmapResponse, RoadmapTask } from '../types';

const ROLES = [
  'Python Developer',
  'Software Engineer',
  'Java Developer',
  'Data Analyst',
  'Machine Learning Engineer',
  'AI Engineer',
  'Backend Developer',
];

export const RoadmapPage: React.FC = () => {
  const { student, pushToast, loadDemoStudent } = useAppContext();
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'7_day' | '30_day'>('7_day');
  const [targetRole, setTargetRole] = useState(student?.preferred_role || 'Python Developer');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (student?.preferred_role) setTargetRole(student.preferred_role);
  }, [student]);

  useEffect(() => {
    void (async () => {
      const res = await api.getLatestRoadmap();
      if (res.roadmap) {
        setRoadmap(res.roadmap);
      } else {
        const cached = localStorage.getItem('careerpilot_roadmap_cache');
        if (cached) {
          try {
            setRoadmap(JSON.parse(cached) as RoadmapResponse);
          } catch {
            // ignore
          }
        }
      }
    })();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.generateRoadmap(targetRole);
      setRoadmap(res.roadmap);
      localStorage.setItem('careerpilot_roadmap_cache', JSON.stringify(res.roadmap));
      pushToast({
        type: 'success',
        title: `Roadmap Generated (${res.roadmap.target_role})`,
        description: `${res.roadmap.total_count} personalized tasks saved to SQLite.`,
      });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Roadmap Generation Failed',
        description: err instanceof Error ? err.message : 'Unable to generate roadmap.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTask = async (task: RoadmapTask) => {
    try {
      const res = await api.toggleRoadmapTask(task.id, !task.completed);
      setRoadmap(res.roadmap);
      localStorage.setItem('careerpilot_roadmap_cache', JSON.stringify(res.roadmap));
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Could not update task',
        description: err instanceof Error ? err.message : 'Try regenerating roadmap.',
      });
    }
  };

  const tasks = roadmap
    ? activeTab === '7_day'
      ? roadmap.seven_day_plan
      : roadmap.thirty_day_plan
    : [];

  const pct =
    roadmap && roadmap.total_count > 0
      ? Math.round((roadmap.completed_count / roadmap.total_count) * 100)
      : 0;
  const completedMinutes = roadmap
    ? [...roadmap.seven_day_plan, ...roadmap.thirty_day_plan]
        .filter((t) => t.completed)
        .reduce((acc, t) => acc + t.estimated_minutes, 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="glass-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 text-cyan-400">
              <Map className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Personalized Career Preparation Roadmap
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Checkable 7-day sprint & 30-day mastery plan persisted in SQLite & localStorage.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none dark:border-white/10 dark:bg-navy-900 dark:text-white"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="btn-primary text-xs"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {roadmap ? 'Regenerate Plan' : 'Generate Roadmap'}
            </button>
          </div>
        </div>
      </div>

      {!roadmap ? (
        <EmptyStateCard
          title="No Preparation Roadmap Yet"
          description="Generate a 7-day sprint and 30-day mastery roadmap tailored to your missing skills and target role."
          primaryLabel="Generate Roadmap Now"
          onPrimary={() => void handleGenerate()}
          secondaryLabel={!student ? 'Load Demo Student First' : undefined}
          onSecondary={!student ? () => void loadDemoStudent() : undefined}
        />
      ) : (
        <>
          {/* Progress Ring, Streak & Progress Bar */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="glass-card flex items-center gap-4 p-5">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-4 border-cyan-500/20">
                <Clock className="h-6 w-6 text-cyan-400" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Study Time Logged</p>
                <p className="font-mono text-xl font-extrabold text-slate-900 dark:text-white">
                  {(completedMinutes / 60).toFixed(1)}h{' '}
                  <span className="text-xs font-normal text-slate-400">
                    / {(roadmap.total_estimated_minutes / 60).toFixed(1)}h
                  </span>
                </p>
              </div>
            </div>

            <div className="glass-card flex items-center gap-4 p-5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <Flame className="h-7 w-7" />
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Active Streak</p>
                <p className="font-mono text-xl font-extrabold text-amber-400">
                  {roadmap.streak_days} Day{roadmap.streak_days === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="glass-card flex flex-col justify-center p-5">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Overall Completion ({roadmap.completed_count}/{roadmap.total_count})
                </span>
                <span className="font-mono font-bold text-emerald-400">{pct}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 7-day / 30-day tabs */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-white/[0.03]">
            <button
              onClick={() => setActiveTab('7_day')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                activeTab === '7_day'
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              7-Day Sprint ({roadmap.seven_day_plan.length})
            </button>
            <button
              onClick={() => setActiveTab('30_day')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                activeTab === '30_day'
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              30-Day Mastery ({roadmap.thirty_day_plan.length})
            </button>
          </div>

          <div className="space-y-3">
            {tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => void handleToggleTask(task)}
                className={`glass-card flex w-full items-start gap-4 p-4 text-left transition ${
                  task.completed ? 'opacity-75 border-emerald-500/30' : 'hover:border-cyan-400/40'
                }`}
              >
                <div className="mt-0.5">
                  {task.completed ? (
                    <CheckSquare className="h-5 w-5 text-emerald-400" />
                  ) : (
                    <Square className="h-5 w-5 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-400">
                      {task.day_label}
                    </span>
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] text-violet-400">
                      {task.focus_skill}
                    </span>
                    <span className="ml-auto font-mono text-xs text-slate-400">
                      ~{task.estimated_minutes} min
                    </span>
                  </div>
                  <h4
                    className={`mt-1.5 text-sm font-bold ${
                      task.completed
                        ? 'line-through text-slate-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {task.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {task.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
