-- Protect private application data from direct client roles while preserving
-- the server-side service_role access used by the Express API.
CREATE TABLE IF NOT EXISTS app_private.rag_documents (
    id VARCHAR(100) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'general',
    source_type VARCHAR(40) NOT NULL DEFAULT 'admin_upload',
    source_ref VARCHAR(500) NULL,
    tags TEXT NULL,
    content TEXT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_private.revoked_tokens (
    jti VARCHAR(128) PRIMARY KEY,
    expires_at TIMESTAMP NULL,
    revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_private.revoked_user_access (
    user_id VARCHAR(64) PRIMARY KEY,
    revoked_before_ms BIGINT NOT NULL,
    revoked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE app_private.game_reward_daily_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS game_reward_daily_claims_backend_access ON app_private.game_reward_daily_claims;
CREATE POLICY game_reward_daily_claims_backend_access
    ON app_private.game_reward_daily_claims
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.game_reward_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS game_reward_ledger_backend_access ON app_private.game_reward_ledger;
CREATE POLICY game_reward_ledger_backend_access
    ON app_private.game_reward_ledger
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.game_reward_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS game_reward_transactions_backend_access ON app_private.game_reward_transactions;
CREATE POLICY game_reward_transactions_backend_access
    ON app_private.game_reward_transactions
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.game_reward_unlocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS game_reward_unlocks_backend_access ON app_private.game_reward_unlocks;
CREATE POLICY game_reward_unlocks_backend_access
    ON app_private.game_reward_unlocks
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.guest_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS guest_preferences_backend_access ON app_private.guest_preferences;
CREATE POLICY guest_preferences_backend_access
    ON app_private.guest_preferences
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.place_corrections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS place_corrections_backend_access ON app_private.place_corrections;
CREATE POLICY place_corrections_backend_access
    ON app_private.place_corrections
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.plan_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS plan_history_backend_access ON app_private.plan_history;
CREATE POLICY plan_history_backend_access
    ON app_private.plan_history
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.rag_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rag_documents_backend_access ON app_private.rag_documents;
CREATE POLICY rag_documents_backend_access
    ON app_private.rag_documents
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.revoked_tokens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS revoked_tokens_backend_access ON app_private.revoked_tokens;
CREATE POLICY revoked_tokens_backend_access
    ON app_private.revoked_tokens
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE app_private.revoked_user_access ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS revoked_user_access_backend_access ON app_private.revoked_user_access;
CREATE POLICY revoked_user_access_backend_access
    ON app_private.revoked_user_access
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);
