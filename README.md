# 🎓 EduTokenSaver

**Reduce hasta un 70% los tokens de IA en tus herramientas educativas**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0%2B-blue)](https://www.typescriptlang.org)
[![Groq](https://img.shields.io/badge/Groq-Gratis-orange)](https://console.groq.com)
[![EduVirtual](https://img.shields.io/badge/Usado%20en-EduVirtual.ca-blueviolet)](https://eduvirtual.ca)

> Basado en el sistema de caché semántica probado en producción en **[EduVirtual](https://eduvirtual.ca)** — plataforma educativa con IA para instituciones escolares y universidades.

---

## ¿Qué problema resuelve?

En plataformas educativas, los estudiantes hacen **las mismas preguntas una y otra vez**:

```
Estudiante A: "¿Qué es la fotosíntesis?"        → 800 tokens gastados
Estudiante B: "Explica la fotosíntesis"          → 820 tokens gastados  ← ¡igual!
Estudiante C: "¿Cómo funciona la fotosíntesis?"  → 790 tokens gastados  ← ¡igual!
```

**Sin EduTokenSaver:** 3 llamadas × 800 tokens = 2,400 tokens ($0.00036)  
**Con EduTokenSaver:** 1 llamada + 2 del caché = 800 tokens ($0.00012) → **67% ahorro**

Con 1,000 estudiantes activos al mes, el ahorro puede superar el **60–70%** en tokens.

---

## ¿Cómo funciona?

1. **Vector semántico** — Convierte cada pregunta en un vector matemático usando embeddings (OpenAI o local con `@xenova/transformers`)
2. **Búsqueda por similitud** — Cuando llega una nueva pregunta, busca si ya existe una respuesta similar (≥88% similitud) usando HNSW en pgvector
3. **Router de proveedores** — Si no hay caché, elige automáticamente el proveedor más económico: **Groq (gratis) → Gemini → OpenAI**
4. **Guarda para el futuro** — La nueva respuesta se guarda con su vector para futuras consultas

📖 Explicación detallada: [docs/how-it-works.md](docs/how-it-works.md)

---

## Ahorro estimado por volumen

| Estudiantes/mes | Sin caché | Con caché | Ahorro |
|---|---|---|---|
| 100 | ~$1.50 | ~$0.50 | **67%** |
| 500 | ~$7.50 | ~$2.25 | **70%** |
| 1,000 | ~$15.00 | ~$4.50 | **70%** |
| 5,000 | ~$75.00 | ~$22.50 | **70%** |

*Estimados basados en gpt-4o-mini con 60% de tasa de acierto del caché*

---

## Instalación rápida (5 minutos)

### Requisitos
- Node.js 18+
- Al menos una API key (Groq es **gratuita**)

### 1. Clona el repositorio

```bash
git clone https://github.com/Techcolca/edu-token-saver.git
cd edu-token-saver
npm install
```

### 2. Configura tus API keys

```bash
cp .env.example .env
```

Edita `.env` con al menos una API key:

```env
# Groq es GRATUITO — obtén tu key en https://console.groq.com
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx

# OpenAI (opcional, para mayor calidad)
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
```

### 3. (Opcional) Elige tu tipo de caché

EduTokenSaver elige automáticamente el mejor caché según tu configuración:

| Opción | Configuración | Ahorro | Persistente | Instalación |
|---|---|---|---|---|
| **Memoria** | *(ninguna)* | ~15-25% | ❌ | Nada |
| **SQLite** | `SQLITE_PATH=./edu_cache.db` | ~30-45% | ✅ | `npm install better-sqlite3` |
| **pgvector** | `DATABASE_URL=...` + `OPENAI_API_KEY` | ~60-70% | ✅ | PostgreSQL gratuito en [Neon](https://neon.tech) |

#### Opción A — SQLite (recomendada para empezar)

```bash
npm install better-sqlite3
```

```env
SQLITE_PATH=./edu_cache.db
```

```bash
npm run setup:sqlite   # Crea el archivo de base de datos
npm run example:sqlite # Prueba la caché persistente
```

📖 Guía completa: [docs/setup-sqlite.md](docs/setup-sqlite.md)

#### Opción B — PostgreSQL con pgvector (mayor ahorro)

```env
DATABASE_URL=postgresql://usuario:contraseña@ep-xxx.neon.tech/neondb
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
```

```bash
npm run setup:db   # Crea las tablas y extensión pgvector
```

Sin ninguna configuración, funciona con caché en memoria (sin instalación, ~15-25% ahorro).

### 4. Prueba que funciona

```bash
npm run example:tutor
```

---

## Uso en tu proyecto

### Lo más simple — Clase EduAI

```typescript
import { createEduAI } from './src/index';

const ai = createEduAI();

// Primera vez: llama al LLM (~800 tokens)
const respuesta1 = await ai.ask("¿Qué es la fotosíntesis?", {
  systemPrompt: "Eres un tutor de biología para secundaria.",
  contextKey: "biologia"
});

// Segunda vez: respuesta del caché (0 tokens) ✅
const respuesta2 = await ai.ask("Explica la fotosíntesis", {
  contextKey: "biologia"
});

// Ver cuánto ahorraste
ai.printSavings();
```

### Tutor multi-turno (conversación con historial)

```typescript
const session = ai.createSession({
  contextKey: "biologia-grado10",
  systemPrompt: "Eres un tutor de biología paciente y claro.",
  maxHistoryTurns: 8,
});

await session.chat("¿Qué es la mitosis?");
await session.chat("¿Y cómo se diferencia de la meiosis?"); // recuerda la conversación
session.printHistory();
```

### Embeddings locales — sin OpenAI

```typescript
import { pipeline } from "@xenova/transformers";

const extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
const embeddingFn = async (text) => {
  const out = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(out.data);
};

const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,   // gratis
  databaseUrl: process.env.DATABASE_URL,  // pgvector
  embeddingFn,                            // sin OPENAI_API_KEY
  embeddingDimension: 384,
});
```

📖 Guía completa: [docs/embeddings-locales.md](docs/embeddings-locales.md)

---

## 🔗 Integración con LMS — Moodle y Canvas

EduTokenSaver puede conectarse directamente a tu Moodle o Canvas para que el tutor IA use el contenido real de cada curso como contexto.

### Moodle

```typescript
import { MoodleAdapter } from './src/lms/MoodleAdapter';

const moodle = new MoodleAdapter({
  baseUrl: process.env.MOODLE_BASE_URL!,
  wsToken: process.env.MOODLE_WS_TOKEN!,
});

await moodle.testConnection();
const cursos = await moodle.listCourses();
const context = await moodle.getCourseContext(42); // ID del curso

const respuesta = await ai.ask("¿Qué temas tiene este curso?", {
  systemPrompt: context.systemPrompt,  // contenido real de Moodle
  contextKey: context.contextKey,      // "moodle-course-42"
});
```

### Canvas

```typescript
import { CanvasAdapter } from './src/lms/CanvasAdapter';

const canvas = new CanvasAdapter({
  baseUrl: process.env.CANVAS_BASE_URL!,
  accessToken: process.env.CANVAS_ACCESS_TOKEN!,
});

await canvas.testConnection();
const context = await canvas.getCourseContext("123456");

const session = ai.createSession({
  systemPrompt: context.systemPrompt,
  contextKey: context.contextKey,  // "canvas-course-123456"
});
await session.chat("¿Cuáles son las tareas de esta semana?");
```

### Variables de entorno para LMS

```env
# Moodle
MOODLE_BASE_URL=https://moodle.miescuela.edu
MOODLE_WS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Canvas
CANVAS_BASE_URL=https://canvas.instructure.com
CANVAS_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

📖 Guía completa con configuración paso a paso: [docs/lms-integration.md](docs/lms-integration.md)

---

## Control avanzado — Router + Caché por separado

```typescript
import { SemanticCache, LLMRouter } from './src/index';

const cache = new SemanticCache({
  databaseUrl: process.env.DATABASE_URL!,
  openaiApiKey: process.env.OPENAI_API_KEY!,
  similarityThreshold: 0.90,
  ttlDays: 14
});

const router = new LLMRouter({
  groqApiKey: process.env.GROQ_API_KEY,
  openaiApiKey: process.env.OPENAI_API_KEY
});

const cached = await cache.get(pregunta, "materia-quimica");
if (cached) return cached.response;

const result = await router.callLLM([
  { role: "system", content: "Eres un tutor de química." },
  { role: "user", content: pregunta }
], { task: "simple" });

await cache.set(pregunta, result.content, {
  model: result.model,
  tokensUsed: result.totalTokens,
  contextKey: "materia-quimica"
});
```

---

## Ejemplos incluidos

| Ejemplo | Comando | Descripción |
|---|---|---|
| Tutor Virtual | `npm run example:tutor` | Tutor de biología con caché por materia |
| Generador de Evaluaciones | `npm run example:evaluaciones` | Quizzes con preguntas variadas |
| Banco de Preguntas | `npm run example:banco` | Banco reutilizable por tema y competencia |
| SQLite persistente | `npm run example:sqlite` | Caché que sobrevive reinicios |
| Multi-turno | `npm run example:multi-turno` | Tutor conversacional con historial |
| Moodle LMS | `npm run example:moodle` | Tutor conectado a Moodle |
| Canvas LMS | `npm run example:canvas` | Tutor conectado a Canvas |

---

## Proveedores soportados

| Proveedor | Costo | Modelos | Velocidad |
|---|---|---|---|
| **Groq** | **Gratis** | Llama 4 Scout, Llama 3.3 70B | ⚡⚡⚡ |
| OpenAI | ~$0.15/M tokens | gpt-4o-mini | ⚡⚡ |
| Gemini | ~$0.07/M tokens | gemini-2.0-flash | ⚡⚡⚡ |

El router usa Groq por defecto y cambia automáticamente si hay errores.

---

## Estructura del proyecto

```
edu-token-saver/
├── src/
│   ├── cache/
│   │   ├── SemanticCache.ts    # Caché con pgvector HNSW (70% ahorro)
│   │   ├── SqliteCache.ts      # Caché SQLite persistente (30-45% ahorro)
│   │   └── SimpleCache.ts      # Caché en memoria (sin instalación)
│   ├── lms/
│   │   ├── LmsAdapter.ts       # Interfaz base para conectores LMS
│   │   ├── MoodleAdapter.ts    # Conector Moodle REST API
│   │   └── CanvasAdapter.ts    # Conector Canvas REST API
│   ├── session/
│   │   └── ChatSession.ts      # Sesiones multi-turno con historial
│   ├── router/
│   │   └── llmRouter.ts        # Router multi-proveedor con fallback
│   ├── stats/
│   │   └── savingsTracker.ts   # Calculadora de ahorro
│   └── index.ts                # API principal (EduAI)
├── examples/
│   ├── tutor-virtual.ts
│   ├── generador-evaluaciones.ts
│   ├── banco-preguntas.ts
│   ├── tutor-sqlite.ts
│   ├── multi-turno.ts          # Nuevo: chat con historial
│   ├── lms-moodle.ts           # Nuevo: tutor con Moodle
│   └── lms-canvas.ts           # Nuevo: tutor con Canvas
├── scripts/
│   ├── setup-postgres.sql
│   └── run-setup.js
├── docs/
│   ├── how-it-works.md
│   ├── setup-postgresql.md
│   ├── setup-sqlite.md
│   ├── setup-groq.md
│   ├── embeddings-locales.md   # Nuevo: embeddings sin OpenAI
│   └── lms-integration.md      # Nuevo: Moodle y Canvas paso a paso
├── .env.example
├── CONTRIBUTING.md
└── README.md
```

---

## Preguntas frecuentes

**¿Necesito pagar algo para usarlo?**  
No. Groq es completamente gratuito y Neon.tech tiene plan gratuito permanente. Puedes correr esto con $0 de costo.

**¿Funciona con mi LMS (Moodle/Canvas)?**  
Sí. Los adaptadores `MoodleAdapter` y `CanvasAdapter` incluidos se conectan via API REST y convierten el contenido del curso en contexto para el tutor. Ver [docs/lms-integration.md](docs/lms-integration.md).

**¿Funciona con mi tutor virtual existente?**  
Sí. Puedes integrar solo el `SemanticCache` o el `LLMRouter` en tu código actual — son módulos independientes.

**¿El caché da respuestas incorrectas?**  
No, porque el umbral de similitud (88%) asegura que solo se reutilizan respuestas para preguntas muy similares. Para preguntas distintas, siempre llama al LLM.

**¿Puedo usarlo sin OpenAI?**  
Sí. Con solo `GROQ_API_KEY` funciona con caché en memoria o SQLite. Para la caché semántica sin OpenAI, usa `embeddingFn` con `@xenova/transformers`. Ver [docs/embeddings-locales.md](docs/embeddings-locales.md).

**¿Soporta español, inglés y otros idiomas?**  
Sí. Los modelos de Groq (Llama 4) y OpenAI son multilingüe. El caché también funciona entre idiomas.

---

## Contribuir

¿Quieres mejorar EduTokenSaver? Lee [CONTRIBUTING.md](CONTRIBUTING.md).

Áreas donde más ayuda necesitamos:
- Ejemplos en Python (Flask / FastAPI)
- Integración con más LMS (Google Classroom, Blackboard)
- Integración con WhatsApp Business para educación
- Panel de estadísticas visual

---

## Licencia

MIT — Libre para uso personal, educativo y comercial.

---

**Hecho con ❤️ por [Techcolca](https://github.com/Techcolca)**  
**Basado en la tecnología de [EduVirtual](https://eduvirtual.ca)** — Plataforma educativa IA para instituciones

*¿Lo usas en tu institución? Abre un Issue y cuéntanos — nos encantaría saberlo.*
