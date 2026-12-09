import React, { useState } from 'react';
import { ChevronDown, ChevronRight, GitCompare } from 'lucide-react';
import type { StateDiffEntry } from '../types';

export const StateDiffInspector: React.FC<{ diffs: StateDiffEntry[] }> = ({ diffs }) => {
  const [expanded, setExpanded] = useState<Record<number, boolean>>({ 1: true });

  return (
    <div className="glass-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitCompare className="h-5 w-5 text-violet-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Shared-State Diff Inspector
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tracks exact keys added or mutated in SharedWorkflowState after each agent executes.
            </p>
          </div>
        </div>
        <span className="font-mono text-xs text-slate-400">{diffs.length} transitions</span>
      </div>

      {diffs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-400 dark:border-white/10">
          Run the pipeline to inspect shared-state mutations step by step.
        </p>
      ) : (
        <div className="space-y-2.5">
          {diffs.map((diff) => {
            const isOpen = !!expanded[diff.step];
            return (
              <div
                key={`${diff.step}-${diff.agent_id}`}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-white/[0.08] dark:bg-white/[0.02]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((prev) => ({ ...prev, [diff.step]: !prev[diff.step] }))
                  }
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <div className="flex items-center gap-2.5">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400" />
                    )}
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-400">
                      STEP {diff.step}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {diff.agent_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    {diff.added_keys.length > 0 && (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-400">
                        +{diff.added_keys.length} added
                      </span>
                    )}
                    {diff.modified_keys.length > 0 && (
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-400">
                        ~{diff.modified_keys.length} modified
                      </span>
                    )}
                  </div>
                </button>
                {isOpen && (
                  <div className="border-t border-slate-200/70 px-4 py-3 dark:border-white/[0.06]">
                    <pre className="max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-200">
                      {JSON.stringify(diff.summary, null, 2)}
                    </pre>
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
