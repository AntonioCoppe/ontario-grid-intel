'use client';

import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useUserSettings } from '@/hooks/useGridData';
import { gridApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  XMarkIcon,
  BellIcon,
  CurrencyDollarIcon,
  BuildingOffice2Icon,
  CheckIcon,
} from '@heroicons/react/24/solid';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useUserSettings();

  const [alertThreshold, setAlertThreshold] = useState(80);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [channels, setChannels] = useState<string[]>(['in_app']);
  const [facilityLoadMw, setFacilityLoadMw] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Initialize form with existing settings
  useEffect(() => {
    if (settings) {
      setAlertThreshold(Math.round(settings.alert_threshold * 100));
      setAlertsEnabled(settings.alerts_enabled);
      setChannels(settings.channels);
      setFacilityLoadMw(settings.facility_load_mw?.toString() || '');
      setFacilityName(settings.facility_name || '');
    }
  }, [settings]);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await gridApi.updateUserSettings({
        alert_threshold: alertThreshold / 100,
        alerts_enabled: alertsEnabled,
        channels,
        facility_load_mw: facilityLoadMw ? parseFloat(facilityLoadMw) : null,
        facility_name: facilityName || null,
      });

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ['userSettings'] });
      queryClient.invalidateQueries({ queryKey: ['costTicker'] });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (error) {
      console.error('Failed to save settings:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const toggleChannel = (channel: string) => {
    setChannels((prev) =>
      prev.includes(channel)
        ? prev.filter((c) => c !== channel)
        : [...prev, channel]
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-lg mx-4 bg-cockpit-surface border border-cockpit-border rounded-xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-cockpit-border">
          <h2 className="text-lg font-semibold text-hmi-primary">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-cockpit-elevated transition-colors"
          >
            <XMarkIcon className="h-5 w-5 text-hmi-muted" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-6 max-h-[70vh] overflow-y-auto">
          {isLoading ? (
            <div className="space-y-4">
              <div className="skeleton h-20 w-full rounded" />
              <div className="skeleton h-20 w-full rounded" />
            </div>
          ) : (
            <>
              {/* Facility Settings */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <BuildingOffice2Icon className="h-5 w-5 text-hmi-secondary" />
                  <h3 className="text-sm font-semibold text-hmi-primary uppercase tracking-wider">
                    Facility Information
                  </h3>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-hmi-secondary mb-2">
                      Facility Name
                    </label>
                    <input
                      type="text"
                      value={facilityName}
                      onChange={(e) => setFacilityName(e.target.value)}
                      placeholder="e.g., Main Plant"
                      className="w-full px-3 py-2 bg-cockpit-elevated border border-cockpit-border rounded-lg text-hmi-primary placeholder-hmi-muted focus:outline-none focus:border-hmi-secondary"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-hmi-secondary mb-2">
                      Average Facility Load (MW)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={facilityLoadMw}
                      onChange={(e) => setFacilityLoadMw(e.target.value)}
                      placeholder="e.g., 5.0"
                      className="w-full px-3 py-2 bg-cockpit-elevated border border-cockpit-border rounded-lg text-hmi-primary placeholder-hmi-muted focus:outline-none focus:border-hmi-secondary font-data"
                    />
                    <p className="text-xs text-hmi-muted mt-1">
                      Used to calculate your real-time energy costs
                    </p>
                  </div>
                </div>
              </section>

              {/* Alert Settings */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <BellIcon className="h-5 w-5 text-hmi-secondary" />
                  <h3 className="text-sm font-semibold text-hmi-primary uppercase tracking-wider">
                    Peak Alert Settings
                  </h3>
                </div>

                <div className="space-y-4">
                  {/* Enable Alerts Toggle */}
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-hmi-primary">Enable Alerts</div>
                      <div className="text-xs text-hmi-muted">
                        Get notified when peak probability is high
                      </div>
                    </div>
                    <button
                      onClick={() => setAlertsEnabled(!alertsEnabled)}
                      className={cn(
                        'w-12 h-6 rounded-full transition-colors relative',
                        alertsEnabled ? 'bg-status-live' : 'bg-cockpit-border'
                      )}
                    >
                      <div
                        className={cn(
                          'absolute top-1 w-4 h-4 rounded-full bg-white transition-transform',
                          alertsEnabled ? 'translate-x-7' : 'translate-x-1'
                        )}
                      />
                    </button>
                  </div>

                  {alertsEnabled && (
                    <>
                      {/* Threshold Slider */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-sm text-hmi-secondary">
                            Alert Threshold
                          </label>
                          <span className="font-data text-sm text-hmi-primary">
                            {alertThreshold}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="50"
                          max="95"
                          step="5"
                          value={alertThreshold}
                          onChange={(e) => setAlertThreshold(parseInt(e.target.value))}
                          className="w-full h-2 bg-cockpit-border rounded-lg appearance-none cursor-pointer accent-status-live"
                        />
                        <div className="flex justify-between text-xs text-hmi-muted mt-1">
                          <span>50% (More alerts)</span>
                          <span>95% (Fewer alerts)</span>
                        </div>
                        <p className="text-xs text-hmi-muted mt-2">
                          Alert me when peak probability exceeds this threshold
                        </p>
                      </div>

                      {/* Notification Channels */}
                      <div>
                        <label className="block text-sm text-hmi-secondary mb-2">
                          Notification Channels
                        </label>
                        <div className="space-y-2">
                          {[
                            { id: 'in_app', label: 'In-App Notifications', desc: 'Show alerts in the dashboard' },
                            { id: 'email', label: 'Email', desc: 'Send email alerts (requires setup)' },
                            { id: 'sms', label: 'SMS', desc: 'Send text message alerts (requires setup)' },
                          ].map((channel) => (
                            <button
                              key={channel.id}
                              onClick={() => toggleChannel(channel.id)}
                              className={cn(
                                'w-full flex items-center justify-between p-3 rounded-lg border transition-colors',
                                channels.includes(channel.id)
                                  ? 'bg-status-live/10 border-status-live'
                                  : 'bg-cockpit-elevated border-cockpit-border hover:border-hmi-muted'
                              )}
                            >
                              <div className="text-left">
                                <div className="text-sm text-hmi-primary">{channel.label}</div>
                                <div className="text-xs text-hmi-muted">{channel.desc}</div>
                              </div>
                              {channels.includes(channel.id) && (
                                <CheckIcon className="h-5 w-5 text-status-live" />
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* Cost Preview */}
              {facilityLoadMw && (
                <section className="p-4 bg-cockpit-elevated rounded-lg border border-cockpit-border">
                  <div className="flex items-center gap-2 mb-2">
                    <CurrencyDollarIcon className="h-5 w-5 text-status-live" />
                    <span className="text-sm font-semibold text-hmi-primary">
                      Cost Preview
                    </span>
                  </div>
                  <p className="text-xs text-hmi-muted">
                    At a typical price of $30/MWh, your {parseFloat(facilityLoadMw)} MW facility
                    would cost approximately{' '}
                    <span className="text-hmi-primary font-data">
                      ${(parseFloat(facilityLoadMw) * 30).toFixed(0)}/hour
                    </span>{' '}
                    or{' '}
                    <span className="text-hmi-primary font-data">
                      ${(parseFloat(facilityLoadMw) * 30 * 24).toLocaleString()}/day
                    </span>
                    .
                  </p>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-cockpit-border">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-hmi-secondary hover:text-hmi-primary transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              saveSuccess
                ? 'bg-status-live text-white'
                : 'bg-hmi-secondary text-cockpit-bg hover:bg-hmi-primary'
            )}
          >
            {isSaving ? (
              'Saving...'
            ) : saveSuccess ? (
              <span className="flex items-center gap-1">
                <CheckIcon className="h-4 w-4" />
                Saved
              </span>
            ) : (
              'Save Settings'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
