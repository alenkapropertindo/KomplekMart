import { resolveSession } from '../_auth.js';
import type { ApiRequest, ApiResponse } from '../_auth.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  res.setHeader('Cache-Control', 'no-store');
  const session = await resolveSession(req, res);
  if (!session) {
    res.status(200).json({ user: null });
    return;
  }
  res.status(200).json({ user: session.user });
}
