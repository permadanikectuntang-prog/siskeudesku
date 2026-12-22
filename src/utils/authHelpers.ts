export const VILLAGE_EMAIL_DOMAIN = 'eanggaran.desa.id';

export function normalizeVillageSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^desa\s+/i, '')
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
}

export function isEmailLike(input: string): boolean {
  return input.includes('@');
}

export function usernameToAuthEmail(usernameOrEmail: string): string {
  const trimmed = usernameOrEmail.trim().toLowerCase();
  if (!trimmed) return '';
  if (isEmailLike(trimmed)) {
    return trimmed;
  }
  const slug = normalizeVillageSlug(trimmed);
  if (!slug) return '';
  return `${slug}@${VILLAGE_EMAIL_DOMAIN}`;
}

export function formatVillageDisplayName(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^desa\s+/i.test(trimmed)) {
    return trimmed;
  }
  return `Desa ${trimmed}`;
}

export function authEmailToLabel(email: string | null | undefined): string {
  if (!email) return 'Pengguna';
  if (email.endsWith(`@${VILLAGE_EMAIL_DOMAIN}`)) {
    const slug = email.replace(`@${VILLAGE_EMAIL_DOMAIN}`, '');
    const readable = slug
      .split('.')
      .filter(Boolean)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ');
    return `Desa ${readable}`;
  }
  return email;
}

export function mapFirebaseAuthError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Metode login Username & Password (Email/Password) belum diaktifkan di Firebase Console. Buka menu Authentication → Sign-in method → Email/Password lalu aktifkan (Enable).';
  }
  if (
    msg.includes('auth/invalid-credential') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/user-not-found')
  ) {
    return 'Nama Desa atau Kode Desa tidak sesuai. Silakan periksa kembali atau pilih tab Daftar Desa Baru.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Nama Desa ini sudah terdaftar. Silakan gunakan tab Masuk dengan Kode Desa yang benar.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Kode Desa (password) minimal 6 karakter sesuai ketentuan autentikasi.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa saat lalu coba lagi.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'Format Nama Desa tidak valid. Gunakan huruf atau angka (contoh: Bringin atau Desa Bringin).';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Koneksi internet bermasalah. Periksa jaringan Anda lalu coba lagi.';
  }
  return msg;
}
