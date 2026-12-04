import { supabase } from './supabase';
import { UserProfile, UserRole } from '../types';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300';

// Fallback in-memory token ONLY when static hosting has no /api/auth/* backend routes
let fallbackMemoryToken: string | null = null;

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.startsWith('62') && digits.length > 9) {
    return '0' + digits.slice(2);
  }
  return digits;
}

function normalizeRole(value: unknown): UserRole {
  return value === 'manager' ? 'manager' : 'customer';
}

function mapRpcAuthError(message: string, code?: string): string {
  const lower = message.toLowerCase();
  if (
    code === 'PGRST202' ||
    lower.includes('could not find the function') ||
    lower.includes('does not exist')
  ) {
    return 'Tabel atau fungsi login di Supabase belum dibuat. Silakan jalankan skrip SQL di Supabase terlebih dahulu.';
  }
  if (
    lower.includes('invalid_credentials') ||
    lower.includes('akun tidak ditemukan') ||
    lower.includes('nama atau nomor telepon tidak cocok')
  ) {
    return 'Nama atau nomor telepon tidak ditemukan / tidak cocok. Silakan periksa kembali atau Register terlebih dahulu.';
  }
  if (lower.includes('phone_already_registered') || lower.includes('nomor telepon sudah terdaftar')) {
    return 'Nomor telepon ini sudah terdaftar. Silakan masuk menggunakan akun Anda.';
  }
  if (lower.includes('invalid_session')) {
    return 'Sesi Anda telah berakhir. Silakan masuk kembali.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.';
  }
  return message || 'Terjadi kesalahan pada autentikasi.';
}

function parseUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id || ''),
    name: String(row.name || 'Warga Kompleks'),
    phone: String(row.phone || ''),
    address: String(row.address || ''),
    avatar: String(row.avatar || DEFAULT_AVATAR),
    role: normalizeRole(row.role),
  };
}

function isJsonResponse(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json');
}

export async function restoreAuthSession(): Promise<UserProfile | null> {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok || !isJsonResponse(res)) return null;
    const data = (await res.json()) as { user?: Record<string, unknown> | null };
    if (!data || !data.user) return null;
    return parseUserRow(data.user);
  } catch {
    return null;
  }
}

export async function loginWithNameAndPhone(
  name: string,
  phone: string
): Promise<{ user: UserProfile | null; error: string | null }> {
  const cleanName = name.trim();
  const cleanPhone = normalizePhone(phone);

  if (!cleanName || !cleanPhone) {
    return {
      user: null,
      error: 'Nama lengkap dan nomor telepon wajib diisi.',
    };
  }

  if (cleanPhone.length < 8) {
    return {
      user: null,
      error: 'Nomor telepon tidak valid. Masukkan minimal 8 digit angka.',
    };
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ name: cleanName, phone: cleanPhone }),
    });

    if (isJsonResponse(res)) {
      const data = (await res.json()) as { user?: Record<string, unknown>; error?: string };
      if (!res.ok || !data.user) {
        return {
          user: null,
          error: data?.error || 'Nama atau nomor telepon tidak ditemukan.',
        };
      }
      fallbackMemoryToken = null;
      return { user: parseUserRow(data.user), error: null };
    }
  } catch {
    // Fall through to direct Supabase RPC fallback if /api route is unavailable
  }

  // Fallback for static-only hosting (when /api/auth/login does not exist)
  try {
    const { data, error } = await supabase.rpc('login_resident_account', {
      p_name: cleanName,
      p_phone: cleanPhone,
    });

    if (error) {
      return {
        user: null,
        error: mapRpcAuthError(error.message, error.code),
      };
    }

    const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
    if (!payload || !payload.user || !payload.session_token) {
      return {
        user: null,
        error: 'Nama atau nomor telepon tidak ditemukan.',
      };
    }

    fallbackMemoryToken = String(payload.session_token);
    return { user: parseUserRow(payload.user as Record<string, unknown>), error: null };
  } catch {
    return {
      user: null,
      error: 'Gagal terhubung ke server. Pastikan koneksi internet aktif.',
    };
  }
}

export async function registerWithNameAndPhone(params: {
  name: string;
  phone: string;
  address: string;
}): Promise<{
  user: UserProfile | null;
  error: string | null;
}> {
  const cleanName = params.name.trim();
  const cleanPhone = normalizePhone(params.phone);
  const cleanAddress = params.address.trim();

  if (!cleanName || !cleanPhone || !cleanAddress) {
    return {
      user: null,
      error: 'Nama lengkap, nomor telepon, dan alamat wajib diisi.',
    };
  }

  if (cleanPhone.length < 8) {
    return {
      user: null,
      error: 'Nomor telepon tidak valid. Masukkan minimal 8 digit angka.',
    };
  }

  let profile: UserProfile | null = null;
  let apiError: string | null = null;
  let apiHandled = false;

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
      }),
    });

    if (isJsonResponse(res)) {
      apiHandled = true;
      const data = (await res.json()) as { user?: Record<string, unknown>; error?: string };
      if (!res.ok || !data.user) {
        apiError = data?.error || 'Gagal mendaftarkan akun. Silakan coba lagi.';
      } else {
        fallbackMemoryToken = null;
        profile = parseUserRow(data.user);
      }
    }
  } catch {
    // Fall through to direct Supabase RPC fallback
  }

  if (apiHandled && apiError) {
    return { user: null, error: apiError };
  }

  if (!apiHandled) {
    try {
      const { data, error } = await supabase.rpc('register_resident_account', {
        p_name: cleanName,
        p_phone: cleanPhone,
        p_address: cleanAddress,
        p_avatar: DEFAULT_AVATAR,
      });

      if (error) {
        return {
          user: null,
          error: mapRpcAuthError(error.message, error.code),
        };
      }

      const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
      if (!payload || !payload.user || !payload.session_token) {
        return {
          user: null,
          error: 'Gagal mendaftarkan akun. Silakan coba lagi.',
        };
      }

      fallbackMemoryToken = String(payload.session_token);
      profile = parseUserRow(payload.user as Record<string, unknown>);
    } catch {
      return {
        user: null,
        error: 'Gagal terhubung ke server. Pastikan koneksi internet aktif.',
      };
    }
  }

  if (!profile) {
    return { user: null, error: 'Gagal mendaftarkan akun. Silakan coba lagi.' };
  }

  // Sinkronkan juga ke tabel residents agar langsung tampil di Daftar Warga
  try {
    const residentId = 'res_' + cleanPhone;
    const { data: existingRes } = await supabase
      .from('residents')
      .select('id')
      .eq('phone', cleanPhone)
      .maybeSingle();

    if (existingRes) {
      await supabase
        .from('residents')
        .update({
          name: profile.name,
          block: profile.address,
        })
        .eq('id', existingRes.id);
    } else {
      await supabase.from('residents').insert({
        id: residentId,
        name: profile.name,
        block: profile.address,
        phone: cleanPhone,
        total_spent: 0,
        transactions: 0,
        status: 'Aktif',
      });
    }
  } catch (err) {
    console.error('Supabase residents sync error on register:', err);
  }

  return { user: profile, error: null };
}

export async function updateProfileInDb(
  user: UserProfile
): Promise<{ user: UserProfile | null; error: string | null }> {
  const cleanPhone = normalizePhone(user.phone);
  let updatedProfile: UserProfile | null = null;

  try {
    const res = await fetch('/api/auth/profile', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        name: user.name.trim(),
        phone: cleanPhone,
        address: user.address.trim(),
      }),
    });

    if (isJsonResponse(res)) {
      const data = (await res.json()) as { user?: Record<string, unknown>; error?: string };
      if (!res.ok || !data.user) {
        return {
          user: null,
          error: data?.error || 'Sesi tidak ditemukan. Silakan masuk ulang.',
        };
      }
      updatedProfile = parseUserRow(data.user);
    }
  } catch {
    // Fall through to direct Supabase RPC fallback
  }

  if (!updatedProfile) {
    if (!fallbackMemoryToken) {
      return { user: null, error: 'Sesi tidak ditemukan. Silakan masuk ulang.' };
    }
    const { data, error } = await supabase.rpc('update_resident_profile', {
      p_token: fallbackMemoryToken,
      p_name: user.name.trim(),
      p_phone: cleanPhone,
      p_address: user.address.trim(),
    });
    if (error) {
      return { user: null, error: mapRpcAuthError(error.message, error.code) };
    }
    updatedProfile = data
      ? parseUserRow((Array.isArray(data) ? data[0] : data) as Record<string, unknown>)
      : { ...user, phone: cleanPhone };
  }

  try {
    await supabase
      .from('residents')
      .update({
        name: updatedProfile.name,
        block: updatedProfile.address,
        phone: updatedProfile.phone,
      })
      .eq('id', 'res_' + cleanPhone);
  } catch (err) {
    console.error('Supabase residents sync error on profile update:', err);
  }

  return { user: updatedProfile, error: null };
}

export async function logoutAccount(): Promise<void> {
  const token = fallbackMemoryToken;
  fallbackMemoryToken = null;

  try {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    if (res.ok) return;
  } catch {
    // Fall through to direct RPC logout if /api route is unavailable
  }

  if (token) {
    try {
      await supabase.rpc('logout_resident_session', { p_token: token });
    } catch (err) {
      console.error('Logout RPC error:', err);
    }
  }
}
