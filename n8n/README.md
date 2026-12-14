# Workflows de n8n

Los seis archivos de `workflows/` son exportaciones para n8n 3.4.5 o posterior. Se mantienen inactivos al importarse: configura las credenciales y variables, revisa cada flujo y actívalo desde n8n cuando esté listo.

## Configuración

Configura estas variables en la instancia n8n:

- `API_BASE_URL`: URL del backend, por ejemplo `https://api.example.cr`.
- `N8N_SERVICE_TOKEN`: secreto aleatorio de al menos 32 caracteres, compartido con el backend. Su acceso se limita a los endpoints usados por estos workflows; no es un JWT de usuario y no tiene expiración automática. Rótalo periódicamente y si se filtra.
- `N8N_LEY8968_WEBHOOK_URL`: URL de producción del webhook del workflow 3 (`/webhook/ley8968-deletion-hook`).
- `N8N_LEY8968_WEBHOOK_SECRET`: secreto aleatorio exclusivo del emisor de recibos Ley 8968. Configúralo en la credencial Header Auth del webhook con el encabezado `X-N8N-Webhook-Token`.
- `PET_POLICY_FALLBACK_EMAIL`: buzón interno para eventos de locales sin propietario verificado con correo registrado.
- `ALERT_RECIPIENTS_EMAIL`: destinatario de alertas climáticas críticas.
- `SECURITY_OFFICER_EMAIL`: destinatario del resumen de incidentes de seguridad y alertas de integridad.
- `ADMIN_REVIEW_EMAIL`: destinatario de revisiones pendientes del catálogo de locales.
- `GOOGLE_SHEET_PET_AUDIT_ID`, `GOOGLE_SHEET_TELEMETRY_ID`, `GOOGLE_SHEET_PRODHAB_ID`: identificadores de hojas de cálculo.
- `GOOGLE_DRIVE_REPORTS_FOLDER_ID`, `GOOGLE_DRIVE_PRODHAB_FOLDER_ID`: identificadores de carpetas de Drive.

Asocia credenciales de Google Calendar, Gmail, Google Sheets, Google Drive y Google Gemini a los nodos importados. Configura credenciales HTTP Header Auth para los webhooks protegidos de los flujos 1 y 3; el emisor del webhook 3 es el backend al completar una baja si están configuradas las dos variables de Ley 8968. No pongas secretos en los JSON. Los nodos HTTP Request de backend usan `N8N_SERVICE_TOKEN` desde el entorno de n8n.

Los flujos usan la zona horaria `America/Costa_Rica`. El 1 se programa a las 08:00 cada día; el 2 se ejecuta cada seis horas.

## Flujos

### 1. Revisión de políticas Pet-Friendly

Archivo: [`workflows/01-pet-policy-expiring-alert.json`](./workflows/01-pet-policy-expiring-alert.json)

Emite eventos con `GET /api/admin/pet-automation/events`, lee la cola enriquecida con `GET /api/admin/pet-automation/review-queue` y propietarios con `GET /api/admin/place-owners`. Envía la notificación, registra el evento en Sheets y lo marca como atendido solo al completar el flujo. Los conflictos también se agendan en Calendar.

El webhook `POST /webhook/pet-policy-confirm` exige autenticación HTTP Header. El emisor debe enviar `place_id`, `access_status` (`allowed` o `not_allowed`), `idempotency_key` y `evidence_ref`. El flujo rechaza solicitudes incompletas y registra la confirmación en `POST /api/admin/pet-automation/confirmations`.

### 2. Boletín climático del GAM

Archivo: [`workflows/02-gam-daily-briefing-and-weather-sync.json`](./workflows/02-gam-daily-briefing-and-weather-sync.json)

Consulta confort térmico, calidad del aire y estado de feriados en paralelo. Combina las formas de respuesta reales del backend, registra el snapshot del agente `daily-briefing` en `/api/admin/agents/daily-briefing/run`, guarda el histórico en Sheets y archiva el boletín en Drive. Gmail solo recibe una alerta cuando la severidad calculada es crítica. El flujo no procesa la cola global de notificaciones.

### 3. Acta de auditoría de baja de datos

Archivo: [`workflows/03-ley8968-data-deletion-and-sos-monitor.json`](./workflows/03-ley8968-data-deletion-and-sos-monitor.json)

Recibe un comprobante de baja completada mediante un webhook autenticado, valida que incluya `request_id`, `status: completed`, `deleted_or_anonymized`, `retained_legal_summary` y `processed_at`, y verifica `GET /api/audit/verify-chain`. Si la cadena es válida, crea el acta en Drive y registra el expediente en Sheets; si no, envía una alerta al oficial de seguridad. El flujo no transporta correos ni otros datos personales a Gemini, Drive o Sheets. El backend ya envía el comprobante de baja al titular.

Al completar `/api/auth/delete-account`, el backend envía un recibo sin PII al webhook si `N8N_LEY8968_WEBHOOK_URL` y `N8N_LEY8968_WEBHOOK_SECRET` están configuradas. La baja permanece completada aunque n8n no esté disponible; la respuesta indica `automation_receipt.sent` para poder observar el resultado. Activa el workflow en n8n después de importar y asociar sus credenciales.


### 4. Resumen de revisión de locales

Archivo: [`workflows/04-admin-place-review-digest.json`](./workflows/04-admin-place-review-digest.json)

Cada día consulta correcciones pendientes y posibles duplicados, y envía un resumen a `ADMIN_REVIEW_EMAIL`. No aplica correcciones ni combina establecimientos; la decisión queda en manos del equipo.

### 5. Resumen de incidentes de seguridad

Archivo: [`workflows/05-security-incident-digest.json`](./workflows/05-security-incident-digest.json)

Cada día consulta incidentes con estado `pendiente` y envía a `SECURITY_OFFICER_EMAIL` un resumen sin correos, IP ni otros datos personales. No modifica su estado. Los incidentes seguirán apareciendo en los resúmenes diarios hasta que el equipo los revise desde el panel.

### 6. Keep-alive de Render (evita el arranque en frío)

Archivo: [`workflows/06-render-keepalive.json`](./workflows/06-render-keepalive.json)

Ejecuta `GET /api/health` cada 10 minutos para evitar que el servicio gratuito de Render entre en reposo tras ~15 minutos sin tráfico. No requiere credenciales ni secretos adicionales.
