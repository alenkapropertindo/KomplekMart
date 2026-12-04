import {
  clearSessionCookie,
  mapRpcAuthError,
  normalizePhone,
  parseUserRow,
  readJsonBody,
  resolveSession,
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

  const session = await resolveSession(req, res);
  if (!session) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk ulang.' });
    return;
  }

  const body = await readJsonBody(req);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = normalizePhone(typeof body.phone === 'string' ? body.phone : '');
  const address = typeof body.address === 'string' ? body.address.trim() : '';

  if (!name || phone.length < 8 || !address) {
    res.status(400).json({ error: 'Nama, nomor WhatsApp, dan alamat wajib diisi dengan benar.' });
    return;
  }

  const { data, error } = await supabase.rpc('update_resident_profile', {
    p_token: session.token,
    p_name: name,
    p_phone: phone,
    p_address: address,
  });

  if (error) {
    if (String(error.message || '').toLowerCase().includes('invalid_session')) {
      clearSessionCookie(res);
    }
    res.status(400).json({ error: mapRpcAuthError(error.message, error.code) });
    return;
  }

  const updatedProfile = data
    ? parseUserRow((Array.isArray(data) ? data[0] : data) as Record<string, unknown>)
    : { ...session.user, name, phone, address };

  setSessionCookie(res, session.token, updatedProfile);
  res.status(200).json({ user: updatedProfile });
}
