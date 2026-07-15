# 🎓 EduTokenSaver

**Reduce AI token usage by up to 70% in your educational tools**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0%2B-blue)](https://www.typescriptlang.org)
[![Groq](https://img.shields.io/badge/Groq-Free-orange)](https://console.groq.com)
[![EduVirtual](https://img.shields.io/badge/Used%20in-EduVirtual.ca-blueviolet)](https://eduvirtual.ca)

> Based on the semantic cache system battle-tested in production at **[EduVirtual](https://eduvirtual.ca)** — an AI educational platform for schools and universities.

---

## The Problem

In educational platforms, students ask **the same questions over and over again**:

```
Student A: "What is photosynthesis?"          → 800 tokens spent
Student B: "Explain photosynthesis"           → 820 tokens spent  ← same thing!
Student C: "How does photosynthesis work?"    → 790 tokens spent  ← same thing!
```

**Without EduTokenSaver:** 3 calls × 800 tokens = 2,400 tokens ($0.00036)  
**With EduTokenSaver:** 1 call + 2 from cache = 800 tokens ($0.00012) → **67% savings**

---

## How It Works

1. **Semantic vectors** — Converts each question into a high-dimensional vector (via OpenAI or local embeddings with `@xenova/transformers`)
2. **Similarity search** — When a new question arrives, uses HNSW index in pgvector to find similar cached answers (≥88% similarity)
3. **Provider router** — If no cache hit, picks the cheapest available provider: **Groq (free) → Gemini → OpenAI**
4. **Save for later** — Stores the new response with its vector for future queries

---

## Quick Start (5 minutes)

```bash
git clone https://github.com/Techcolca/edu-token-saver.git
cd edu-token-saver
npm install
cp .env.example .env
# Edit .env with your API key (Groq is FREE: https://console.groq.com)
npm run example:tutor
```

### Cache options — choose what fits your setup

EduTokenSaver automatically picks the best cache based on your `.env`:

| Option | Config needed | Savings | Persistent | Setup |
|---|---|---|---|---|
| **In-memory** | *(nothing)* | ~15-25% | ❌ | None |
| **SQLite** | `SQLITE_PATH=./edu_cache.db` | ~30-45% | ✅ | `npm install better-sqlite3` |
| **pgvector** | `DATABASE_URL` + `OPENAI_API_KEY` | ~60-70% | ✅ | Free PostgreSQL at [Neon](https://neon.tech) |

**SQLite — easiest persistent option (no PostgreSQL needed):**

```bash
npm install better-sqlite3
echo "SQLITE_PATH=./edu_cache.db" >> .env
npm run setup:sqlite
npm run example:sqlite
```

📖 Full guide: [docs/setup-sqlite.md](docs/setup-sqlite.md)

---

## Usage

### Simple single-turn question

```typescript
import { createEduAI } from './src/index';

const ai = createEduAI();

// First time: calls the LLM (~800 tokens)
const answer1 = await ai.ask("What is photosynthesis?", {
  systemPrompt: "You are a helpful biology tutor for high school students.",
  contextKey: "biology"
});

// Second time: answered from cache (0 tokens!) ✅
const answer2 = await ai.ask("Explain photosynthesis", {
  contextKey: "biology"
});

ai.printSavings(); // See how much you saved
```

### Multi-turn chat session (conversational tutor)

```typescript
const session = ai.createSession({
  contextKey: "biology-grade10",
  systemPrompt: "You are a patient biology tutor for 10th grade students.",
  maxHistoryTurns: 8,
});

await session.chat("What is mitosis?");
await session.chat("How is it different from meiosis?"); // remembers previous context
session.printHistory();
```

### Local embeddings — no OpenAI needed

```typescript
import { pipeline } from "@xenova/transformers";

const extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
const embeddingFn = async (text) => {
  const out = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(out.data);
};

const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,   // free
  databaseUrl: process.env.DATABASE_URL,  // pgvector
  embeddingFn,                            // no OPENAI_API_KEY needed
  embeddingDimension: 384,
});
```

📖 Full guide: [docs/embeddings-locales.md](docs/embeddings-locales.md)

---

## 🔗 LMS Integration — Moodle and Canvas

EduTokenSaver connects directly to your Moodle or Canvas instance so the AI tutor automatically has the real course content as context.

### Moodle

```typescript
import { MoodleAdapter } from './src/lms/MoodleAdapter';

const moodle = new MoodleAdapter({
  baseUrl: process.env.MOODLE_BASE_URL!,    // https://moodle.myschool.edu
  wsToken: process.env.MOODLE_WS_TOKEN!,    // from Moodle Web Services
  lang: "en",
});

// Test connection
const test = await moodle.testConnection();
console.log(test.message);

// Get course context (topics, resources, assignments)
const context = await moodle.getCourseContext(42); // Moodle course ID

// Ask the AI tutor grounded in real course content
const answer = await ai.ask("What topics does this course cover?", {
  systemPrompt: context.systemPrompt,  // real Moodle content
  contextKey: context.contextKey,      // "moodle-course-42"
});
```

### Canvas

```typescript
import { CanvasAdapter } from './src/lms/CanvasAdapter';

const canvas = new CanvasAdapter({
  baseUrl: process.env.CANVAS_BASE_URL!,          // https://canvas.instructure.com
  accessToken: process.env.CANVAS_ACCESS_TOKEN!,  // Canvas personal access token
  lang: "en",
});

const context = await canvas.getCourseContext("123456");

const session = ai.createSession({
  systemPrompt: context.systemPrompt,
  contextKey: context.contextKey,  // "canvas-course-123456"
});
await session.chat("What assignments are due this week?");
```

### Environment variables for LMS

```env
# Moodle
MOODLE_BASE_URL=https://moodle.myschool.edu
MOODLE_WS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Canvas
CANVAS_BASE_URL=https://canvas.instructure.com
CANVAS_ACCESS_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

📖 Step-by-step setup guide: [docs/lms-integration.md](docs/lms-integration.md)

---

## Supported Providers

| Provider | Cost | Models | Speed |
|---|---|---|---|
| **Groq** | **Free** | Llama 4 Scout, Llama 3.3 70B | ⚡⚡⚡ |
| OpenAI | ~$0.15/M tokens | gpt-4o-mini | ⚡⚡ |
| Gemini | ~$0.07/M tokens | gemini-2.0-flash | ⚡⚡⚡ |

---

## Examples

| Example | Command | Description |
|---|---|---|
| Virtual Tutor | `npm run example:tutor` | Biology tutor with per-subject caching |
| Assessment Generator | `npm run example:evaluaciones` | Quiz generator (MC, T/F, short answer) |
| Question Bank | `npm run example:banco` | Reusable bank by topic and competency |
| SQLite persistent | `npm run example:sqlite` | Cache that survives server restarts |
| Multi-turn session | `npm run example:multi-turno` | Conversational tutor with history |
| Moodle LMS | `npm run example:moodle` | Tutor connected to Moodle |
| Canvas LMS | `npm run example:canvas` | Tutor connected to Canvas |

---

## License

MIT — Free for personal, educational, and commercial use.

---

**Made with ❤️ by [Techcolca](https://github.com/Techcolca)**  
**Powered by the technology behind [EduVirtual](https://eduvirtual.ca)** — AI educational platform for institutions
