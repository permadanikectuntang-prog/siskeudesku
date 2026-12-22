import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  X,
} from 'lucide-react';
import type { ValidationStatus } from '../types';

export function StatusTag({
  status,
  customLabel,
}: {
  status: ValidationStatus | 'SESUAI' | 'RAK KURANG' | 'RAK LEBIH' | 'LAYAK' | 'BELUM LAYAK';
  customLabel?: string;
}) {
  let cls = 'bg-[#EEF2F0] text-[#42524B] border-[#D4DCD8]';
  let Icon = Clock;

  if (status === 'VALID' || status === 'SESUAI' || status === 'LAYAK') {
    cls = 'bg-[#ECF6F0] text-[#14532D] border-[#BBDDC8]';
    Icon = CheckCircle2;
  } else if (
    status === 'PERLU PERBAIKAN' ||
    status === 'RAK KURANG' ||
    status === 'RAK LEBIH' ||
    status === 'BELUM LAYAK'
  ) {
    cls = 'bg-[#FEF2F2] text-[#991B1B] border-[#F5C2C2]';
    Icon = AlertCircle;
  } else if (status === 'PERLU VERIFIKASI') {
    cls = 'bg-[#FFFBEB] text-[#92400E] border-[#F3D999]';
    Icon = AlertTriangle;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium border rounded whitespace-nowrap shrink-0 ${cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{customLabel || status}</span>
    </span>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Hapus',
  cancelLabel = 'Batal',
  onConfirm,
  onCancel,
  loading = false,
  danger = true,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-[#DCE3DF] rounded-xl max-w-md w-full p-6">
        <h3 className="text-base font-semibold text-[#14201B] mb-2">{title}</h3>
        <p className="text-sm text-[#506159] mb-6 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#14201B] bg-white border border-[#DCE3DF] rounded-lg hover:bg-[#F4F6F5] transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 ${
              danger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#14452F] hover:bg-[#0F3524]'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

export function ToastBanner({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  if (!toast) return null;
  const styles =
    toast.type === 'success'
      ? 'bg-[#14452F] text-white border-[#0F3524]'
      : toast.type === 'error'
      ? 'bg-[#991B1B] text-white border-[#7F1D1D]'
      : toast.type === 'warning'
      ? 'bg-[#92400E] text-white border-[#78350F]'
      : 'bg-[#1E3A5F] text-white border-[#172D4A]';

  const Icon =
    toast.type === 'success'
      ? CheckCircle2
      : toast.type === 'error'
      ? AlertCircle
      : toast.type === 'warning'
      ? AlertTriangle
      : Info;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-md no-print">
      <div
        className={`flex items-start gap-3 px-4 py-3 rounded-lg border shadow-sm text-sm ${styles}`}
      >
        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="flex-1 leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onClose}
          className="text-white/80 hover:text-white shrink-0"
          aria-label="Tutup notifikasi"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 mb-6 border-b border-[#DCE3DF]">
      <div className="min-w-0">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#14201B]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-[#506159] mt-1 leading-relaxed">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#DCE3DF] rounded-xl p-10 text-center">
      <h3 className="text-base font-semibold text-[#14201B] mb-1.5">{title}</h3>
      <p className="text-sm text-[#506159] max-w-md mx-auto mb-5 leading-relaxed">
        {description}
      </p>
      {action}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
      <div className="p-4 border-b border-[#DCE3DF] h-12 bg-[#F9FBFA] animate-pulse" />
      <div className="divide-y divide-[#E7ECE9]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-4 py-3.5 flex items-center gap-4">
            <div className="h-4 bg-[#E7ECE9] rounded w-24 animate-pulse" />
            <div className="h-4 bg-[#E7ECE9] rounded flex-1 animate-pulse" />
            <div className="h-4 bg-[#E7ECE9] rounded w-32 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
