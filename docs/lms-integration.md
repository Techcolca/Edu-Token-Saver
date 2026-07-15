# Integración con LMS — Moodle y Canvas

EduTokenSaver puede conectarse directamente con tu LMS (Moodle o Canvas) para que el tutor IA tenga acceso automático al contenido de cada curso. Así los estudiantes reciben respuestas basadas en el material real del curso, sin que tengas que copiar y pegar nada manualmente.

> **Plataforma de referencia:** Esta integración está basada en la implementación probada en [EduVirtual](https://eduvirtual.ca) — plataforma educativa IA para instituciones.

---

## ¿Cómo funciona?

```
Moodle / Canvas
    ↓ API REST
LmsAdapter (MoodleAdapter / CanvasAdapter)
    ↓ getCourseContext(courseId)
EduAI.ask(pregunta, { systemPrompt, contextKey })
    ↓ caché semántica (pgvector / SQLite / memoria)
Respuesta del tutor basada en el curso real
```

El adaptador:
1. Se conecta a tu Moodle o Canvas via API REST
2. Descarga la estructura del curso (temas, páginas, tareas)
3. Genera un `systemPrompt` que le dice al LLM qué contiene el curso
4. El `contextKey` asegura que las respuestas se cachean por curso separado

---

## Moodle

### Requisitos previos

1. Acceso de administrador a tu Moodle
2. Moodle 3.3 o superior
3. Token de Servicios Web

### Paso 1 — Activar Servicios Web en Moodle

```
Administración del sitio
  → Plugins
    → Servicios web
      → Gestión de servicios (activar "Habilitar servicios web" ✅)
      → Gestión de protocolo (activar "REST" ✅)
```

### Paso 2 — Crear un token

```
Administración del sitio
  → Plugins
    → Servicios web
      → Gestionar tokens
        → Añadir token
```

Selecciona:
- **Usuario**: un usuario con permisos de lectura (ej. `api_lector`)
- **Servicio**: "Moodle mobile web service" (o crea uno personalizado)
- Copia el token generado

### Paso 3 — Configura tu `.env`

```env
MOODLE_BASE_URL=https://moodle.miescuela.edu
MOODLE_WS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Paso 4 — Código

```typescript
import { createEduAI } from 'edu-token-saver';
import { MoodleAdapter } from 'edu-token-saver/src/lms/MoodleAdapter';

// 1. Conectar a Moodle
const moodle = new MoodleAdapter({
  baseUrl: process.env.MOODLE_BASE_URL!,
  wsToken: process.env.MOODLE_WS_TOKEN!,
  lang: "es",
});

// 2. Verificar conexión
const test = await moodle.testConnection();
console.log(test.message);

// 3. Obtener contexto del curso
const context = await moodle.getCourseContext(42); // ID del curso en Moodle

// 4. Crear el tutor con el contexto del curso
const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,
  databaseUrl: process.env.DATABASE_URL,
});

// 5. Hacer preguntas — el caché se organiza por curso
const respuesta = await ai.ask(
  "¿Qué temas cubre esta unidad?",
  {
    systemPrompt: context.systemPrompt,
    contextKey: context.contextKey, // "moodle-course-42"
  }
);

console.log(respuesta);
ai.printSavings();
```

### Listar todos los cursos disponibles

```typescript
const cursos = await moodle.listCourses();
cursos.forEach(c => console.log(`[${c.id}] ${c.name}`));
```

---

## Canvas (Instructure)

### Requisitos previos

1. Una cuenta de Canvas (instructor o admin)
2. Token de acceso personal

### Paso 1 — Obtener tu token de acceso

```
Canvas → Account (esquina superior izquierda)
  → Settings
    → Approved Integrations
      → + New Access Token
```

Pon un nombre descriptivo (ej. "EduTokenSaver") y copia el token.

> ⚠️ Canvas solo muestra el token una vez — guárdalo en tu `.env` inmediatamente.

### Paso 2 — Configura tu `.env`

```env
CANVAS_BASE_URL=https://canvas.instructure.com
CANVAS_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

> Si usas Canvas en tu institución, la URL es algo como `https://miescuela.instructure.com`

### Paso 3 — Código

```typescript
import { createEduAI } from 'edu-token-saver';
import { CanvasAdapter } from 'edu-token-saver/src/lms/CanvasAdapter';

// 1. Conectar a Canvas
const canvas = new CanvasAdapter({
  baseUrl: process.env.CANVAS_BASE_URL!,
  accessToken: process.env.CANVAS_ACCESS_TOKEN!,
  lang: "es",
});

// 2. Verificar conexión
const test = await canvas.testConnection();
console.log(test.message);

// 3. Obtener contexto del curso (ID de Canvas)
const context = await canvas.getCourseContext("123456");

// 4. Crear el tutor
const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,
  sqlitePath: process.env.SQLITE_PATH,
});

// 5. Sesión de tutor multi-turno basada en el curso
const session = ai.createSession({
  contextKey: context.contextKey,      // "canvas-course-123456"
  systemPrompt: context.systemPrompt, // contenido real del curso
});

await session.chat("¿Cuál es la tarea de esta semana?");
await session.chat("¿Puedes explicarme el tema de la unidad 2?");
session.printHistory();
```

### Listar tus cursos

```typescript
const cursos = await canvas.listCourses();
cursos.forEach(c => console.log(`[${c.id}] ${c.name}`));
```

---

## Combinando con caché semántica (máximo ahorro)

Con pgvector activado, las preguntas similares de cualquier estudiante en el mismo curso se responden desde el caché:

```typescript
const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,
  openaiApiKey: process.env.OPENAI_API_KEY,  // para embeddings
  databaseUrl: process.env.DATABASE_URL,     // pgvector
  similarityThreshold: 0.88,
  ttlDays: 30,
});

// Estudiante A
await ai.ask("¿Qué es la mitosis?", {
  systemPrompt: context.systemPrompt,
  contextKey: "canvas-course-123456",
}); // → llama al LLM → guarda en caché

// Estudiante B (pregunta similar)
await ai.ask("Explica la mitosis celular", {
  systemPrompt: context.systemPrompt,
  contextKey: "canvas-course-123456",
}); // → del caché (0 tokens gastados) ✅

ai.printSavings();
// → Tokens AHORRADOS: 800 | Ahorro: 50%
```

---

## Variables de entorno para LMS

Agrega a tu `.env`:

```env
# ── Moodle ────────────────────────────────────────────────
MOODLE_BASE_URL=https://moodle.miescuela.edu
MOODLE_WS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# ── Canvas ────────────────────────────────────────────────
CANVAS_BASE_URL=https://canvas.instructure.com
CANVAS_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## Seguridad

- Los tokens LMS son credenciales sensibles — **nunca los incluyas en el código fuente**
- Usa siempre variables de entorno (`.env` + `.gitignore`)
- Crea tokens con permisos **mínimos necesarios** (solo lectura de cursos)
- En producción, rota los tokens regularmente

---

## Preguntas frecuentes

**¿Funciona con Moodle Cloud (cloud.moodle.com)?**
Sí, siempre que actives los Servicios Web en la configuración.

**¿Y con Canvas Cloud (instructure.com)?**
Sí, `https://canvas.instructure.com` es la URL estándar para cuentas cloud.

**¿El tutor accede a los archivos PDF del curso?**
Actualmente lee el texto de páginas y descripciones de módulos. Para PDFs, puedes combinar con el `DocumentProcessor` de EduVirtual.

**¿Cómo pruebo sin una instancia LMS real?**
Usa el `MoodleAdapter` o `CanvasAdapter` con datos de prueba en tu propio servidor, o mira los ejemplos en `examples/lms-moodle.ts` y `examples/lms-canvas.ts`.

---

**Powered by [EduVirtual](https://eduvirtual.ca)** — Plataforma educativa IA para instituciones.
