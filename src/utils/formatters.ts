export function formatRupiah(value: number | undefined | null): string {
  const num = Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(value: number | undefined | null): string {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatCompactRupiah(value: number | undefined | null): string {
  const num = Number(value || 0);
  if (Math.abs(num) >= 1_000_000_000) {
    return `Rp${(num / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (Math.abs(num) >= 1_000_000) {
    return `Rp${(num / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
  }
  if (Math.abs(num) >= 1_000) {
    return `Rp${Math.round(num / 1_000)} Rb`;
  }
  return formatRupiah(num);
}

export function formatTanggalIndonesia(dateInput?: Date | { toDate?: () => Date } | string | number): string {
  if (!dateInput) return '-';
  let date: Date;
  if (typeof dateInput === 'object') {
    if ('toDate' in dateInput && typeof dateInput.toDate === 'function') {
      date = dateInput.toDate();
    } else if (dateInput instanceof Date) {
      date = dateInput;
    } else {
      return '-';
    }
  } else {
    date = new Date(dateInput);
  }
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatTanggalWaktuIndonesia(dateInput?: Date | { toDate?: () => Date } | string | number): string {
  if (!dateInput) return '-';
  let date: Date;
  if (typeof dateInput === 'object') {
    if ('toDate' in dateInput && typeof dateInput.toDate === 'function') {
      date = dateInput.toDate();
    } else if (dateInput instanceof Date) {
      date = dateInput;
    } else {
      return '-';
    }
  } else {
    date = new Date(dateInput);
  }
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function safeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function parseNumericInput(raw: string | number): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw)
    .replace(/[^\d.,-]/g, '')
    .trim();
  if (!cleaned) return 0;
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : 0;
  }
  if (cleaned.includes(',') && !cleaned.includes('.')) {
    const n = Number(cleaned.replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  }
  // Single dot heuristic: if followed by exactly 3 digits treat as thousand separator
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const n = Number(cleaned.replace(/\./g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function truncateStr(val: string | undefined, maxLen: number): string {
  if (!val) return '';
  return val.trim().slice(0, maxLen);
}

export function safeJsonPreview(obj: unknown, maxLen = 1900): string {
  try {
    const s = JSON.stringify(obj);
    return s.length > maxLen ? `${s.slice(0, maxLen - 3)}...` : s;
  } catch {
    return '';
  }
}

export function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.includes('Missing or insufficient permissions')) {
          return 'Akses ditolak oleh aturan keamanan database. Pastikan peran akun Anda sesuai.';
        }
        return parsed.error;
      }
    } catch {
      return error.message;
    }
    return error.message;
  }
  return 'Terjadi kesalahan yang tidak diketahui.';
}
