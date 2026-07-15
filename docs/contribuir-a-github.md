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

En tu terminal, ve a la carpeta `edu-token-saver` dentro de tu proyecto Replit:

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
- GitHub → Settings → Developer Settings → Personal access tokens → Generate new token
- Marca el permiso `repo` y copia el token

---

## Paso 4 — Activa GitHub Pages para la documentación (opcional)

1. En tu repositorio, ve a **Settings** → **Pages**
2. En "Source" selecciona **"Deploy from a branch"**
3. Selecciona la rama `main` y carpeta `/docs`
4. Haz clic en **Save**

En 2-3 minutos tendrás documentación en:
`https://TU_USUARIO.github.io/edu-token-saver`

---

## Paso 5 — Agrega temas para que te encuentren

En la página principal de tu repo, haz clic en el engranaje ⚙️ junto a "About" y agrega:

```
education ai llm token-saving openai groq semantic-cache edtech educators spanish
```

---

## Actualizaciones futuras

```bash
cd edu-token-saver
git add .
git commit -m "descripción corta del cambio"
git push
```

---

## Compartir en comunidades educativas

- **Reddit:** r/edtech, r/OpenAI, r/LocalLLaMA
- **LinkedIn:** hashtags #EdTech #AI #Educación #OpenSource
- **Twitter/X:** Etiqueta a @OpenAI y @GroqInc
