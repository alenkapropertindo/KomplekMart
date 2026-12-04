import {
  clearSessionCookie,
  decodeSessionParts,
  parseCookies,
  SESSION_COOKIE_NAME,
  supabase,
  verifyCsrf,
  verifyHmac,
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

  const cookies = parseCookies(req);
  const rawCookie = cookies[SESSION_COOKIE_NAME];
  clearSessionCookie(res);

  if (rawCookie) {
    const decoded = decodeSessionParts(rawCookie);
    if (decoded && verifyHmac(decoded.encoded, decoded.sig)) {
      try {
        await supabase.rpc('logout_resident_session', { p_token: decoded.payload.t });
      } catch (err) {
        console.error('Logout RPC error:', err);
      }
    }
  }

  res.status(200).json({ ok: true });
}
