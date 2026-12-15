# 🐾 Synodos Pet OS — Plataforma Inteligente Pet-Friendly y Copiloto Urbano para Costa Rica

**Synodos Pet OS** es una plataforma fullstack diseñada para tutores de mascotas, comercios aliados y administración urbana en **Costa Rica** (con foco principal en la **Gran Área Metropolitana — GAM**: San José, Heredia, Alajuela y Cartago, más destinos nacionales).

Integra un backend empresarial en **Node.js + Express**, persistencia en **Supabase PostgreSQL** (`app_private` aislado de la API pública + RLS) con respaldo automático en **SQLite**, catálogo verificado de **681 restaurantes reales y 1,500 fotografías verificadas sin EXIF** en **Supabase Storage**, **Motor RAG Híbrido** para el Copiloto **Argos**, correo transaccional en vivo con **Brevo REST API v3**, inteligencia artificial dual (**Google Gemini 3.1 Flash Lite / Vision** para clientes y **DeepSeek AI** para administración), **Supabase Cron + Edge Function** para revisión automática 24/7 de políticas pet-friendly, **8 Agentes de IA con gobernanza**, flujos opcionales en **n8n** y despliegue unificado mediante **`render.yaml`**.

---

## 🏛️ Arquitectura del Sistema

```mermaid
graph TD
    FE["Frontend (React / Vite / Tailwind) :5173"] -->|REST JSON / JWT + HttpOnly Cookie| BE["Backend Express :4000"]
    BE -->|PostgreSQL Pooler| SB_DB["Supabase PostgreSQL (esquema privado app_private + RLS)"]
    BE -->|Buckets Privado y Público| SB_ST["Supabase Storage (1,500 Fotos Verificadas EXIF-Clean)"]
    BE -->|Copiloto Argos, RAG & Vision| GEM["Google Gemini 3.1 Flash Lite (Chat / Vision / Video)"]
    BE -->|Agentes Operativos & Admin| DS["DeepSeek AI (AutoTagger / Planes / Consenso)"]
    BE -->|Correo Transaccional + Plantilla V2| BREVO["Brevo REST API v3 (Recuperación & Bienvenida)"]
    SB_CRON["Supabase Cron (pg_cron 08:00 CR)"] -->|x-cron-secret + Vault| SB_EF["Supabase Edge Function (pet-policy-review-batch)"]
    SB_EF -->|RPCs service_role| SB_DB
    BE <-->|Confirmación Comercio & Alertas| N8N["n8n Workflows (01..06) + Google Workspace"]
    BE -.->|Fallback Offline / Tests| SQLITE["SQLite Integrado (:memory: / local)"]
```

### Estructura Principal del Proyecto
```text
sn/
├── backend/
│   ├── src/
│   │   ├── modules/           # Dominios: auth, places, rag, admin-control, vet-hub, voice-ai-concierge, notifications...
│   │   ├── autonomous-agents/ # Agentes autónomos (AutoTagger estricto, clima, consenso, frescura)
│   │   ├── controllers/       # Controladores HTTP (triaje visual, hub de 8 agentes)
│   │   ├── models/            # Modelos ORM seguros en 3FN y cifrado de columnas sensibles
│   │   ├── routes/            # Rutas con guardias RBAC, validación y rate limiting
│   │   └── shared/            # Config (DB, Supabase, Gemini, DeepSeek, Brevo), seguridad, auditoría y caché
│   ├── supabase/              # Esquema MVP, semillas, migraciones pg_cron y Edge Function
│   │   ├── functions/pet-policy-review-batch/index.ts
│   │   ├── migrations/20261127_pet_policy_review_cron.sql
│   │   └── schema/
│   └── test/                  # Pruebas automatizadas con node:test
├── frontend/                  # Aplicación web React + Vite (3 temas visuales, accesibilidad WCAG AAA, 10 idiomas)
├── n8n/workflows/             # Workflows 01..06 (automatizaciones + keep-alive de Render)
├── docs/                      # Contratos de API, arquitectura, matriz RBAC y diagramas ER
└── render.yaml                # Blueprint de despliegue unificado (API + SPA) en Render
```

---

## ✨ Módulos Principales

### 1. 🧠 Copiloto Argos + Motor RAG Híbrido (`/api/concierge/*` y `/api/rag/*`)
- **Recuperación Híbrida en Tiempo Real (`rag-service.js`):** Antes de responder, **Argos** combina guías verificadas en `app_private.rag_documents` (emergencias vet 24/7 en CR, Hospital UNA `2277-3600`, alimentos/plantas tóxicas, asfalto caliente GAM, etiqueta pet-friendly, Ley 7600 y Ley 8968) con los **681 restaurantes reales del catálogo**.
- **Estado Pet-Friendly Transparente:** Usa la reconciliación de evidencia de Supabase; cuando un local solo tiene sugerencias externas o una política vencida, indica explícitamente `«admisión por confirmar»` sin inventar políticas ni nombres de locales.
- **Importación Segura desde Google Drive (`POST /api/rag/import/gdrive`):** Permite a administradores sincronizar Google Docs públicos al índice RAG con validación estricta **Anti-SSRF**.

### 2. 🐾 Revisión Automática de Políticas Pet-Friendly 24/7 (`Supabase Cron` + `Edge Function`)
- **Programación en la Nube sin Servidores Extra:** El job `synodos_pet_policy_daily_review` (`pg_cron` + `pg_net`, 08:00 hora Costa Rica) invoca la Edge Function `pet-policy-review-batch` autenticada con secreto en **Supabase Vault** (`x-cron-secret` en tiempo constante).
- **Lote Diario con Rotación y Protección de Cuota:** Procesa un lote configurable (por defecto `10` locales/día) priorizando políticas vencidas, próximas a vencer y sin confirmar, con corte inmediato ante `HTTP 429` (`stopped_due_to_quota: true`) y presupuesto de tiempo sin activar facturación.
- **Solo Sugerencias + Verificación de Sucursal:** Comprueba sucursal por ID de proveedor o nombre + dirección/zona, aplica las reglas estrictas del etiquetador (descarta falsos positivos y registra rechazos explícitos), guarda hallazgos únicamente como sugerencias en `place_pet_evidence` (sin sobrescribir confirmaciones vigentes) y envía sugerencias o contradicciones a la bandeja administrativa (`GET /api/admin/pet-automation/review-queue`).

### 3. 🩺 Pre-Triaje Visual de Mascotas con Google Gemini Vision (`/api/pets/analyze-photo`)
- Evalúa de **1 a 3 fotografías** eliminando metadatos **EXIF/GPS (`APP1`)** por privacidad (Ley N.º 8968) antes de consultar `gemini-3.1-flash-lite` (con fallback a `gemini-3-flash-preview` y motor heurístico local).
- Cubre **10 áreas clínicas**, semáforo de urgencia (`leve`, `moderado`, `urgente`), temperatura estimada del asfalto en la GAM, clínicas veterinarias 24/7 cercanas con enlaces a **Waze / Google Maps** y seguimiento evolutivo (`/follow-up`).

### 4. 🗺️ Catálogo Verificado de 681 Restaurantes y 1,500 Fotografías Reales
- **Resolución DB-First (`supabase_database`):** 1,500 fotografías reales auditadas, deduplicadas por SHA-256, limpias de EXIF y con atribución/licencia verificada en `gotox-place-photos-public` (~265 MB), servidas con caché en memoria + `ETag` (`304 Not Modified`).
- **Pipeline de Moderación (`/api/admin/places/photos/*`):** Subida privada a `gotox-place-photos-private`, validación de *magic bytes* y dimensiones mínimas, y promoción controlada al bucket público tras aprobación administrativa.

### 5. ✉️ Correo Transaccional Real con Brevo API v3 (`email-client.js`)
- Envío nativo vía `POST https://api.brevo.com/v3/smtp/email` (sin dependencias pesadas y con respaldo local automático si no hay `BREVO_API_KEY`), con trazas de envío/fallo (`[Email]`) enmascaradas y alertas periódicas de cola en `EmailWorker`.
- Integrado en **Recuperación de contraseña (`POST /api/auth/forgot-password`)** con entrega directa a Brevo en producción (y respaldo automático en `notification_outbox`), código alfanumérico `XXXX-XXXX` (sensible a mayúsculas, un solo token activo por usuario, bloqueo tras 5 intentos fallidos y rate limit por correo) y **Plantilla Visual V2** en Brevo (`BREVO_RESET_TEMPLATE_ID=1`, logo oficial, paleta Synodos y enlace directo `/acceso?reset_token=...`).
- Incluye correos HTML diseñados (con preheader para Gmail y branding oficial) para **Bienvenida** (registro normal y Google), **Alerta de creación/cambio de contraseña** y **Comprobante de eliminación de cuenta (Ley N.º 8968)**.

### 6. 🔐 Autenticación Google, Contraseña en 1 Paso, Seguridad Endurecida y Ley N.º 8968
- **Google Sign-In (`POST /api/auth/google` + `GET /api/auth/google/config`):** Verificación criptográfica **RS256 local** con Google JWKS (con respaldo `tokeninfo`), defensa **Anti-Replay**, validación de avatar `googleusercontent.com`, persistencia de `google_sub` y `has_local_password` en `app_private.user_vaults`, y botón animado en `Acceso.jsx`.
- **Contraseña en 1 paso y baja adaptativa:** `POST /api/auth/set-password` permite a usuarios de Google agregar una contraseña local desde `Perfil.jsx` sin clave previa; `POST /api/auth/delete-account` acepta `password`, `confirmEmail` o re-autenticación fuerte con `google_credential`.
- **Contraseñas `v2p$` (`HMAC-SHA256` Pepper + `bcrypt` factor 12):** Validador de fortaleza, bloqueo de claves filtradas y actualización transparente de hashes antiguos al iniciar sesión.
- **Sesiones y Esquema Privado:** Refresh tokens en cookie `HttpOnly; SameSite=Strict` (+ `Secure` en producción), revocación inmediata de JWT (`jti`), esquema `app_private` bloqueado ante `anon`/`authenticated` y RPCs exclusivas de `service_role`.
- **Defensas Activas OWASP:** Cabeceras CSP/COOP (`same-origin-allow-popups` para Google GIS), webhook de Supabase con secreto obligatorio en producción y comparación `timingSafeEqual`, Anti-SSRF, Anti-Prototype Pollution, Anti-Prompt Injection, Firewall SQL en ORM y cadena de bloques hash inmutable (`audit/verify-chain`).

### 7. 🧠 Copiloto Admin con DeepSeek Cloud (`Human-in-the-Loop`) y Hub de 8 Agentes
- **Consola IA Administrativa (`/api/admin/ai/context`, `/query`, `/execute-action`):** **DeepSeek Cloud** (`deepseek-chat` / `deepseek-reasoner`) recibe un snapshot operativo real de Supabase encapsulado en `<operational_data>` (anti-prompt-injection) y propone acciones dentro de una lista blanca de **6 operaciones seguras** que requieren confirmación humana explícita (`confirmed: true`) y quedan auditadas en `audit_trail`.
- **Panel Operativo en PostgreSQL:** Gráfico general multi-vista (`GET /api/admin/platform-overview` con Vista General, Operación & Roles, Locales GAM y Clima & Sensores), telemetría de aforo y ruido por local (`PATCH /api/admin/places/:id/telemetry`), despacho en vivo de Flota SOS GAM (`GET /api/admin/fleet`, `PATCH /api/admin/fleet/:id/dispatch`) e índices ambientales ampliados (`GET /api/weather/indices`).
- **8 Agentes de IA (`/api/agents`) con RBAC y redacción PII** en `ai_interaction_logs`: `bruno-concierge`, `video-analyzer`, `auto-tagger`, `propose-alternative`, `daily-briefing`, `lost-pet-matcher`, `invoice-extractor` y `report-consensus`.
- **6 Workflows opcionales en `n8n/workflows/`** para automatización de mascotas, resumen diario GAM, solicitudes de baja Ley 8968, revisión administrativa de comercios, alertas de seguridad y *keep-alive* de Render (`06-render-keepalive.json`). Se importan inactivos y se habilitan después de configurar credenciales; consulta [`n8n/README.md`](n8n/README.md).

### 8. 🚩 Reportes de incidencias urbanas (`/reportar-incidencia`)
- El envío requiere una cuenta registrada y una sesión activa. La ruta de frontend y `POST /api/incidents` exigen autenticación; cada reporte queda asociado a la cuenta que lo envía.
- Los reportes quedan pendientes para revisión administrativa y el endpoint limita los envíos por IP.

### 9. 🛠️ Suite de 5 Herramientas IA sin Chat, Minijuego ARGOS Runner y Multi-Idioma
- **5 Escáneres IA sin Chat (`/api/pets/scan-food`, `scan-vaccine`, `generate-plan`, `match-lost-pet`, `scan-receipt`):** Semáforo de alimentos, lector de carnet de vacunas con exportación `.ics` a calendario, generador de plan semanal, emparejador visual de mascotas perdidas y escáner de facturas veterinarias, más impresión de Pasaporte Digital PDF.
- **ARGOS Runner (`/minijuego`):** Minijuego arcade 100% offline con **12 jefes pixel-art**, modo *Nightmare*, cosméticos (sombreros y disfraces) ligados a la cuenta y recompensas de **Huellitas**.
- **Experiencia Visual, Accesibilidad WCAG 2.1 AAA & 10 Idiomas:** Avatar **3D WebGL de ARGOS** estilo Pixar interactivo, **3 temas visuales** (Claro en **Blanco Perla `#E2E2E2`**, Oscuro Obsidiana y Vino), suite de accesibilidad con perfiles en 1 clic, regla de lectura, filtros de daltonismo y sincronización en la nube (`GET/PATCH /api/auth/accessibility`), y soporte completo en **10 idiomas** (`es`, `en`, `pt`, `fr`, `de`, `it`, `ja`, `ko`, `zh`, `ru`) con **1,566 llaves `t()`** y **1,113 traducciones literales `tl()`** cargadas bajo demanda por idioma y validadas en CI (`frontend.yml`).

---

## 🚀 Inicio Rápido Local y Despliegue

### 1. Desarrollo Local (Backend + Frontend)
Copia [`backend/.env.example`](backend/.env.example) a `backend/.env` con tus credenciales y ejecuta desde la raíz:
```bash
npm run dev
```
- **Backend API:** `http://localhost:4000/api` (Swagger/OpenAPI en `http://localhost:4000/api/docs`)
- **Frontend Vite:** `http://localhost:5173`

### 2. Comandos Útiles (Backend y Frontend)
```bash
# Ejecutar las 183 pruebas automatizadas del backend
npm --prefix backend test

# Verificar paridad y cobertura de los 10 idiomas en el frontend
npm --prefix frontend run i18n:check

# Compilar el frontend para producción
npm --prefix frontend run build

# Verificar conexión y aplicar esquema en Supabase PostgreSQL
npm --prefix backend run db:supabase:check
npm --prefix backend run db:supabase:migrate

# Auditoría de seguridad de dependencias
npm --prefix backend run security:supply-chain
```

### 3. Despliegue en Producción (Render)
El repositorio incluye [`render.yaml`](render.yaml) para desplegar **Frontend compilado (`frontend/dist`) + API Express** en un único Web Service de Node.js (`>=20.0.0`) con `healthCheckPath: /api/health`. Configura en **Render → Environment** las variables documentadas en [`backend/.env.example`](backend/.env.example).

---

## 🧪 Pruebas automatizadas

Las pruebas del backend usan `node:test` (**183 pruebas pasando**) y se ejecutan con `npm --prefix backend test`. Cubren autenticación, API y OpenAPI, permisos, límites de solicitudes, IA y RAG, fotos, catálogo, reportes y flujos administrativos. La integración de PostgreSQL (**27 migraciones**) se valida por separado con `npm --prefix backend run db:postgres:smoke` y requiere `PG_TEST_URL`.
