import { supabase } from './supabase';
import { UserProfile, UserRole } from '../types';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300';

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

export async function restoreAuthSession(): Promise<UserProfile | null> {
  try {
    const res = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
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

    const data = (await res.json()) as { user?: Record<string, unknown>; error?: string };
    if (!res.ok || !data.user) {
      return {
        user: null,
        error: data?.error || 'Nama atau nomor telepon tidak ditemukan.',
      };
    }

    return { user: parseUserRow(data.user), error: null };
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

  let profile: UserProfile;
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

    const data = (await res.json()) as { user?: Record<string, unknown>; error?: string };
    if (!res.ok || !data.user) {
      return {
        user: null,
        error: data?.error || 'Gagal mendaftarkan akun. Silakan coba lagi.',
      };
    }

    profile = parseUserRow(data.user);
  } catch {
    return {
      user: null,
      error: 'Gagal terhubung ke server. Pastikan koneksi internet aktif.',
    };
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

    const data = (await res.json()) as { user?: Record<string, unknown>; error?: string };
    if (!res.ok || !data.user) {
      return {
        user: null,
        error: data?.error || 'Sesi tidak ditemukan. Silakan masuk ulang.',
      };
    }

    const updatedProfile = parseUserRow(data.user);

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
  } catch {
    return {
      user: null,
      error: 'Gagal memperbarui profil. Pastikan koneksi internet aktif.',
    };
  }
}

export async function logoutAccount(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
  } catch (err) {
    console.error('Logout request error:', err);
  }
}
