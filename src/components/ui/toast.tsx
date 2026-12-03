"use client";

import React, { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle, AlertCircle, X } from "lucide-react";

export type ToastVariant = "default" | "success" | "destructive";

export type Toast = {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
};

type ToastContextType = {
  toast: (toast: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
};

const ToastContext = React.createContext<ToastContextType | null>(null);

const LIMIT = 5;
const REMOVE_MS = 300;

let id = 0;
function genId() {
  return (++id).toString();
}

export function ToastProvider({
  children
}: {
  children: ReactNode;
}) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((props: Omit<Toast, "id">) => {
    const item: Toast = { ...props, id: genId(), variant: props.variant ?? "default" };
    setToasts((prev) => [item, ...prev].slice(0, LIMIT));
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}

const VARIANT_ICON: Record<ToastVariant, ReactNode> = {
  default: <AlertCircle size={16} strokeWidth={1.6} />,
  success: <CheckCircle size={16} strokeWidth={1.6} />,
  destructive: <AlertCircle size={16} strokeWidth={1.6} />
};

const VARIANT_BADGE: Record<ToastVariant, string> = {
  default: "border line-2 bg-surface-3 text-muted",
  success: "border forest-line bg-forest-tint text-forest",
  destructive: "border negative-line bg-negative-tint text-negative"
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: string) => void }) {
  const [removed, setRemoved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    timer.current = setTimeout(() => {
      setRemoved(true);
      setTimeout(() => onDismiss(toast.id), REMOVE_MS);
    }, toast.duration ?? 5000);
    return () => clearTimeout(timer.current!);
  }, [toast.id, toast.duration, onDismiss]);

  const variant = toast.variant ?? "default";
  const Icon = VARIANT_ICON[variant];

  if (removed) return null;

  return (
    <div
      className={[
        "panel",
        "p-5",
        "mb-3",
        "min-w-[320px]",
        "shadow-md",
        VARIANT_BADGE[variant]
      ].filter(Boolean).join(" ")}
      role="alert"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className="shrink-0 mt-0.5">{Icon}</span>
        <div className="min-w-0 flex-1">
          <p className="toast-title">{toast.title}</p>
          {toast.description && <p className="toast-description">{toast.description}</p>}
        </div>
        <button
          type="button"
          onClick={() => {
            clearTimeout(timer.current!);
            setRemoved(true);
            setTimeout(() => onDismiss(toast.id), REMOVE_MS);
          }}
          aria-label="Dismiss"
          className="shrink-0 p-1 rounded-6 hover:bg-surface-3 transition-colors"
        >
          <X size={14} strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}

function ToastContainer({
  toasts,
  onDismiss
}: {
  toasts: Toast[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      className="fixed top-24 right-4 z-50 flex flex-col gap-3 pointer-events-none"
      aria-label="Notifications"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastItem toast={toast} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  );
}