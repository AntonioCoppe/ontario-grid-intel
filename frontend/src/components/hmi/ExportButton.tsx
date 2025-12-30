'use client';

import { ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import { cn } from '@/lib/utils';

interface ExportButtonProps {
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  variant?: 'icon' | 'text' | 'full';
}

export function ExportButton({
  onClick,
  label = 'Export CSV',
  disabled = false,
  className,
  variant = 'full',
}: ExportButtonProps) {
  if (variant === 'icon') {
    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'p-2 rounded-lg transition-colors',
          disabled
            ? 'text-hmi-muted cursor-not-allowed'
            : 'text-hmi-secondary hover:text-hmi-primary hover:bg-cockpit-elevated',
          className
        )}
        title={label}
      >
        <ArrowDownTrayIcon className="h-5 w-5" />
      </button>
    );
  }

  if (variant === 'text') {
    return (
      <button
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'text-xs transition-colors',
          disabled
            ? 'text-hmi-muted cursor-not-allowed'
            : 'text-hmi-secondary hover:text-hmi-primary underline',
          className
        )}
      >
        {label}
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors',
        disabled
          ? 'bg-cockpit-border text-hmi-muted cursor-not-allowed'
          : 'bg-cockpit-elevated border border-cockpit-border text-hmi-secondary hover:text-hmi-primary hover:border-hmi-muted',
        className
      )}
    >
      <ArrowDownTrayIcon className="h-4 w-4" />
      <span>{label}</span>
    </button>
  );
}
