# 04 — Migraciones SQL (`001`–`027`), Base de Datos Dual y Suite de 183 Pruebas

## 1. Adaptador de Base de Datos Dual e Idempotente (`database.js`)

Ubicación: `backend/src/shared/config/database.js`

El backend soporta dos motores de base de datos con una interfaz SQL unificada (`query`, `execute`, `withTransaction`):

1. **Supabase PostgreSQL en la Nube (`DB_CLIENT=pg`)**:
   - Conectado al esquema privado **`app_private`** (`search_path = app_private, public`) mediante `SUPABASE_DB_URL`.
   - Cuenta con **29 tablas** activas verificadas en vivo.
2. **SQLite Nativo en Memoria (`node:sqlite`, `:memory:`)**:
   - Utilizado automáticamente cuando `NODE_ENV=test` para que las 183 pruebas de integración corran en segundos sin requerir red externa ni contaminar datos de producción.
   - `runMigrations()` ejecuta sentencia por sentencia y maneja de forma idempotente `ALTER TABLE ... ADD COLUMN` cuando una columna ya existe en SQLite (`duplicate column name`).

---

## 2. Nuevas Migraciones SQL Implementadas

### Migración `008-pet-verification-evidence.sql`
- **`place_pet_evidence`**:
  - Almacena cada evidencia de política Pet-Friendly por establecimiento (`id`, `place_id`, `source_type`, `access_status`, `conditions_json`, `evidence_ref`, `verified_by`, `status`, `checked_at`, `expires_at`).
- **`automation_events`**:
  - Cola persistente e idempotente (`dedupe_key UNIQUE`) de eventos para **n8n** y auditoría de vigencia (`event_type`, `place_id`, `status`, `payload_json`).

### Migración `009-multisource-places-architecture.sql`
- **`place_external_links`**:
  - Resolución determinista de identidad entre `place_id` interno y proveedores externos (`provider`, `external_id`, `shared_origin`, `match_status` en `'linked' | 'ambiguous' | 'rejected'`).
  - Índice único `(provider, external_id)` para impedir que un mismo ID externo se asigne por error a dos sucursales.
- **`place_photos` (estructura base)**:
  - Catálogo de fotografías asociadas a un `place_id` concreto con atribución obligatoria (`provider`, `photo_url`, `author`, `source_page_url`, `license`, `is_cover`, `approval_status`, `approved_by`, `reviewed_at`).

### Migración `010-place-photos-storage-pipeline.sql`
- **Extensión de `place_photos` para Supabase Storage**:
  - Añade columnas `branch_label`, `attribution_text`, `license_url`, `attribution_requirements`, `captured_at`, `photo_type` (`fachada`, `interior`, `terraza`, `plato`, `otro`), `content_hash` (`SHA-256`), `storage_bucket`, `storage_path`, `mime_type`, `byte_size`, `width`, `height`, `exif_stripped` y `alt_text`.
  - Crea el índice único `idx_place_photos_place_content_hash` sobre `(place_id, content_hash)` para deduplicación binaria automática.
- **`photo_import_batches`**:
  - Registro auditable de lotes de importación (`id`, `status`, `source_manifest`, `base_dir`, `total_items`, `imported_count`, `skipped_count`, `pending_count`, `failed_count`, `last_processed_index`, `processed_keys_json`, `report_json`).

### Migraciones Posteriores (`011`–`027`)
- **`011`–`015`**: bóvedas de usuario (`user_vaults`), roles/gobernanza/recuperación de contraseña (`password_reset_tokens`) y recompensas/logros del minijuego (`game_rewards`, `game_reward_transactions`, `game_reward_unlocks`).
- **`016`–`022`**: aislamiento del esquema `app_private` con RLS, propietarios de locales (`place_owners`), buckets compartidos de rate-limit IA, reportes de barreras de accesibilidad y tabla `rag_documents`.
- **`023`–`027`**: incidencias urbanas (`urban_incidents` e índices), incidentes de seguridad (`security_incidents`) y **`027-fix-plans-postgres-constraints.postgres.sql`** (compatibilidad PostgreSQL de `plan_guests.guest_name` y restricciones de planes grupales).

---

## 3. Suite de 183 Pruebas Automatizadas (`backend/test/`)

Todas las pruebas se ejecutan con el runner nativo de Node.js (`npm --prefix backend test`) y se validan en CI (`.github/workflows/backend-postgres.yml`) junto con `npm run db:postgres:smoke` sobre PostgreSQL 16:

| Área / Cobertura | Estado |
| :--- | :---: |
| Seguridad OWASP, RBAC, Auth/JWT, Google Sign-In, Ley 8968 y Firewall SQL | ✅ |
| Suite Enterprise (observabilidad, transacciones ACID, webhooks HMAC, finanzas BCCR, clima, SINPE, Brevo API v3, Outbox) | ✅ |
| Motor RAG Híbrido, Copiloto Admin DeepSeek (`Human-in-the-Loop`), 8 Agentes IA y 5 Escáneres IA multi-idioma (`pet-smart-scanners.test.js`) | ✅ |
| Catálogo multi-fuente, políticas pet-friendly, videos de cuidado animal y pipeline de fotografías sin EXIF | ✅ |
| **Total actual (`npm --prefix backend test`)** | **183 aprobadas / 0 fallos** |
