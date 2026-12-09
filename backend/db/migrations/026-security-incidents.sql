-- 026-security-incidents.sql
-- Tabla formal para auditoría de incidentes e intentos de evasión de seguridad

CREATE TABLE IF NOT EXISTS security_incidents (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_name TEXT,
  user_email TEXT,
  user_role TEXT,
  attempt_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'HIGH',
  endpoint TEXT,
  ip_address TEXT,
  user_agent TEXT,
  details TEXT DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_security_incidents_created_at
  ON security_incidents (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_security_incidents_user_id
  ON security_incidents (user_id);

CREATE INDEX IF NOT EXISTS idx_security_incidents_status
  ON security_incidents (status);
