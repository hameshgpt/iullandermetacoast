import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';

const secretKey = process.env.JWT_SECRET || 'mcf-fallback-secure-secret-key-prod-0123';
const key = new TextEncoder().encode(secretKey);

export async function encrypt(payload: any) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('1d') // Strict expiration strategy
    .sign(key);
}

export async function decrypt(input: string): Promise<any> {
    const { payload } = await jwtVerify(input, key, { algorithms: ['HS256'] });
    return payload;
}

export async function getSessionCookie() {
    const session = cookies().get('app_session')?.value;
    if (!session) return null;
    return await decrypt(session).catch(() => null);
}

export async function setSessionCookie(payload: { sub: string, role: string, session_version: number }) {
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const session = await encrypt(payload);
    
    // Strict HTTP-Only, Secure, Lax cookie pattern for CRM ops execution natively
    cookies().set('app_session', session, {
        expires,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/'
    });
}

export function clearSessionCookie() {
    cookies().delete('app_session');
}
