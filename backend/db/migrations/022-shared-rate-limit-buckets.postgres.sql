-- Buckets compartidos entre instancias para autenticacion y otras cuotas API.
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
    bucket_key VARCHAR(128) PRIMARY KEY,
    request_count INTEGER NOT NULL DEFAULT 0,
    reset_at BIGINT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_reset_at
    ON rate_limit_buckets(reset_at);

-- La tabla antigua puede faltar en bases donde una migracion previa se registro de forma incompleta.
CREATE TABLE IF NOT EXISTS ai_rate_limit_buckets (
    bucket_key VARCHAR(80) PRIMARY KEY,
    request_count INTEGER NOT NULL DEFAULT 0,
    reset_at BIGINT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Conserva las cuotas activas de IA guardadas por la migracion 018.
INSERT INTO rate_limit_buckets (bucket_key, request_count, reset_at, updated_at)
SELECT bucket_key, request_count, reset_at, updated_at
FROM ai_rate_limit_buckets
ON CONFLICT (bucket_key) DO NOTHING;
