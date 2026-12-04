import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kytgqotbdihhhjaoawgb.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || 'sb_publishable_p-vLP9OCwqj164tlLUliaA_xN29SccV';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SESSION_COOKIE_NAME = 'km_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days (matches user_sessions.expires_at)
const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300';

interface SessionUser {
  id: string;
  name: string;
  phone: string;
  address: string;
  avatar: string;
  role: 'customer' | 'manager';
}

interface SignedSessionPayload {
  t: string;
  u: SessionUser;
  exp: number;
}

function normalizePhone(phone: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('62') && digits.length > 9) {
    return '0' + digits.slice(2);
  }
  return digits;
}

function parseUserRow(row: Record<string, unknown>): SessionUser {
  return {
    id: String(row.id || ''),
    name: String(row.name || 'Warga Kompleks'),
    phone: String(row.phone || ''),
    address: String(row.address || ''),
    avatar: String(row.avatar || DEFAULT_AVATAR),
    role: row.role === 'manager' ? 'manager' : 'customer',
  };
}

function signSessionCookie(payload: SignedSessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function decodeSessionParts(rawCookie: string): {
  encoded: string;
  sig: string;
  payload: SignedSessionPayload;
} | null {
  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = rawCookie.slice(0, dotIdx);
  const sig = rawCookie.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const json = Buffer.from(encoded, 'base64url').toString('utf8');
    const parsed = JSON.parse(json) as SignedSessionPayload;
    if (!parsed || typeof parsed.t !== 'string' || !parsed.u || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return { encoded, sig, payload: parsed };
  } catch {
    return null;
  }
}

function verifyHmac(encoded: string, sig: string): boolean {
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function setSessionCookie(res: Response, sessionToken: string, user: SessionUser): void {
  const value = signSessionCookie({
    t: sessionToken,
    u: user,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  });
  const cookieStr = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.append('Set-Cookie', cookieStr);
}

function clearSessionCookie(res: Response): void {
  const cookieStr = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.append('Set-Cookie', cookieStr);
}

function verifyCsrf(req: Request): boolean {
  const origin = req.get('origin');
  const forwardedHost = req.get('x-forwarded-host');
  const hostHeader = (forwardedHost || req.get('host') || '').split(',')[0].trim();

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (!hostHeader || originHost !== hostHeader) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return req.get('x-requested-with') === 'XMLHttpRequest';
}

function mapRpcAuthError(message: string, code?: string): string {
  const lower = String(message || '').toLowerCase();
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

async function resolveSession(
  req: Request,
  res: Response
): Promise<{ token: string; user: SessionUser } | null> {
  const cookies = parseCookies(req);
  const rawCookie = cookies[SESSION_COOKIE_NAME];
  if (!rawCookie) return null;

  const decoded = decodeSessionParts(rawCookie);
  if (!decoded) {
    clearSessionCookie(res);
    return null;
  }

  const hmacValid = verifyHmac(decoded.encoded, decoded.sig);

  // Verify against Supabase user_sessions via get_resident_session when available
  try {
    const { data, error } = await supabase.rpc('get_resident_session', {
      p_token: decoded.payload.t,
    });

    if (!error && data) {
      const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
      const userObj = payload && typeof payload === 'object' && 'user' in payload
        ? (payload.user as Record<string, unknown>)
        : payload;
      if (userObj) {
        const freshUser = parseUserRow(userObj);
        if (!hmacValid) {
          setSessionCookie(res, decoded.payload.t, freshUser);
        }
        return { token: decoded.payload.t, user: freshUser };
      }
    }

    if (error) {
      const lower = String(error.message || '').toLowerCase();
      const missingRpc =
        error.code === 'PGRST202' ||
        lower.includes('could not find the function');

      if (!missingRpc) {
        clearSessionCookie(res);
        return null;
      }
    }
  } catch {
    // Fall back to HMAC verification below if RPC check is unavailable
  }

  if (!hmacValid) {
    clearSessionCookie(res);
    return null;
  }

  return { token: decoded.payload.t, user: decoded.payload.u };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/auth/session', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = await resolveSession(req, res);
    if (!session) {
      res.json({ user: null });
      return;
    }
    res.json({ user: session.user });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      res.status(403).json({ error: 'Permintaan tidak valid.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(typeof req.body?.phone === 'string' ? req.body.phone : '');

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
    res.json({ user: profile });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      res.status(403).json({ error: 'Permintaan tidak valid.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(typeof req.body?.phone === 'string' ? req.body.phone : '');
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';

    if (!name || !phone || !address) {
      res.status(400).json({ error: 'Nama lengkap, nomor telepon, dan alamat wajib diisi.' });
      return;
    }
    if (phone.length < 8) {
      res.status(400).json({ error: 'Nomor telepon tidak valid. Masukkan minimal 8 digit angka.' });
      return;
    }

    const { data, error } = await supabase.rpc('register_resident_account', {
      p_name: name,
      p_phone: phone,
      p_address: address,
      p_avatar: DEFAULT_AVATAR,
    });

    if (error) {
      res.status(400).json({ error: mapRpcAuthError(error.message, error.code) });
      return;
    }

    const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
    if (!payload || !payload.user || !payload.session_token) {
      res.status(400).json({ error: 'Gagal mendaftarkan akun. Silakan coba lagi.' });
      return;
    }

    const profile = parseUserRow(payload.user as Record<string, unknown>);
    setSessionCookie(res, String(payload.session_token), profile);
    res.json({ user: profile });
  });

  app.post('/api/auth/profile', async (req: Request, res: Response) => {
    if (!verifyCsrf(req)) {
      res.status(403).json({ error: 'Permintaan tidak valid.' });
      return;
    }

    const session = await resolveSession(req, res);
    if (!session) {
      res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk ulang.' });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = normalizePhone(typeof req.body?.phone === 'string' ? req.body.phone : '');
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';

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
    res.json({ user: updatedProfile });
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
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

    res.json({ ok: true });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    app.get('/dev-sw.js', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      client.navigate(client.url);
    }
  })());
});
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
