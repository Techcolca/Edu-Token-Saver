/**
 * LmsAdapter — Interfaz base para conectores LMS
 *
 * Define el contrato que deben cumplir todos los adaptadores LMS
 * (Moodle, Canvas, etc.) para integrarse con EduTokenSaver.
 *
 * Flujo típico:
 *   const adapter = new MoodleAdapter({ ... });
 *   const context = await adapter.getCourseContext(courseId);
 *   const ai = createEduAI({ ... });
 *   const answer = await ai.ask(pregunta, {
 *     systemPrompt: context.systemPrompt,
 *     contextKey: context.contextKey,
 *   });
 */

export interface LmsCourse {
  id: string | number;
  name: string;
  description?: string;
  topics: LmsTopic[];
}

export interface LmsTopic {
  name: string;
  resources: LmsResource[];
}

export interface LmsResource {
  name: string;
  type: "page" | "file" | "url" | "assignment" | "quiz" | "other";
  content?: string;
  url?: string;
}

export interface LmsCourseContext {
  /** Llave de contexto para el caché (ej. "moodle-course-42") */
  contextKey: string;
  /** System prompt listo para pasar al LLM con el contenido del curso */
  systemPrompt: string;
  /** Datos crudos del curso por si quieres procesarlos tú mismo */
  course: LmsCourse;
}

export abstract class LmsAdapter {
  abstract readonly platform: "moodle" | "canvas";

  /**
   * Verifica que la conexión con el LMS funciona.
   * Útil para diagnóstico al iniciar la aplicación.
   */
  abstract testConnection(): Promise<{ ok: boolean; message: string }>;

  /**
   * Obtiene la lista de cursos disponibles.
   */
  abstract listCourses(): Promise<LmsCourse[]>;

  /**
   * Obtiene el contexto completo de un curso para alimentar al tutor IA.
   * El `systemPrompt` resultante incluye nombre, temas y recursos del curso.
   */
  abstract getCourseContext(courseId: string | number): Promise<LmsCourseContext>;

  /**
   * Convierte un LmsCourse en un system prompt listo para el LLM.
   * Shared entre todos los adaptadores.
   */
  protected buildSystemPrompt(course: LmsCourse, lang: "es" | "en" = "es"): string {
    const topics = course.topics
      .map((t) => {
        const resources = t.resources
          .map((r) => {
            let line = `    - ${r.name} (${r.type})`;
            if (r.content && r.content.length > 0) {
              line += `\n      Contenido: ${r.content.substring(0, 400).replace(/\n/g, " ")}...`;
            }
            return line;
          })
          .join("\n");
        return `  📚 ${t.name}:\n${resources}`;
      })
      .join("\n\n");

    if (lang === "en") {
      return (
        `You are an AI tutor for the course "${course.name}".\n\n` +
        `Course content:\n${topics}\n\n` +
        `Answer student questions clearly and concisely, based on the course material above. ` +
        `If the question is outside the scope of this course, politely redirect the student.`
      );
    }

    return (
      `Eres un tutor de IA para el curso "${course.name}".\n\n` +
      `Contenido del curso:\n${topics}\n\n` +
      `Responde las preguntas de los estudiantes de forma clara y concisa, basándote en el ` +
      `material del curso. Si la pregunta está fuera del alcance del curso, redirige al estudiante.`
    );
  }
}
