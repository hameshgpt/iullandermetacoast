import crypto from 'crypto';

function getEncryptionKey(): string {
    const isProduction = process.env.NODE_ENV === 'production';
    const fallbackKey = !isProduction ? '01234567890123456789012345678901' : undefined;
    const key = process.env.ENCRYPTION_KEY || fallbackKey;
    if (!key) throw new Error('ENCRYPTION_KEY must be defined in the production environment.');
    return key as string;
}

const ALGORITHM = 'aes-256-gcm';

export function encryptString(text: string): string {
    const iv = crypto.randomBytes(12);
    const ENCRYPTION_KEY = getEncryptionKey();
    const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    
    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

export function decryptString(encryptedText: string): string {
    const [ivHex, authTagHex, contentHex] = encryptedText.split(':');
    if (!ivHex || !authTagHex || !contentHex) throw new Error('Invalid encrypted payload structure');

    const ENCRYPTION_KEY = getEncryptionKey();
    const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    
    let decrypted = decipher.update(contentHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
}
