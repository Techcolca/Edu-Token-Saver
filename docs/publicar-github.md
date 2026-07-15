# Cómo publicar EduTokenSaver en GitHub

Sigue estos pasos para subir el repositorio a tu cuenta de GitHub y compartirlo con la comunidad.

---

## Paso 1 — Crea el repositorio en GitHub

1. Ve a [github.com](https://github.com) e inicia sesión
2. Haz clic en el botón **"+"** (arriba a la derecha) → **"New repository"**
3. Rellena los campos:
   - **Repository name:** `edu-token-saver`
   - **Description:** `Reduce hasta un 70% los tokens de IA en herramientas educativas`
   - **Visibility:** Public ✅ (para que sea gratuito y accesible)
   - **NO marques** "Add a README file" (ya tienes uno)
4. Haz clic en **"Create repository"**

---

## Paso 2 — Prepara la carpeta localmente

En tu terminal, ve a la carpeta `edu-token-saver` que está dentro de tu proyecto:

```bash
cd edu-token-saver
```

Inicializa Git en esa carpeta:

```bash
git init
git add .
git commit -m "feat: EduTokenSaver v1.0.0 — caché semántica para educadores"
```

---

## Paso 3 — Conecta con GitHub y sube

Reemplaza `TU_USUARIO` con tu nombre de usuario de GitHub:

```bash
git remote add origin https://github.com/TU_USUARIO/edu-token-saver.git
git branch -M main
git push -u origin main
```

Si te pide contraseña, usa tu **Personal Access Token** de GitHub (no tu contraseña normal):
- Ve a GitHub → Settings → Developer Settings → Personal access tokens → Generate new token
- Marca el permiso `repo` y copia el token

---

## Paso 4 — Activa GitHub Pages para la documentación (opcional)

1. En tu repositorio de GitHub, ve a **Settings** → **Pages**
2. En "Source" selecciona **"Deploy from a branch"**
3. Selecciona la rama `main` y carpeta `/docs`
4. Haz clic en **Save**

En 2-3 minutos tendrás un sitio web en:
`https://TU_USUARIO.github.io/edu-token-saver`

---

## Paso 5 — Agrega temas para que te encuentren

En la página principal de tu repositorio, haz clic en el ícono de engranaje ⚙️ junto a "About" y agrega estos topics:

```
education ai llm token-saving openai groq semantic-cache edtech educators spanish
```

---

## Paso 6 — Haz el repositorio más visible

Agrega una buena descripción en el repo:
> 🎓 Reduce hasta 70% los tokens de IA en herramientas educativas. Caché semántica para OpenAI, Groq y Gemini. Gratis para educadores.

Agrega el link al README en tu perfil de GitHub.

---

## Actualizaciones futuras

Cuando hagas mejoras al código, sube los cambios así:

```bash
cd edu-token-saver
git add .
git commit -m "fix: descripción corta del cambio"
git push
```

---

## Compartir en comunidades educativas

Una vez publicado, comparte el link en:
- **Reddit:** r/edtech, r/OpenAI, r/LocalLLaMA
- **LinkedIn:** Con hashtags #EdTech #AI #Educación #OpenSource
- **Twitter/X:** Etiqueta a @OpenAI y @GroqInc
- **Comunidades de Slack/Discord** de desarrolladores de EdTech

---

¿Necesitas ayuda con algo específico? Abre un issue en el repositorio.
