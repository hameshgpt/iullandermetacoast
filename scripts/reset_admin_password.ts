import { pool } from '../lib/db/pool.ts';
import bcrypt from 'bcryptjs';

async function reset() {
    const hash = await bcrypt.hash('Metacoast123!', 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2', [hash, 'admin@metacoastinsurance.com']);
    console.log('Password reset successfully!');
    process.exit(0);
}
reset();
