import {
  mapRpcAuthError,
  normalizePhone,
  parseUserRow,
  readJsonBody,
  setSessionCookie,
  supabase,
  verifyCsrf,
} from '../_auth.js';
import type { ApiRequest, ApiResponse } from '../_auth.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!verifyCsrf(req)) {
    res.status(403).json({ error: 'Permintaan tidak valid.' });
    return;
  }

  const body = await readJsonBody(req);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = normalizePhone(typeof body.phone === 'string' ? body.phone : '');

  if (!name || !phone) {
    res.status(400).json({ error: 'Nama lengkap dan nomor telepon wajib diisi.' });
    return;
  }
  if (phone.length < 8) {
    res.status(400).json({ error: 'Nomor telepon tidak valid. Masukkan minimal 8 digit angka.' });
    return;
  }

  const { data, error } = await supabase.rpc('login_resident_account', {
    p_name: name,
    p_phone: phone,
  });

  if (error) {
    res.status(401).json({ error: mapRpcAuthError(error.message, error.code) });
    return;
  }

  const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  if (!payload || !payload.user || !payload.session_token) {
    res.status(401).json({ error: 'Nama atau nomor telepon tidak ditemukan.' });
    return;
  }

  const profile = parseUserRow(payload.user as Record<string, unknown>);
  setSessionCookie(res, String(payload.session_token), profile);
  res.status(200).json({ user: profile });
}
