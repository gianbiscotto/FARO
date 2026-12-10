-- Estensione tabella users per supporto tracciamento accessi e revoca token JWT
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE NULL,
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP WITH TIME ZONE NULL;

-- Indice per ottimizzare la ricerca per email in fase di login
CREATE INDEX IF NOT EXISTS idx_users_login_lookup ON users (LOWER(email), status);

-- Tabella di Audit Log per accessi e tentativi falliti (RNF13)
CREATE TABLE IF NOT EXISTS auth_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL,
    event_type VARCHAR(50) NOT NULL, -- 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'PASSWORD_CHANGED'
    ip_address VARCHAR(45) NOT NULL,
    user_agent TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_lookup ON auth_audit_logs (email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_ip ON auth_audit_logs (ip_address, created_at DESC);
