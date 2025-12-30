'use client';

import { Header } from '@/components/Header';
import { DashboardSummary } from '@/components/DashboardSummary';
import { PeakAlert } from '@/components/PeakAlert';
import { PeakTracker } from '@/components/PeakTracker';
import { FuelMixChart } from '@/components/FuelMixChart';
import { IntertieMap } from '@/components/IntertieMap';
import { DispatchStack } from '@/components/DispatchStack';
import { PriceChart } from '@/components/PriceChart';
import { useDashboard } from '@/hooks/useGridData';

export default function Dashboard() {
  const { data: dashboard, isLoading, error } = useDashboard();

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-500 mb-2">Connection Error</h1>
          <p className="text-gray-400">Unable to connect to the Ontario Grid API</p>
          <p className="text-gray-500 text-sm mt-2">
            Make sure the backend is running on port 8000
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Header />

      <main className="container mx-auto px-4 py-6 space-y-6">
        {/* Peak Alert Banner */}
        {dashboard?.peak_prediction && (
          <PeakAlert prediction={dashboard.peak_prediction} />
        )}

        {/* Summary Cards Row */}
        <DashboardSummary data={dashboard} isLoading={isLoading} />

        {/* GA Hunter - Executive Decision Support */}
        <PeakTracker />

        {/* Main Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column */}
          <div className="space-y-6">
            {/* Fuel Mix */}
            <div className="dashboard-card">
              <h2 className="text-lg font-semibold mb-4">Supply Mix</h2>
              <FuelMixChart />
            </div>

            {/* Price Chart */}
            <div className="dashboard-card">
              <h2 className="text-lg font-semibold mb-4">Ontario Zonal Price (24h)</h2>
              <PriceChart />
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            {/* Intertie Map */}
            <div className="dashboard-card">
              <h2 className="text-lg font-semibold mb-4">Interties</h2>
              <IntertieMap />
            </div>
          </div>
        </div>

        {/* Dispatch Stack - Full Width */}
        <div className="dashboard-card">
          <h2 className="text-lg font-semibold mb-4">Dispatch Stack (24h)</h2>
          <DispatchStack />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-800 mt-8 py-4">
        <div className="container mx-auto px-4 text-center text-gray-500 text-sm">
          Data sourced from IESO (Independent Electricity System Operator) | Updated every 5 minutes
        </div>
      </footer>
    </div>
  );
}
