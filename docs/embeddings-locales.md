# Embeddings locales — SemanticCache sin OpenAI

Si no tienes `OPENAI_API_KEY`, puedes usar `SemanticCache` con embeddings generados localmente
usando [`@xenova/transformers`](https://github.com/xenova/transformers.js).
Esto es completamente **gratuito** y funciona sin ninguna API externa.

## Instalación

```bash
npm install @xenova/transformers
```

## Ejemplo completo

```typescript
import { pipeline } from "@xenova/transformers";
import { createEduAI } from "edu-token-saver";

// 1. Crea el generador de embeddings local (384 dims — MiniLM)
const extractor = await pipeline(
  "feature-extraction",
  "Xenova/all-MiniLM-L6-v2"
);

const embeddingFn = async (text: string): Promise<number[]> => {
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as Float32Array);
};

// 2. Crea EduAI con tu función de embedding personalizada
const ai = createEduAI({
  groqApiKey: process.env.GROQ_API_KEY,   // router gratis con Groq
  databaseUrl: process.env.DATABASE_URL,  // tu PostgreSQL con pgvector
  embeddingFn,                            // embeddings locales (sin OpenAI)
  embeddingDimension: 384,               // MiniLM usa 384 en lugar de 1536
  similarityThreshold: 0.85,             // ajusta según el modelo
});

// 3. Úsalo igual que siempre
const answer = await ai.ask("¿Qué es la fotosíntesis?", {
  contextKey: "biologia",
});
console.log(answer);
ai.printSavings();
```

## Comparación de modelos de embedding

| Modelo | Dims | Tamaño | Calidad | Velocidad |
|--------|------|--------|---------|-----------|
| `Xenova/all-MiniLM-L6-v2` | 384 | ~23 MB | Buena | Muy rápido |
| `Xenova/all-mpnet-base-v2` | 768 | ~438 MB | Muy buena | Moderado |
| `Xenova/multilingual-e5-small` | 384 | ~118 MB | Buena (multilingüe) | Rápido |
| OpenAI `text-embedding-3-small` | 1536 | API | Excelente | Depende de red |

> **Recomendación para español/multilingüe:** usa `Xenova/multilingual-e5-small`
> con `embeddingDimension: 384` y `similarityThreshold: 0.83`.

## Usando sesiones multi-turno sin OpenAI

```typescript
const session = ai.createSession({
  contextKey: "quimica-grado11",
  systemPrompt: "Eres un tutor de química para estudiantes de bachillerato.",
});

const r1 = await session.chat("¿Qué es un enlace covalente?");
const r2 = await session.chat("¿Y un enlace iónico? ¿En qué se diferencia?");
const r3 = await session.chat("Dame un ejemplo de cada uno");

session.printHistory();
ai.printSavings();
```

## Nota sobre pgvector

El índice HNSW que usa EduTokenSaver v2 requiere **pgvector >= 0.5.0**.
Para verificar tu versión:

```sql
SELECT extversion FROM pg_extension WHERE extname = 'vector';
```

Si tu versión es anterior a 0.5.0, el sistema usa automáticamente IVFFlat como fallback.
Railway y Supabase ya incluyen pgvector >= 0.5.0 por defecto.
