import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createClient } from '@supabase/supabase-js';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
}

export interface ApiResponse extends ServerResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kytgqotbdihhhjaoawgb.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY || 'sb_publishable_p-vLP9OCwqj164tlLUliaA_xN29SccV';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const SESSION_COOKIE_NAME = 'km_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

export const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300';

export interface SessionUser {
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

export function normalizePhone(phone: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('62') && digits.length > 9) {
    return '0' + digits.slice(2);
  }
  return digits;
}

export function parseUserRow(row: Record<string, unknown>): SessionUser {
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

export function decodeSessionParts(rawCookie: string): {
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

export function verifyHmac(encoded: string, sig: string): boolean {
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function parseCookies(req: ApiRequest): Record<string, string> {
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

export function setSessionCookie(res: ApiResponse, sessionToken: string, user: SessionUser): void {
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
  res.setHeader('Set-Cookie', cookieStr);
}

export function clearSessionCookie(res: ApiResponse): void {
  const cookieStr = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ].join('; ');
  res.setHeader('Set-Cookie', cookieStr);
}

function getHeader(req: ApiRequest, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] || '';
  return val || '';
}

export function verifyCsrf(req: ApiRequest): boolean {
  const origin = getHeader(req, 'origin');
  const forwardedHost = getHeader(req, 'x-forwarded-host');
  const hostHeader = (forwardedHost || getHeader(req, 'host')).split(',')[0].trim();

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

  return getHeader(req, 'x-requested-with') === 'XMLHttpRequest';
}

export function mapRpcAuthError(message: string, code?: string): string {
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

export async function readJsonBody(req: ApiRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function resolveSession(
  req: ApiRequest,
  res: ApiResponse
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

  try {
    const { data, error } = await supabase.rpc('get_resident_session', {
      p_token: decoded.payload.t,
    });

    if (!error && data) {
      const payload = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
      const userObj =
        payload && typeof payload === 'object' && 'user' in payload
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
        error.code === 'PGRST202' || lower.includes('could not find the function');

      if (!missingRpc) {
        clearSessionCookie(res);
        return null;
      }
    }
  } catch {
    // Fall back to HMAC verification below
  }

  if (!hmacValid) {
    clearSessionCookie(res);
    return null;
  }

  return { token: decoded.payload.t, user: decoded.payload.u };
}
