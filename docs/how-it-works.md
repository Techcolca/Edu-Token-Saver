# ¿Cómo funciona EduTokenSaver?

## El problema: tokens desperdiciados en educación

En plataformas educativas, los estudiantes hacen preguntas muy similares constantemente:

| Estudiante 1 | Estudiante 2 | Estudiante 3 |
|---|---|---|
| "¿Qué es la fotosíntesis?" | "Explica la fotosíntesis" | "¿Cómo funciona la fotosíntesis?" |

Sin caché: **3 llamadas al LLM = 3x tokens gastados**

Con EduTokenSaver: **1 llamada al LLM + 2 del caché = ~70% ahorro**

---

## La solución: Caché semántica

### Paso 1 — Convertir texto en vectores

Cada pregunta se convierte en un "vector" (lista de 1536 números) usando OpenAI Embeddings.

Preguntas similares producen vectores parecidos:

```
"¿Qué es la fotosíntesis?" → [0.23, -0.45, 0.12, ...]
"Explica la fotosíntesis"  → [0.25, -0.43, 0.14, ...]  ← muy similar!
"¿Qué es la mitosis?"      → [0.89, -0.02, 0.67, ...]  ← diferente
```

### Paso 2 — Buscar en la base de datos

Cuando llega una nueva pregunta, el sistema busca en PostgreSQL si ya existe una respuesta similar usando la extensión **pgvector**:

```sql
SELECT response, 1 - (embedding <=> nuevo_vector) AS similitud
FROM edu_cache
WHERE 1 - (embedding <=> nuevo_vector) >= 0.88
ORDER BY similitud DESC
LIMIT 1;
```

Si similitud ≥ 0.88 (88%) → devuelve la respuesta guardada (0 tokens)

### Paso 3 — Guardar nuevas respuestas

Si no hay coincidencia, se llama al LLM y se guarda la respuesta + su vector para futuras consultas.

---

## El router de proveedores

El sistema elige automáticamente el proveedor más económico disponible:

```
Groq (gratis) → Gemini (barato) → OpenAI (calidad máxima)
```

| Proveedor | Costo por 1M tokens | Velocidad | Calidad |
|---|---|---|---|
| **Groq Llama-4** | **$0 (gratis)** | ⚡ Muy rápido | ★★★★ |
| **Groq Llama-3.3** | **$0 (gratis)** | ⚡ Rápido | ★★★★★ |
| Gemini 2.0 Flash | ~$0.07 | ⚡ Rápido | ★★★★ |
| OpenAI gpt-4o-mini | ~$0.15 | ⚡ Rápido | ★★★★★ |

**Recomendación para educadores:** Empieza con Groq (100% gratis) y agrega OpenAI solo si necesitas mayor calidad.

---

## Umbral de similitud

El parámetro `SIMILARITY_THRESHOLD` (default: 0.88) controla qué tan similar debe ser una pregunta para usar el caché:

| Threshold | Comportamiento |
|---|---|
| `0.95` | Solo responde del caché si las preguntas son casi idénticas |
| `0.88` | **Recomendado** — responde preguntas sinónimas del caché |
| `0.75` | Agrupa preguntas sobre el mismo tema (puede dar respuestas menos precisas) |
| `0.60` | Muy agresivo — muchas respuestas del caché, menos precisión |

---

## Ejemplo visual del ahorro

```
Semana 1 (sin caché):
  Estudiante 1: "¿Qué es la fotosíntesis?" → LLM → 800 tokens
  Estudiante 2: "Explica la fotosíntesis"  → LLM → 820 tokens
  Estudiante 3: "¿Cómo es la fotosíntesis?"→ LLM → 790 tokens
  TOTAL: 2,410 tokens = $0.00036 USD

Semana 1 (con EduTokenSaver):
  Estudiante 1: "¿Qué es la fotosíntesis?" → LLM → 800 tokens  ← guardado
  Estudiante 2: "Explica la fotosíntesis"  → CACHÉ → 0 tokens  ✅
  Estudiante 3: "¿Cómo es la fotosíntesis?"→ CACHÉ → 0 tokens  ✅
  TOTAL: 800 tokens = $0.00012 USD

Ahorro: 67% en tokens, 67% en costo
```

Con 1,000 estudiantes y preguntas repetidas frecuentes → ahorro del 60-70%.
