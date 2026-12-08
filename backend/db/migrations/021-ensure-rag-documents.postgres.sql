-- Reparacion para bases donde la migracion 016 se registro antes de completar
-- la creacion de rag_documents y sus politicas RLS.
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

ALTER TABLE app_private.rag_documents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rag_documents_backend_access ON app_private.rag_documents;
CREATE POLICY rag_documents_backend_access
    ON app_private.rag_documents
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);
