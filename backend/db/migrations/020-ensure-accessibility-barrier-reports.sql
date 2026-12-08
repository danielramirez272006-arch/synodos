-- Garantiza la tabla de reportes en bases donde un migrador anterior registro
-- una migracion fallida como aplicada.
CREATE TABLE IF NOT EXISTS accessibility_barrier_reports (
    id VARCHAR(64) PRIMARY KEY,
    place_id VARCHAR(64),
    reporter_user_id VARCHAR(64),
    lat DECIMAL(10, 7) NOT NULL,
    lng DECIMAL(10, 7) NOT NULL,
    barrier_type VARCHAR(64) NOT NULL,
    description TEXT NOT NULL,
    photo_url TEXT,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    reviewed_by VARCHAR(64),
    reviewed_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
