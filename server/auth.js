import crypto from 'crypto';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function getSecret() {
  return process.env.SESSION_SECRET || 'sana-numachi-local-secret-change-me';
}

export function getAdminPassword() {
  return process.env.ADMIN_PASSWORD || 'sana2026';
}

export function isDefaultPasswordActive() {
  return getAdminPassword() === 'sana2026';
}

export function verifyPassword(input) {
  const expected = Buffer.from(getAdminPassword(), 'utf8');
  const provided = Buffer.from(String(input || ''), 'utf8');
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}

function sign(payloadB64) {
  return crypto.createHmac('sha256', getSecret()).update(payloadB64).digest('base64url');
}

export function createSessionToken() {
  const payload = {
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${payloadB64}.${sign(payloadB64)}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  const expectedSig = sign(payloadB64);

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    return payload.role === 'admin' && Number(payload.exp) > Date.now();
  } catch {
    return false;
  }
}

export function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!verifySessionToken(token)) {
    return res.status(401).json({ error: 'Sesión expirada o no autorizada' });
  }
  return next();
}
