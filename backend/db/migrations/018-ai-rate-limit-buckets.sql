-- Compartir los límites de IA por IP entre instancias PostgreSQL.
CREATE TABLE IF NOT EXISTS ai_rate_limit_buckets (
    bucket_key VARCHAR(80) PRIMARY KEY,
    request_count INTEGER NOT NULL DEFAULT 0,
    reset_at BIGINT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_rate_limit_buckets_reset_at
    ON ai_rate_limit_buckets(reset_at);

CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_provider_created
    ON ai_chat_messages(provider, created_at);
