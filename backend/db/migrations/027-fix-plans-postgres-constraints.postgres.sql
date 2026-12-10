-- Migración 027: Compatibilidad PostgreSQL en tablas de Planes Grupales (plan_guests y plan_proposals)
-- Garantiza columnas compatibles y elimina restricciones NOT NULL heredadas de esquemas antiguos
-- para que funcione tanto en Supabase como en bases PostgreSQL limpias de CI.

ALTER TABLE app_private.plan_guests ADD COLUMN IF NOT EXISTS guest_name VARCHAR(120);
ALTER TABLE app_private.plan_guests ALTER COLUMN guest_name DROP NOT NULL;
UPDATE app_private.plan_guests SET name = COALESCE(name, guest_name), guest_name = COALESCE(guest_name, name, 'Invitado') WHERE name IS NULL OR guest_name IS NULL;

ALTER TABLE app_private.plan_proposals ADD COLUMN IF NOT EXISTS base_revision INTEGER;
ALTER TABLE app_private.plan_proposals ALTER COLUMN base_revision DROP NOT NULL;

ALTER TABLE app_private.plan_proposals ADD COLUMN IF NOT EXISTS suggested_changes JSONB;
ALTER TABLE app_private.plan_proposals ALTER COLUMN suggested_changes DROP NOT NULL;
