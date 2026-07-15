<div align="center">

# 🎓 EduTokenSaver

### Reduce hasta un **70% los tokens de IA** en tus herramientas educativas

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0%2B-blue)](https://www.typescriptlang.org)
[![Groq](https://img.shields.io/badge/Groq-Gratis-orange)](https://console.groq.com)
[![Stars](https://img.shields.io/github/stars/Techcolca/edu-token-saver?style=social)](https://github.com/Techcolca/edu-token-saver/stargazers)
[![EduVirtual](https://img.shields.io/badge/Probado%20en-EduVirtual.ca-blueviolet)](https://eduvirtual.ca)

**🌐 [English version →](README.en.md)**

</div>

> **¿Ahorras dinero con esto?** ⭐ Dale una estrella — ayuda a que más educadores lo encuentren.

---

> Basado en el sistema de caché semántica probado en producción en **[EduVirtual](https://eduvirtual.ca)** — plataforma educativa con IA para instituciones escolares y universidades.

---

## 📋 Tabla de contenidos

- [¿Qué problema resuelve?](#-qué-problema-resuelve)
- [¿Para quién es esto?](#-para-quién-es-esto)
- [¿Por qué EduTokenSaver y no otra solución?](#-por-qué-edutokensaver-y-no-otra-solución)
- [¿Cómo funciona?](#-cómo-funciona)
- [Ahorro estimado](#-ahorro-estimado-por-volumen)
- [Instalación rápida](#-instalación-rápida-5-minutos)
- [Uso básico](#-uso-en-tu-proyecto)
- [Integración con Moodle y Canvas](#-integración-con-lms--moodle-y-canvas)
- [Ejemplos incluidos](#-ejemplos-incluidos)
- [Contribuir](#-contribuir)

---

## 🔥 ¿Qué problema resuelve?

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

## 🎯 ¿Para quién es esto?

| Si tú eres... | EduTokenSaver te ayuda a... |
|---|---|
| 🏫 **Institución educativa** | Reducir facturas de OpenAI con cientos de estudiantes |
| 👨‍💻 **Desarrollador EdTech** | Integrar caché semántica sin construirla desde cero |
| 🎓 **Startup de educación** | Escalar sin que los costos de IA crezcan igual |
| 🔬 **Investigador** | Reutilizar respuestas en experimentos repetitivos |
| 👨‍🏫 **Profesor con bot propio** | Hacer que su tutor sea más eficiente en costo |

---

## 🏆 ¿Por qué EduTokenSaver y no otra solución?

| Característica | EduTokenSaver | Caché manual (diccionarios) | LangChain Cache | Redis Cache genérico |
|---|:---:|:---:|:---:|:---:|
| Similitud semántica (no exacta) | ✅ | ❌ | ✅ | ❌ |
| Sin configuración mínima | ✅ | ✅ | ❌ | ❌ |
| SQLite (sin servidor) | ✅ | ❌ | ❌ | ❌ |
| Router multi-proveedor | ✅ | ❌ | ❌ | ❌ |
| Groq gratis integrado | ✅ | ❌ | ❌ | ❌ |
| Integración Moodle/Canvas | ✅ | ❌ | ❌ | ❌ |
| Probado en producción | ✅ | — | ✅ | ✅ |
| Foco en educación | ✅ | ❌ | ❌ | ❌ |

---

## ⚙️ ¿Cómo funciona?

```
Pregunta del estudiante
        │
        ▼
┌───────────────────┐
│  Embedding (vector)│  ← OpenAI text-embedding o @xenova/transformers (local)
└────────┬──────────┘
         │
         ▼
┌───────────────────┐    ≥ 88% similitud
│  Búsqueda caché   │──────────────────────► Respuesta cached (0 tokens) ✅
└────────┬──────────┘
         │ sin hit
         ▼
┌───────────────────┐
│  Router LLM       │  Groq (gratis) → Gemini → OpenAI
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│  Guardar en caché │  Para que el próximo estudiante no gaste tokens
└───────────────────┘
```

1. **Vector semántico** — Convierte cada pregunta en un vector matemático usando embeddings
2. **Búsqueda por similitud** — Busca respuestas similares (≥88%) usando HNSW en pgvector
3. **Router de proveedores** — Si no hay caché, elige el proveedor más económico: **Groq → Gemini → OpenAI**
4. **Guarda para el futuro** — La nueva respuesta se almacena con su vector

📖 Explicación detallada: [docs/how-it-works.md](docs/how-it-works.md)

---

## 📊 Ahorro estimado por volumen

| Estudiantes/mes | Sin caché | Con caché | Ahorro |
|---|---|---|---|
| 100 | ~$1.50 | ~$0.50 | **67%** |
| 500 | ~$7.50 | ~$2.25 | **70%** |
| 1,000 | ~$15.00 | ~$4.50 | **70%** |
| 5,000 | ~$75.00 | ~$22.50 | **70%** |

*Estimados basados en gpt-4o-mini con 60% de tasa de acierto del caché*

---

## 🚀 Instalación rápida (5 minutos)

```bash
git clone https://github.com/Techcolca/edu-token-saver.git
cd edu-token-saver
npm install
cp .env.example .env
# Edita .env con tu API key (Groq es GRATIS: https://console.groq.com)
npm run example:tutor
```

### Elige tu tipo de caché

| Opción | Configuración | Ahorro | Persistente | Instalación |
|---|---|---|---|---|
| **Memoria** | *(ninguna)* | ~15-25% | ❌ | Nada |
| **SQLite** ⭐ recomendado | `SQLITE_PATH=./edu_cache.db` | ~30-45% | ✅ | `npm install better-sqlite3` |
| **pgvector** | `DATABASE_URL=...` + `OPENAI_API_KEY` | ~60-70% | ✅ | PostgreSQL gratis en [Neon](https://neon.tech) |

#### SQLite — más fácil para empezar

```bash
npm install better-sqlite3
echo "SQLITE_PATH=./edu_cache.db" >> .env
npm run setup:sqlite
npm run example:sqlite
```

#### PostgreSQL + pgvector — máximo ahorro

```env
DATABASE_URL=postgresql://usuario:contraseña@ep-xxx.neon.tech/neondb
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
```

```bash
npm run setup:db
```

📖 [Guía completa PostgreSQL](docs/setup-postgresql.md) · [Guía SQLite](docs/setup-sqlite.md)

---

## 💻 Uso en tu proyecto

### Lo más simple — una línea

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

ai.printSavings(); // → Ahorraste 820 tokens (67%)
```

### Tutor conversacional multi-turno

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

### Embeddings locales — sin OpenAI, completamente gratis

```typescript
import { pipeline } from "@xenova/transformers";

const extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,  // gratis
  databaseUrl: process.env.DATABASE_URL, // pgvector
  embeddingFn: async (text) => {
    const out = await extractor(text, { pooling: "mean", normalize: true });
    return Array.from(out.data);
  },
  embeddingDimension: 384,
});
```

📖 [Guía embeddings locales](docs/embeddings-locales.md)

---

## 🔗 Integración con LMS — Moodle y Canvas

Conecta directamente a tu Moodle o Canvas para que el tutor IA use el contenido real del curso.

### Moodle

```typescript
import { MoodleAdapter } from './src/lms/MoodleAdapter';

const moodle = new MoodleAdapter({
  baseUrl: process.env.MOODLE_BASE_URL!,
  wsToken: process.env.MOODLE_WS_TOKEN!,
});

const context = await moodle.getCourseContext(42); // ID del curso en Moodle
const respuesta = await ai.ask("¿Qué temas tiene este curso?", {
  systemPrompt: context.systemPrompt,
  contextKey: context.contextKey,
});
```

### Canvas

```typescript
import { CanvasAdapter } from './src/lms/CanvasAdapter';

const canvas = new CanvasAdapter({
  baseUrl: process.env.CANVAS_BASE_URL!,
  accessToken: process.env.CANVAS_ACCESS_TOKEN!,
});

const context = await canvas.getCourseContext("123456");
const session = ai.createSession({ systemPrompt: context.systemPrompt, contextKey: context.contextKey });
await session.chat("¿Cuáles son las tareas de esta semana?");
```

📖 [Guía completa de integración LMS](docs/lms-integration.md)

---

## 🧪 Ejemplos incluidos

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

## 🤝 Contribuir

¿Quieres mejorar EduTokenSaver? Lee [CONTRIBUTING.md](CONTRIBUTING.md).

Áreas donde más ayuda necesitamos:
- [ ] Ejemplos en Python (Flask / FastAPI)
- [ ] Integración con Google Classroom
- [ ] Integración con Blackboard
- [ ] Panel de estadísticas visual
- [ ] Integración con WhatsApp Business para educación

---

## 📦 Estructura del proyecto

```
edu-token-saver/
├── src/
│   ├── cache/
│   │   ├── SemanticCache.ts    # Caché con pgvector HNSW (70% ahorro)
│   │   ├── SqliteCache.ts      # Caché SQLite persistente (30-45% ahorro)
│   │   └── SimpleCache.ts      # Caché en memoria (sin instalación)
│   ├── lms/
│   │   ├── MoodleAdapter.ts    # Conector Moodle REST API
│   │   └── CanvasAdapter.ts    # Conector Canvas REST API
│   ├── router/
│   │   └── llmRouter.ts        # Router multi-proveedor con fallback
│   ├── session/
│   │   └── ChatSession.ts      # Sesiones multi-turno con historial
│   └── index.ts                # API principal (EduAI)
├── examples/                   # 7 ejemplos listos para correr
├── docs/                       # Guías detalladas
└── .env.example
```

---

## ❓ Preguntas frecuentes

<details>
<summary><b>¿Necesito pagar algo para usarlo?</b></summary>

No. Groq es completamente gratuito y Neon.tech tiene plan gratuito permanente. Puedes correr esto con **$0 de costo**.
</details>

<details>
<summary><b>¿El caché da respuestas incorrectas?</b></summary>

No. El umbral de similitud (88%) asegura que solo se reutilizan respuestas para preguntas muy similares. Para preguntas distintas, siempre llama al LLM.
</details>

<details>
<summary><b>¿Puedo usarlo sin OpenAI?</b></summary>

Sí. Con solo `GROQ_API_KEY` funciona con caché en memoria o SQLite. Para caché semántica sin OpenAI, usa `embeddingFn` con `@xenova/transformers`.
</details>

<details>
<summary><b>¿Funciona con mi tutor virtual existente?</b></summary>

Sí. Puedes integrar solo el `SemanticCache` o solo el `LLMRouter` en tu código actual — son módulos completamente independientes.
</details>

<details>
<summary><b>¿Soporta español, inglés y otros idiomas?</b></summary>

Sí. Los modelos de Groq (Llama 4) y OpenAI son multilingüe. La caché también funciona entre idiomas.
</details>

---

## 📄 Licencia

MIT — Libre para uso personal, educativo y comercial.

---

<div align="center">

**Hecho con ❤️ por [Techcolca](https://github.com/Techcolca)**

Basado en la tecnología de **[EduVirtual](https://eduvirtual.ca)** — Plataforma educativa IA para instituciones

*¿Lo usas en tu institución? [Abre un Issue](https://github.com/Techcolca/edu-token-saver/issues) y cuéntanos — nos encantaría saberlo.*

---

⭐ **Si este proyecto te ayuda a reducir costos, dale una estrella — ayuda a que más educadores lo encuentren** ⭐

</div>
