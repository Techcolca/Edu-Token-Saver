<div align="center">

# 🎓 EduTokenSaver

### Reduce AI token costs by up to **70%** in your educational tools

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0%2B-blue)](https://www.typescriptlang.org)
[![Groq](https://img.shields.io/badge/Groq-Free-orange)](https://console.groq.com)
[![Stars](https://img.shields.io/github/stars/Techcolca/edu-token-saver?style=social)](https://github.com/Techcolca/edu-token-saver/stargazers)
[![EduVirtual](https://img.shields.io/badge/Battle--tested%20at-EduVirtual.ca-blueviolet)](https://eduvirtual.ca)

**🌐 [Versión en español →](README.md)**

</div>

> **Saving money with this?** ⭐ Star it — helps more educators find it.

---

> Battle-tested in production at **[EduVirtual](https://eduvirtual.ca)** — an AI-powered educational platform serving schools and universities.

---

## 📋 Table of Contents

- [The Problem](#-the-problem)
- [Who is this for?](#-who-is-this-for)
- [Why EduTokenSaver?](#-why-edutokensaver-and-not-something-else)
- [How it works](#-how-it-works)
- [Savings by volume](#-estimated-savings-by-volume)
- [Quick start](#-quick-start-5-minutes)
- [Usage](#-usage)
- [LMS Integration](#-lms-integration--moodle-and-canvas)
- [Examples](#-examples)
- [Contributing](#-contributing)

---

## 🔥 The Problem

In educational platforms, students ask **the same questions over and over again**:

```
Student A: "What is photosynthesis?"          → 800 tokens spent
Student B: "Explain photosynthesis"           → 820 tokens spent  ← same thing!
Student C: "How does photosynthesis work?"    → 790 tokens spent  ← same thing!
```

**Without EduTokenSaver:** 3 calls × 800 tokens = 2,400 tokens ($0.00036)
**With EduTokenSaver:** 1 call + 2 from cache = 800 tokens ($0.00012) → **67% savings**

With 1,000 active students per month, savings can exceed **60–70%** on tokens.

---

## 🎯 Who is this for?

| If you are a... | EduTokenSaver helps you... |
|---|---|
| 🏫 **Educational institution** | Slash OpenAI bills with hundreds of students |
| 👨‍💻 **EdTech developer** | Add semantic caching without building it from scratch |
| 🎓 **Education startup** | Scale without AI costs growing at the same rate |
| 🔬 **Researcher** | Reuse responses across repetitive experiments |
| 👨‍🏫 **Teacher with your own bot** | Make your tutor dramatically more cost-efficient |

---

## 🏆 Why EduTokenSaver and not something else?

| Feature | EduTokenSaver | Manual cache (dicts) | LangChain Cache | Generic Redis |
|---|:---:|:---:|:---:|:---:|
| Semantic similarity (not exact match) | ✅ | ❌ | ✅ | ❌ |
| Works with zero config | ✅ | ✅ | ❌ | ❌ |
| SQLite (no server needed) | ✅ | ❌ | ❌ | ❌ |
| Multi-provider router | ✅ | ❌ | ❌ | ❌ |
| Groq (free) built-in | ✅ | ❌ | ❌ | ❌ |
| Moodle/Canvas integration | ✅ | ❌ | ❌ | ❌ |
| Battle-tested in production | ✅ | — | ✅ | ✅ |
| Education-focused | ✅ | ❌ | ❌ | ❌ |

---

## ⚙️ How it works

```
Student question
       │
       ▼
┌──────────────────┐
│ Embedding vector │  ← OpenAI text-embedding or @xenova/transformers (local, free)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐   ≥ 88% similarity
│  Cache search    │──────────────────────► Cached response (0 tokens) ✅
└────────┬─────────┘
         │ no hit
         ▼
┌──────────────────┐
│   LLM Router     │  Groq (free) → Gemini → OpenAI
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│  Save to cache   │  Next student with a similar question pays nothing
└──────────────────┘
```

1. **Semantic vector** — Converts each question into a mathematical vector via embeddings
2. **Similarity search** — Finds answers with ≥88% similarity using HNSW index in pgvector
3. **Provider router** — On cache miss, picks cheapest available: **Groq (free) → Gemini → OpenAI**
4. **Save for later** — Stores the new response with its vector for future queries

📖 Deep dive: [docs/how-it-works.md](docs/how-it-works.md)

---

## 📊 Estimated savings by volume

| Students/month | Without cache | With cache | Savings |
|---|---|---|---|
| 100 | ~$1.50 | ~$0.50 | **67%** |
| 500 | ~$7.50 | ~$2.25 | **70%** |
| 1,000 | ~$15.00 | ~$4.50 | **70%** |
| 5,000 | ~$75.00 | ~$22.50 | **70%** |

*Estimates based on gpt-4o-mini at 60% cache hit rate*

---

## 🚀 Quick Start (5 minutes)

```bash
git clone https://github.com/Techcolca/edu-token-saver.git
cd edu-token-saver
npm install
cp .env.example .env
# Edit .env with your API key (Groq is FREE: https://console.groq.com)
npm run example:tutor
```

### Choose your cache backend

| Option | Config needed | Savings | Persistent | Setup |
|---|---|---|---|---|
| **In-memory** | *(nothing)* | ~15-25% | ❌ | None |
| **SQLite** ⭐ recommended | `SQLITE_PATH=./edu_cache.db` | ~30-45% | ✅ | `npm install better-sqlite3` |
| **pgvector** | `DATABASE_URL` + `OPENAI_API_KEY` | ~60-70% | ✅ | Free PostgreSQL at [Neon](https://neon.tech) |

#### SQLite — easiest persistent option (no PostgreSQL needed)

```bash
npm install better-sqlite3
echo "SQLITE_PATH=./edu_cache.db" >> .env
npm run setup:sqlite
npm run example:sqlite
```

#### PostgreSQL + pgvector — maximum savings

```env
DATABASE_URL=postgresql://user:password@ep-xxx.neon.tech/neondb
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
```

```bash
npm run setup:db
```

📖 [Full PostgreSQL guide](docs/setup-postgresql.md) · [SQLite guide](docs/setup-sqlite.md)

---

## 💻 Usage

### Simplest — one-liner setup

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

ai.printSavings(); // → Saved 820 tokens (67%)
```

### Multi-turn conversational tutor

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

### Local embeddings — completely free, no OpenAI needed

```typescript
import { pipeline } from "@xenova/transformers";

const extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,  // free
  databaseUrl: process.env.DATABASE_URL, // pgvector
  embeddingFn: async (text) => {
    const out = await extractor(text, { pooling: "mean", normalize: true });
    return Array.from(out.data);
  },
  embeddingDimension: 384,
});
```

📖 [Local embeddings guide](docs/embeddings-locales.md)

---

## 🔗 LMS Integration — Moodle and Canvas

Connect directly to your Moodle or Canvas instance so the AI tutor automatically uses real course content as context.

### Moodle

```typescript
import { MoodleAdapter } from './src/lms/MoodleAdapter';

const moodle = new MoodleAdapter({
  baseUrl: process.env.MOODLE_BASE_URL!,
  wsToken: process.env.MOODLE_WS_TOKEN!,
});

const context = await moodle.getCourseContext(42); // Moodle course ID

const answer = await ai.ask("What topics does this course cover?", {
  systemPrompt: context.systemPrompt,  // real Moodle content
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

const context = await canvas.getCourseContext("123456");
const session = ai.createSession({ systemPrompt: context.systemPrompt, contextKey: context.contextKey });
await session.chat("What assignments are due this week?");
```

📖 [Full LMS integration guide](docs/lms-integration.md)

---

## 🧪 Examples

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

## 🤝 Contributing

Want to improve EduTokenSaver? Read [CONTRIBUTING.md](CONTRIBUTING.md).

Areas where we need help most:
- [ ] Python examples (Flask / FastAPI)
- [ ] Google Classroom integration
- [ ] Blackboard integration
- [ ] Visual savings dashboard
- [ ] WhatsApp Business integration for education

---

## ❓ FAQ

<details>
<summary><b>Do I need to pay anything to use this?</b></summary>

No. Groq is completely free and Neon.tech has a permanent free tier. You can run this at **$0 cost**.
</details>

<details>
<summary><b>Can the cache return wrong answers?</b></summary>

No. The similarity threshold (88%) ensures responses are only reused for very similar questions. For distinct questions, it always calls the LLM.
</details>

<details>
<summary><b>Can I use it without OpenAI?</b></summary>

Yes. With just `GROQ_API_KEY` it works with in-memory or SQLite cache. For semantic cache without OpenAI, use `embeddingFn` with `@xenova/transformers`.
</details>

<details>
<summary><b>Can I integrate it into my existing tutor?</b></summary>

Yes. You can drop in just the `SemanticCache` or just the `LLMRouter` into your existing code — they are fully independent modules.
</details>

<details>
<summary><b>Does it support multiple languages?</b></summary>

Yes. Groq (Llama 4) and OpenAI models are multilingual. The cache also works across languages.
</details>

---

## 📄 License

MIT — Free for personal, educational, and commercial use.

---

<div align="center">

**Made with ❤️ by [Techcolca](https://github.com/Techcolca)**

Powered by the technology behind **[EduVirtual](https://eduvirtual.ca)** — AI educational platform for institutions

*Using this at your institution? [Open an Issue](https://github.com/Techcolca/edu-token-saver/issues) and tell us — we'd love to hear about it.*

---

⭐ **If this project saves you money, give it a star — it helps more educators find it** ⭐

</div>
