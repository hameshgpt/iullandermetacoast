-- Add login_status tracking to users table
-- Values: NO_LOGIN (reporting identity only), INVITE_PENDING (invited, not yet accepted), ACTIVE (login enabled)
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_status TEXT NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by_user_id UUID REFERENCES users(id);

-- Backfill placeholder agents as NO_LOGIN
UPDATE users SET login_status = 'NO_LOGIN' WHERE email LIKE '%@placeholder.local';
