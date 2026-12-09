import React from 'react';
import { FlaskConical } from 'lucide-react';

export const DemoBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={`flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300 ${
      compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-xs sm:text-sm'
    }`}
  >
    <FlaskConical className="h-4 w-4 shrink-0 text-amber-500" />
    <span>
      <strong>Fictional Demonstration Dataset:</strong> Company profiles (including{' '}
      <span className="font-mono">Company A</span>) and eligibility criteria are simulated academic
      demo records — not live recruitment vacancies.
    </span>
  </div>
);
