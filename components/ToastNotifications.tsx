"use client";

import { CheckCircle2, X } from "lucide-react";

export interface ToastItem {
  id: string;
  message: string;
}

interface ToastNotificationsProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastNotifications({
  toasts,
  onDismiss,
}: ToastNotificationsProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      data-testid="toast-container"
      className="fixed bottom-4 right-3 z-50 flex max-w-[calc(100vw-1.5rem)] flex-col gap-2 sm:bottom-20 sm:right-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          data-testid="toast-item"
          className="flex items-center gap-2.5 rounded-lg border border-status-confirmed-border bg-status-confirmed-bg px-4 py-2.5 text-sm font-semibold text-status-confirmed shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(toast.id)}
            className="ml-1 inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md hover:bg-status-confirmed/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
