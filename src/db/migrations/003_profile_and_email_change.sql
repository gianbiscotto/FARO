-- Estensione tabella users per preferenze profilo e audit cancellazione (US-03)
ALTER TABLE users 
    ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(5) NOT NULL DEFAULT 'it',
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE NULL;

-- Aggiornamento del vincolo check su status per supportare 'deleted'
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_status;
ALTER TABLE users ADD CONSTRAINT chk_users_status 
    CHECK (status IN ('pending_verification', 'active', 'suspended', 'deleted'));

-- Aggiornamento del vincolo su credenziali per consentire password_hash e google_id NULL su utenti eliminati (GDPR)
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_credentials;
ALTER TABLE users ADD CONSTRAINT chk_users_credentials CHECK (
    status = 'deleted' OR
    (auth_provider = 'local' AND password_hash IS NOT NULL) OR
    (auth_provider = 'google' AND google_id IS NOT NULL)
);

-- Vincolo check su preferred_language
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_preferred_language;
ALTER TABLE users ADD CONSTRAINT chk_users_preferred_language 
    CHECK (preferred_language IN ('it', 'en', 'de'));

-- Tabella per richieste di cambio email (AC-US03-04)
CREATE TABLE IF NOT EXISTS email_change_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    new_email VARCHAR(255) NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_email_change_token_hash UNIQUE (token_hash)
);

-- Indici di ricerca ed efficienza lookup
CREATE INDEX IF NOT EXISTS idx_email_change_user ON email_change_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_email_change_lookup 
    ON email_change_requests (token_hash, expires_at) 
    WHERE consumed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_email_change_new_email_lower 
    ON email_change_requests (LOWER(new_email)) 
    WHERE consumed_at IS NULL;
