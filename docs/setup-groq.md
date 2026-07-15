# Cómo obtener tu API key de Groq (GRATIS)

Groq es un servicio de IA completamente **gratuito** que corre modelos como Llama 4 y Llama 3.3. Es perfecto para educadores con presupuesto limitado.

---

## Paso 1 — Crear cuenta en Groq

1. Ve a [console.groq.com](https://console.groq.com)
2. Haz clic en **"Sign Up"**
3. Puedes registrarte con Google, GitHub o email

---

## Paso 2 — Generar tu API key

1. Una vez dentro del dashboard, ve al menú lateral → **"API Keys"**
2. Haz clic en **"Create API Key"**
3. Dale un nombre (ej: "EduTokenSaver")
4. Copia la key que empieza con `gsk_`

---

## Paso 3 — Configurar en tu .env

```bash
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## Límites del plan gratuito de Groq

| Modelo | Tokens por minuto | Requests por día |
|---|---|---|
| Llama 4 Scout 17B | 30,000 | 1,000 |
| Llama 3.3 70B | 6,000 | 500 |

Para un tutor educativo con caché activa, estos límites son más que suficientes porque:
- La caché evita la mayoría de llamadas repetidas
- Los cursos no tienen miles de estudiantes simultáneos

---

## Si necesitas más capacidad

Opciones de pago de Groq (muy económicas):
- **Pay-as-you-go:** ~$0.06 por millón de tokens (Llama 4 Scout)
- Mucho más barato que OpenAI para el mismo volumen

---

## ¿Cuándo usar OpenAI en lugar de Groq?

Usa OpenAI cuando necesites:
- Respuestas más largas y detalladas (>4000 tokens)
- Mayor precisión en razonamiento complejo
- Análisis de documentos muy largos

EduTokenSaver usa Groq por defecto y cambia a OpenAI automáticamente como fallback si Groq falla o está saturado.
