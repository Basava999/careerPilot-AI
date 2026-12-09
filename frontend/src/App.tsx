import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Ambient3DBackground } from './components/Ambient3DBackground';
import { CommandPalette } from './components/CommandPalette';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { Topbar } from './components/Topbar';
import { AppProvider, useAppContext } from './hooks/useAppContext';
import { AgentActivityPage } from './pages/AgentActivityPage';
import { DashboardPage } from './pages/DashboardPage';
import { EligibilityPage } from './pages/EligibilityPage';
import { InterviewPage } from './pages/InterviewPage';
import { JobsPage } from './pages/JobsPage';
import { ResumePage } from './pages/ResumePage';
import { RoadmapPage } from './pages/RoadmapPage';
import { SettingsPage } from './pages/SettingsPage';
import { SkillGapPage } from './pages/SkillGapPage';

const MainShell: React.FC = () => {
  const { activePage } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'resume':
        return <ResumePage />;
      case 'jobs':
        return <JobsPage />;
      case 'eligibility':
        return <EligibilityPage />;
      case 'skill-gap':
        return <SkillGapPage />;
      case 'roadmap':
        return <RoadmapPage />;
      case 'interview':
        return <InterviewPage />;
      case 'agents':
        return <AgentActivityPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="relative flex min-h-screen bg-grid-pattern overflow-x-hidden">
      <Ambient3DBackground />
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(34,211,238,0.11),transparent_48%),radial-gradient(ellipse_at_bottom_left,_rgba(139,92,246,0.12),transparent_48%)]" />
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10, scale: 0.992 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.995 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <CommandPalette />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
