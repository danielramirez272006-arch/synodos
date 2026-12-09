# Anteproyecto Final Full Stack — Synodos / GoToX (Pet-OS)

**Programa:** Desarrollo Web Full Stack — FWD Costa Rica  
**Fecha de entrega:** 9 de diciembre de 2026  
**Versión del documento:** 2.0 (Entrega Final)  

---

## Portada

- **Nombre del Proyecto:** Synodos / GoToX (Pet-OS) — Plataforma Inteligente de Movilidad, Bienestar Animal y Ecosistema Pet-Friendly Urbano
- **Equipo / Autoría:** Luis Méndez Pozo & Daniel (Repositorio `proyecto-sn`, rama principal `main` / desarrollo `luis`)
- **Stack Tecnológico:** React + Vite (Frontend), Node.js + Express (Backend), PostgreSQL / Supabase (Base de Datos Relacional), Gemini / DeepSeek / Groq (Agentes IA), n8n (Automatización)
- **Institución:** FWD Costa Rica — Proyecto Final Full Stack (Noviembre–Diciembre 2026)

---

## Índice

1. [Introducción](#1-introducción)
2. [Desarrollo y Arquitectura del Sistema](#2-desarrollo-y-arquitectura-del-sistema)
3. [Objetivos](#3-objetivos)
4. [Requerimientos Funcionales y No Funcionales](#4-requerimientos-funcionales-y-no-funcionales)
5. [Historias de Usuario](#5-historias-de-usuario)
6. [Libro de Marca (Brandbook)](#6-libro-de-marca-brandbook)
7. [Cronograma de Trabajo (Hacia el 3 y 9 de Diciembre de 2026)](#7-cronograma-de-trabajo)
8. [Documentación de Agentes de IA y APIs Externas](#8-documentación-de-agentes-de-ia-y-apis-externas)
9. [Modelo de Datos y Diagrama Entidad-Relación](#9-modelo-de-datos-y-diagrama-entidad-relación)
10. [Gobernanza de Datos (Ley N.° 8968)](#10-gobernanza-de-datos-ley-n-8968)

---

## 1. Introducción

En la Gran Área Metropolitana (GAM) de Costa Rica existe una creciente demanda de espacios urbanos seguros, verificados y adaptados para tutores de mascotas. Sin embargo, la información sobre comercios *pet-friendly*, condiciones ambientales (estrés térmico en asfalto, nivel de ruido en terrazas) y protocolos ante emergencias o extravíos se encuentra dispersa y carece de verificación en tiempo real.

**Synodos / GoToX (Pet-OS)** resuelve esta problemática integrando en una única plataforma Full Stack:
- Un **mapa interactivo y directorio verificado** de comercios, parques y rutas seguras.
- Un **ecosistema de 10+ agentes de Inteligencia Artificial** encabezados por **Argos** (asistente clínico/urbano con voz, chat y visión computacional), cálculo térmico por raza, moderación de reseñas/fotos, copiloto administrativo y emparejamiento de mascotas perdidas.
- **Portales diferenciados por rol**: Usuario Tutor (`/usuario`), Comercio Aliado (`/comercio`), Organizador de Eventos (`/eventos`) y Administrador General (`/panel`) con consola de auditoría de seguridad y gobernanza de IA.
- **Cumplimiento estricto de seguridad y privacidad** bajo la Ley N.° 8968 de Costa Rica (consentimiento explícito, portabilidad/baja de cuenta con notificación real, enmascaramiento PII antes de enviar datos a LLMs y auditoría de intentos de evasión).

---

## 2. Desarrollo y Arquitectura del Sistema

El sistema sigue una arquitectura modular por capas:

- **Frontend (`frontend/`):** React 18, Vite, Tailwind CSS, React Router, Context API (`TemaContext`, `IdiomaContext`), cliente HTTP centralizado (`api-client.js`) con manejo automático de sesión expirada y soporte multi-idioma (10 idiomas).
- **Backend (`backend/src/`):**
  - `config/`: validación estricta de variables de entorno (`env.js`), conexión a PostgreSQL (`db.js`).
  - `middlewares/`: autenticación JWT (`auth.js`), autorización RBAC con recarga de rol desde base de datos (`requireRole`), validación de entradas con Zod/esquemas propios, limitación de tasa (`rate-limit.js`) y cabeceras Helmet + CORS restringido.
  - `routes/` & `controllers/`: endpoints RESTful separados por dominio (`/auth`, `/places`, `/events`, `/rescue`, `/ai`, `/admin`, `/merchant`, `/webhooks`, `/user`).
  - `services/`: lógica de negocio, orquestación de agentes de IA, integraciones externas (Open-Meteo, Nominatim/OpenStreetMap, SendGrid/Nodemailer, Supabase Storage) y bitácoras.
  - `db/migrations/`: 26 migraciones SQL versionadas (`001` a `026`) que garantizan reproducibilidad completa en cualquier base PostgreSQL limpia.
- **Automatización (`n8n/`):** 3 flujos exportados en JSON (`daily-briefing.json`, `lost-pet-alert.json`, `incident-escalation.json`) autenticados mediante token de servicio dedicado (`X-Service-Token`).

---

## 3. Objetivos

### Objetivo General
Desarrollar e implementar una plataforma Full Stack segura, escalable e impulsada por Inteligencia Artificial para gestionar la movilidad urbana *pet-friendly*, el bienestar animal y la operación verificada de comercios aliados en Costa Rica.

### Objetivos Específicos
1. **Diseñar** una arquitectura backend modular en Node.js y Express respaldada por una base de datos relacional PostgreSQL normalizada con migraciones versionadas y control de acceso basado en roles (RBAC).
2. **Implementar** mecanismos de seguridad informática de nivel productivo, incluyendo hash de contraseñas con `bcrypt`, revocación persistente de sesiones JWT, validación estricta de entradas, webhooks *fail-closed* y auditoría de incidentes de seguridad.
3. **Integrar** un conjunto de al menos ocho agentes de Inteligencia Artificial especializados (asistencia multimodal Argos, visión computacional de mascotas, copiloto administrativo, moderación y emparejamiento de alertas) con protección de datos personales (PII).
4. **Conectar** APIs externas reales (clima/estrés térmico Open-Meteo, geocodificación y envío de correos transaccionales) junto con flujos de automatización en n8n para notificaciones y reportes operativos.
5. **Garantizar** el cumplimiento de la Ley N.° 8968 de Protección de Datos Personales mediante aceptación explícita de términos y política de privacidad, registro de consentimientos y flujo completo de baja de cuenta con notificación al usuario.

---

## 4. Requerimientos Funcionales y No Funcionales

### Requerimientos Funcionales (RF)

| Código | Nombre | Descripción | Prioridad | Rol / Módulo |
| :--- | :--- | :--- | :--- | :--- |
| **RF-01** | Registro y Autenticación Segura | Permitir registro con aceptación obligatoria de Términos y Privacidad, inicio de sesión con correo/contraseña (`bcrypt`) o Google OAuth, y recuperación de contraseña por correo real. | Alta | Público / Auth |
| **RF-02** | Bóveda Biométrica y Perfil de Mascota | Permitir al tutor registrar mascotas (especie, raza, peso, edad, vacunas) y consultar su carnet verificable y agenda de salud. | Alta | Usuario (`/usuario`) |
| **RF-03** | Asistente Multimodal Argos y Detector Visual IA | Proveer chat con síntesis de voz, cálculo de riesgo térmico por raza y análisis fotográfico de mascotas/entornos mediante Gemini Vision. | Alta | Usuario / Argos IA |
| **RF-04** | Directorio y Mapa de Locales Pet-Friendly | Mostrar comercios verificados con filtros por zona, decibelios, aforo y política *pet-friendly* (menú canino, correa, agua). | Alta | Usuario / Comercio |
| **RF-05** | Gestión de Comercio Aliado y Certificado | Permitir a dueños de locales gestionar aforo, telemetría de ruido, reservas, promociones y descargar su certificado verificable de local aliado. | Media | Comercio (`/comercio`) |
| **RF-06** | Gestión de Eventos y Rescates SOS | Permitir publicar eventos comunitarios *pet-friendly* y reportar mascotas perdidas o incidencias urbanas con seguimiento de estado. | Alta | Organizador / Usuario |
| **RF-07** | Panel Administrativo y Moderación | Proveer gestión de usuarios (roles/suspensión), moderación de fotos y reportes, control de flota SOS y gestión de locales. | Alta | Admin (`/panel`) |
| **RF-08** | Auditoría de Seguridad ("Malandros") | Registrar automáticamente intentos de acceso no autorizado, escalación de privilegios o evasión de rutas y mostrarlos al administrador. | Alta | Admin / Seguridad |
| **RF-09** | Gobernanza y Base de Conocimiento RAG | Permitir al administrador gestionar documentos RAG en Supabase, consultar memoria de agentes IA y aprobar/auditar ejecuciones. | Media | Admin / Gobernanza IA |
| **RF-10** | Baja de Cuenta (Ley 8968) | Permitir al usuario solicitar la eliminación/anonimización de su cuenta confirmando contraseña, dejando registro en BD y enviando correo de confirmación. | Alta | Usuario / Gobernanza |

### Requerimientos No Funcionales (RNF)

| Código | Nombre | Descripción | Prioridad | Módulo |
| :--- | :--- | :--- | :--- | :--- |
| **RNF-01** | Seguridad y Control de Acceso | JWT con expiración definida y revocación en BD, validación RBAC en servidor leyendo rol actualizado, Helmet, CORS restringido y *rate limiting*. | Crítica | Backend / Seguridad |
| **RNF-02** | Protección de Datos Personales (PII) | Enmascaramiento automático de correos, teléfonos e identificadores antes de enviar prompts a proveedores externos de IA. | Alta | Backend / IA Services |
| **RNF-03** | Trazabilidad y Bitácora | Registro persistente de todas las ejecuciones de agentes IA, APIs externas, incidentes de seguridad y consentimientos legales. | Alta | Base de Datos |
| **RNF-04** | Usabilidad y Diseño Responsivo | Interfaz adaptativa (escritorio y móvil) con soporte de temas (claro, oscuro, morado) y cumplimiento de contraste WCAG AA. | Media | Frontend |
| **RNF-05** | Calidad y Pruebas Automatizadas | Cobertura de pruebas unitarias e integración para middlewares, roles, controladores y servicios ejecutables con un único comando (`npm test`). | Alta | Backend / Testing |
| **RNF-06** | Automatización Desacoplada | Workflows en n8n protegidos con secreto de servicio *fail-closed* sin dependencia de sesiones de usuario efímeras. | Media | n8n / Webhooks |

---

## 5. Historias de Usuario

### HU-01: Registro con Consentimiento Legal
- **Narrativa:** Como usuario nuevo, quiero registrarme aceptando explícitamente los Términos y Condiciones y la Política de Privacidad (incluso al usar Google), para que mi cuenta sea creada cumpliendo la Ley N.° 8968.
- **Criterios de Aceptación:**
  - El formulario bloquea el envío si no se marcan las casillas de aceptación.
  - El backend rechaza el registro si falta la marca de consentimiento y guarda fecha/versión aceptada en BD.
  - Nunca se permite enviar `role: "admin"` en el registro público.
- **Prioridad:** Alta | **Relación:** RF-01, RNF-01

### HU-02: Análisis Visual de Mascotas con Detector IA
- **Narrativa:** Como tutor de mascota, quiero subir una fotografía al Detector IA de Argos para recibir recomendaciones de bienestar, raza estimada y precauciones térmicas.
- **Criterios de Aceptación:**
  - La imagen se procesa en el backend mediante Gemini Vision sin exponer llaves de API en el navegador.
  - Si el servicio externo falla o excede el tiempo límite, se devuelve un mensaje claro al usuario y se registra el error.
- **Prioridad:** Alta | **Relación:** RF-03, RNF-02

### HU-03: Filtrado de Terrazas y Locales Pet-Friendly
- **Narrativa:** Como usuario en San José, quiero filtrar comercios por zona, disponibilidad de cupos y nivel de ruido, para elegir un lugar tranquilo para mi perro.
- **Criterios de Aceptación:**
  - Los filtros consultan datos reales del backend y permiten restablecer criterios si no hay coincidencias.
  - Cada tarjeta muestra política de mascotas, zona y estado operativo.
- **Prioridad:** Alta | **Relación:** RF-04

### HU-04: Gestión de Comercio Aliado y Certificado
- **Narrativa:** Como dueño de un restaurante aliado, quiero actualizar el estado de mi terraza y descargar mi certificado oficial de comercio verificado, para atraer clientes con mascotas.
- **Criterios de Aceptación:**
  - Solo usuarios con rol `merchant` o `admin` pueden modificar su propio comercio (prevención IDOR).
  - El certificado incluye identificador único y estado de verificación.
- **Prioridad:** Media | **Relación:** RF-05, RNF-01

### HU-05: Reporte y Seguimiento de Incidencias SOS
- **Narrativa:** Como usuario o administrador, quiero reportar incidencias urbanas o mascotas perdidas con severidad y ubicación, para coordinar una respuesta rápida.
- **Criterios de Aceptación:**
  - El reporte queda persistido en PostgreSQL con historial de cambios de estado (`pending`, `investigating`, `resolved`).
  - Dispara alerta automática cuando corresponde.
- **Prioridad:** Alta | **Relación:** RF-06

### HU-06: Auditoría de Intentos de Evasión de Seguridad
- **Narrativa:** Como administrador general, quiero visualizar en un apartado dedicado qué usuarios intentaron saltar la seguridad del sistema, para suspender cuentas maliciosas a tiempo.
- **Criterios de Aceptación:**
  - Los intentos 401/403 o manipulaciones de rol se registran en `security_incidents`.
  - El panel muestra nombre, correo, tipo de intento, severidad, endpoint y permite actualizar el estado del incidente.
- **Prioridad:** Alta | **Relación:** RF-08, RNF-03

### HU-07: Gestión de Documentos RAG para Agentes
- **Narrativa:** Como administrador, quiero crear, consultar y eliminar documentos en la Base de Conocimiento RAG, para que Argos responda con políticas y guías actualizadas del proyecto.
- **Criterios de Aceptación:**
  - El formulario en `/panel` guarda los documentos en `/api/admin/rag-documents` y permite eliminarlos con doble verificación.
  - Argos cita los documentos activos en sus respuestas.
- **Prioridad:** Media | **Relación:** RF-09

### HU-08: Baja Definitiva de Cuenta
- **Narrativa:** Como usuario registrado, quiero solicitar la baja de mi cuenta desde mi perfil confirmando mi contraseña, para ejercer mi derecho de supresión bajo la Ley N.° 8968.
- **Criterios de Aceptación:**
  - El sistema exige contraseña actual, anonimiza/elimina datos personales conservando solo bitácoras legales mínimas, revoca el JWT y envía correo de confirmación.
- **Prioridad:** Alta | **Relación:** RF-10, RNF-03

---

## 6. Libro de Marca (Brandbook)

### 6.1 Concepto de Marca
**Synodos / GoToX (Pet-OS)** representa la convergencia entre tecnología urbana, calidez comunitaria y rigor clínico veterinario. El nombre *Synodos* evoca "caminar juntos por una misma ruta", reflejando la armonía entre tutores, mascotas y comercios locales.

### 6.2 Logotipo y Versiones
- **Isotipo:** Silueta minimalista geométrica de huella/canino integrada con un nodo de ubicación y pulso biométrico.
- **Logotipo Principal:** Tipografía Display geométrica en peso `Bold` acompañada del isotipo en proporción `1:1.25`.
- **Versiones Autorizadas:**
  1. Versión principal sobre fondo oscuro (`#0B0F19`) con acento Carmesí/Rosa (`#F27B91` / `#8C1D40`).
  2. Versión positiva sobre fondo claro (`#F8FAFC`) con texto `#111827` y acento `#501228`.
  3. Versión monocromática (blanco puro o negro puro) para certificados e impresos.
- **Retícula y Área de Respeto:** Margen libre mínimo equivalente a `1x` la altura del isotipo alrededor de los cuatro lados.
- **Tamaños Mínimos:** `32 px` de altura en digital (solo isotipo para favicons `16 px`); `20 mm` de ancho en material impreso.

### 6.3 Paleta de Colores Oficial

| Rol Cromático | Nombre | HEX | RGB | CMYK |
| :--- | :--- | :--- | :--- | :--- |
| **Primario Institucional** | Vino Synodos | `#501228` | `rgb(80, 18, 40)` | `C:35 M:95 Y:55 K:55` |
| **Acento Dinámico** | Rosa Coral / Argos | `#F27B91` | `rgb(242, 123, 145)` | `C:0 M:60 Y:25 K:0` |
| **Fondo Oscuro Base** | Obsidiana Nocturna | `#0B0F19` | `rgb(11, 15, 25)` | `C:85 M:75 Y:60 K:80` |
| **Superficie Tarjetas** | Pizarra Profunda | `#111827` | `rgb(17, 24, 39)` | `C:80 M:70 Y:50 K:65` |
| **Éxito / Verificado** | Esmeralda Pet-OS | `#10B981` | `rgb(16, 185, 129)` | `C:75 M:0 Y:65 K:0` |
| **Advertencia / Térmico** | Ámbar Solar | `#F59E0B` | `rgb(245, 158, 11)` | `C:0 M:40 Y:95 K:0` |
| **Alerta / Crítico** | Carmesí Alerta | `#EF4444` | `rgb(239, 68, 68)` | `C:0 M:85 Y:80 K:0` |

### 6.4 Tipografía
- **Títulos y Encabezados:** `Playfair Display` / `Outfit` (jerarquía editorial y tecnológica).
- **Cuerpo de Texto e Interfaz:** `Inter` / `Plus Jakarta Sans` (alta legibilidad en tablas, badges y formularios).
- **Datos Numéricos y Telemetría:** `JetBrains Mono` / `tabular-nums` para decibelios, temperaturas y hashes de certificados.

### 6.5 Iconografía, Fotografía y Tono de Comunicación
- **Iconografía:** Librería `Lucide React` con trazo uniforme de `1.75 px` y esquinas redondeadas.
- **Fotografía:** Escenas reales y luminosas de mascotas en entornos urbanos de Costa Rica (Barrio Escalante, parques, terrazas) evitando imágenes genéricas de estudio.
- **Tono:** Cercano, empático, claro y confiable; riguroso y directo en alertas veterinarias o de seguridad.

### 6.6 Usos Incorrectos
- No deformar, rotar ni estirar el isotipo fuera de su proporción original.
- No aplicar sombras paralelas pesadas ni contornos neón que comprometan el contraste.
- No colocar el logotipo Vino (`#501228`) directamente sobre fondo negro (`#0B0F19`) sin contenedor claro o versión invertida.

### 6.7 Aplicaciones de Marca
- Interfaz web SPA (escritorio y móvil), certificados verificables de comercio aliado, carnets digitales de mascotas y reportes PDF/correo de alertas.

---

## 7. Cronograma de Trabajo

| Fecha | Día | Actividad Principal | RF / HU | Entregable | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-18 | Miércoles | Definición de arquitectura, esquema SQL inicial y repositorio GitHub | RF-01, RNF-01 | Estructura base + Migraciones `001-010` | ✅ Completado |
| 2026-11-24 | Martes | Autenticación JWT, bcrypt, RBAC y aceptación de términos | RF-01, HU-01 | Endpoints `/auth` y middleware RBAC | ✅ Completado |
| 2026-11-29 | Domingo | Directorio de locales, mapa interactivo y portal de comercio aliado | RF-04, RF-05, HU-03, HU-04 | Módulo `/places` y `/comercio` | ✅ Completado |
| **2026-12-03** | **Jueves** | **Primer Hito (Avance): Integración de agentes IA, Argos 3D, RAG y API clima** | **RF-03, RF-09, HU-02, HU-07** | **Hub de Agentes IA + Open-Meteo + Pruebas base** | ✅ **Completado** |
| 2026-12-06 | Domingo | Auditoría de seguridad ("malandros"), moderación y workflows n8n | RF-07, RF-08, HU-06, RNF-06 | Panel Admin + 3 JSON n8n | ✅ Completado |
| 2026-12-08 | Martes | Ley 8968 (baja de cuenta con notificación), correcciones UI/UX y Detector IA | RF-10, HU-08, RNF-02 | Flujo de baja + fix `pet-vision` | ✅ Completado |
| **2026-12-09** | **Miércoles** | **Entrega Final: Migración `026`, webhook fail-closed, anteproyecto, pruebas y merge a `main`** | **Todos (RF-01..10, RNF-01..06)** | **Sistema verificado + `docs/anteproyecto-synodos-fwd.md` + `main` al día** | ✅ **Completado** |

---

## 8. Documentación de Agentes de IA y APIs Externas

### 8.1 Inventario de Agentes de IA (`backend/src/services/`)

Todos los agentes validan el rol en el backend, registran su ejecución en la bitácora (`agent_runs` / `ai_audit_logs`) y aplican enmascaramiento PII (`redactPII`) antes de invocar modelos externos:

1. **Argos Concierge (`bruno-concierge`):** Asistente conversacional multimodal con soporte de 10 idiomas y síntesis de voz. Entradas: consulta del usuario, contexto de mascota y documentos RAG. Salida: respuesta clínica/urbana citada. Proveedor: Gemini / DeepSeek. Rol: `user`, `merchant`, `admin`.
2. **Detector Visual IA (`pet-vision` / `video-analyzer`):** Analiza fotografías de mascotas o terrazas para estimar raza, estado de hidratación/estrés térmico y adecuación del espacio. Entradas: imagen base64/URL. Salida: diagnóstico visual estructurado JSON. Proveedor: Gemini Vision. Rol: `user`, `admin`.
3. **Calculador de Riesgo Térmico (`thermal-risk`):** Combina clima en tiempo real (Open-Meteo) con características de la raza (braquicéfalos, pelaje). Entradas: coordenadas y raza. Salida: índice de riesgo y horario recomendado. Proveedor: Motor determinista + enriquecimiento Gemini. Rol: `user`, `merchant`.
4. **Auto-Tagger de Locales (`auto-tagger`):** Clasifica automáticamente comercios y reseñas generando etiquetas *pet-friendly* verificables. Entradas: descripción y políticas del local. Salida: lista de tags normalizados. Proveedor: DeepSeek / Gemini. Rol: `merchant`, `admin`.
5. **Recomendador de Alternativas (`propose-alternative`):** Sugiere comercios o rutas alternas cuando un local supera el umbral de ruido o aforo. Entradas: zona, decibelios y ocupación. Salida: top 3 alternativas compatibles. Proveedor: Gemini. Rol: `user`.
6. **Briefing Diario Operativo (`daily-briefing`):** Genera resumen ejecutivo diario de incidencias, reservas y alertas para administradores y n8n. Entradas: métricas del día. Salida: reporte estructurado. Proveedor: DeepSeek / Gemini. Rol: `admin`, `service`.
7. **Emparejador de Mascotas Perdidas (`lost-pet-matcher`):** Compara reportes de extravío y avistamientos por raza, color, zona y ventana temporal. Entradas: reporte SOS. Salida: coincidencias rankeadas con probabilidad. Proveedor: Gemini + heurística geoespacial. Rol: `user`, `admin`.
8. **Copiloto Administrativo (`admin-ai-copilot`):** Asiste al administrador en consultas operativas, análisis de tendencias y priorización de reportes. Entradas: pregunta en lenguaje natural + contexto agregado anonimizado. Salida: análisis accionable. Proveedor: DeepSeek / Gemini. Rol: `admin`.
9. **Moderador de Contenido y Fotos (`content-moderator`):** Evalúa imágenes y reseñas reportadas para detectar contenido inapropiado o spam. Entradas: texto o metadata de imagen. Salida: veredicto (`approve`/`reject`) y justificación. Proveedor: Gemini. Rol: `admin`.
10. **Agente RAG Corporativo (`rag-assistant`):** Recupera fragmentos de documentos almacenados en Supabase (`rag_documents`) y responde citando la fuente exacta del documento. Rol: `user`, `merchant`, `admin`.

### 8.2 APIs Externas Integradas (`backend/src/services/`)
- **Open-Meteo API (`weather-service.js`):** Consulta temperatura ambiente, radiación UV y humedad en Costa Rica con *timeout* de 5 s y manejo de fallos para alimentar el Calculador Térmico y las alertas de paseo.
- **Google Gemini / DeepSeek APIs:** Consumidas exclusivamente desde el backend mediante llaves en `.env`, nunca expuestas al frontend.
- **Supabase Auth & Storage / Webhook:** Sincronización de sesiones y almacenamiento de documentos/medios con verificación HMAC/secreto *fail-closed* en `/api/webhooks/supabase`.
- **Servicio SMTP / Nodemailer (`email-service.js`):** Envío real de correos para recuperación de contraseña, alertas y confirmación de baja de cuenta bajo Ley 8968.

---

## 9. Modelo de Datos y Diagrama Entidad-Relación

El esquema relacional completo se define en `backend/db/migrations/001` hasta `026-security-incidents.sql`, normalizado en 3FN con entidades de seguridad (`users`, `roles`, `user_roles`, `revoked_tokens`, `security_incidents`), negocio (`places`, `pets`, `events`, `reservations`, `urban_incidents`), bitácora IA (`ai_audit_logs`, `rag_documents`) y gobernanza (`legal_consents`, `account_deletion_requests`).

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : tiene
    ROLES ||--o{ USER_ROLES : asigna
    USERS ||--o{ PETS : registra
    USERS ||--o{ PLACES : administra
    USERS ||--o{ LEGAL_CONSENTS : acepta
    USERS ||--o{ ACCOUNT_DELETION_REQUESTS : solicita
    USERS ||--o{ SECURITY_INCIDENTS : genera
    USERS ||--o{ AI_AUDIT_LOGS : ejecuta
    PLACES ||--o{ EVENTS : alberga
    PLACES ||--o{ RESERVATIONS : recibe
    USERS ||--o{ RESERVATIONS : realiza
    RAG_DOCUMENTS ||--o{ AI_AUDIT_LOGS : contextualiza

    USERS {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar name
        varchar role
        boolean suspended
        timestamptz created_at
    }
    ROLES {
        int id PK
        varchar name UK
        text description
    }
    USER_ROLES {
        uuid user_id FK
        int role_id FK
    }
    SECURITY_INCIDENTS {
        uuid id PK
        varchar user_id
        varchar attempt_type
        varchar severity
        varchar endpoint
        varchar status
        timestamptz created_at
    }
    LEGAL_CONSENTS {
        uuid id PK
        uuid user_id FK
        varchar document_type
        varchar version
        timestamptz accepted_at
    }
    ACCOUNT_DELETION_REQUESTS {
        uuid id PK
        uuid user_id FK
        varchar status
        text reason
        timestamptz requested_at
    }
```

---

## 10. Gobernanza de Datos (Ley N.° 8968)

- **Política de Privacidad y Términos visibles:** Accesibles desde el registro, inicio de sesión (incluyendo Google OAuth) y pie de página, detallando datos recopilados, finalidad, transferencia a proveedores IA/APIs externas, medidas de cifrado y plazos de conservación.
- **Consentimiento explícito:** Almacenado en base de datos con marca temporal al momento del registro.
- **Derecho de supresión (baja de cuenta):** Disponible desde el perfil de usuario (`/usuario`), exige confirmación de contraseña, anonimiza/elimina los datos personales conservando únicamente obligaciones legales/contables, revoca la sesión activa, registra la solicitud en BD y envía notificación real por correo electrónico.
