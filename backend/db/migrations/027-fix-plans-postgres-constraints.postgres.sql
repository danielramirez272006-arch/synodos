-- Migración 027: Compatibilidad PostgreSQL en tablas de Planes Grupales (plan_guests y plan_proposals)
-- Elimina restricciones NOT NULL heredadas de columnas antiguas (guest_name, base_revision, suggested_changes)
-- que impedían unirse como invitado, votar opciones o registrar propuestas IA en producción.

UPDATE app_private.plan_guests
SET name = COALESCE(name, guest_name),
    guest_name = COALESCE(guest_name, name, 'Invitado')
WHERE name IS NULL OR guest_name IS NULL;

ALTER TABLE app_private.plan_guests
  ALTER COLUMN guest_name DROP NOT NULL;

ALTER TABLE app_private.plan_proposals
  ALTER COLUMN base_revision DROP NOT NULL;

ALTER TABLE app_private.plan_proposals
  ALTER COLUMN suggested_changes DROP NOT NULL;
