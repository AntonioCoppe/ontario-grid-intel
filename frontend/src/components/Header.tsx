'use client';

import { useState, useEffect } from 'react';
import { BoltIcon } from '@heroicons/react/24/solid';
import { formatDateTime } from '@/lib/utils';

export function Header() {
  const [currentTime, setCurrentTime] = useState<string | null>(null);

  useEffect(() => {
    // Set initial time on client
    setCurrentTime(new Date().toISOString());

    // Update every minute
    const interval = setInterval(() => {
      setCurrentTime(new Date().toISOString());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return (
    <header className="bg-gray-900 border-b border-gray-800">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-500 p-2 rounded-lg">
              <BoltIcon className="h-6 w-6 text-gray-900" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Ontario Grid Intelligence</h1>
              <p className="text-sm text-gray-400">Real-time Grid Monitoring</p>
            </div>
          </div>

          <div className="text-right">
            <div className="text-sm text-gray-400">Last Updated</div>
            <div className="text-sm font-mono">
              {currentTime ? formatDateTime(currentTime) : '--'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
