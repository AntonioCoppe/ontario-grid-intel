'use client';

import { useState } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { GlobalAlertBanner } from '@/components/layout/GlobalAlertBanner';
import { SettingsModal } from '@/components/hmi/SettingsModal';
import { AlertsPanel } from '@/components/layout/AlertsPanel';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  return (
    <div className="min-h-screen bg-cockpit-bg">
      {/* Persistent Sidebar */}
      <Sidebar
        onSettingsClick={() => setSettingsOpen(true)}
        onAlertsClick={() => setAlertsOpen(true)}
      />

      {/* Main Content Area */}
      <div className="pl-64 min-h-screen transition-all duration-300">
        {/* Global Alert Banner (appears at top when critical) */}
        <GlobalAlertBanner />

        {/* Page Content */}
        <main className="p-6">
          {children}
        </main>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Alerts Panel */}
      <AlertsPanel
        isOpen={alertsOpen}
        onClose={() => setAlertsOpen(false)}
      />
    </div>
  );
}
