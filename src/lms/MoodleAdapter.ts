/**
 * MoodleAdapter — Conector para Moodle LMS
 *
 * Usa los Servicios Web REST de Moodle para obtener contenido de cursos
 * y convertirlo en contexto para el tutor IA.
 *
 * Requisitos en Moodle:
 *   1. Activar Servicios Web: Administración → Plugins → Servicios Web
 *   2. Habilitar el protocolo REST
 *   3. Crear un token de usuario con permisos de lectura
 *   Ver: docs/lms-integration.md para la guía paso a paso
 *
 * Ejemplo:
 *   const moodle = new MoodleAdapter({
 *     baseUrl: "https://moodle.miescuela.edu",
 *     wsToken: process.env.MOODLE_TOKEN!,
 *   });
 *   const context = await moodle.getCourseContext(42);
 *   const answer = await ai.ask("¿Qué es la fotosíntesis?", {
 *     systemPrompt: context.systemPrompt,
 *     contextKey: context.contextKey,
 *   });
 */

import { LmsAdapter, LmsCourse, LmsCourseContext, LmsTopic, LmsResource } from "./LmsAdapter";

export interface MoodleAdapterConfig {
  /** URL base de tu Moodle, ej. "https://moodle.miescuela.edu" */
  baseUrl: string;
  /** Token de servicios web de Moodle */
  wsToken: string;
  /** Idioma del system prompt generado (default: "es") */
  lang?: "es" | "en";
}

interface MoodleSection {
  id: number;
  name: string;
  modules?: MoodleModule[];
}

interface MoodleModule {
  id: number;
  name: string;
  modname: string;
  url?: string;
  contents?: Array<{ filename: string; fileurl: string; mimetype?: string }>;
  description?: string;
}

interface MoodleCourseInfo {
  id: number;
  fullname: string;
  summary?: string;
}

export class MoodleAdapter extends LmsAdapter {
  readonly platform = "moodle" as const;
  private baseUrl: string;
  private wsToken: string;
  private lang: "es" | "en";

  constructor(config: MoodleAdapterConfig) {
    super();
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.wsToken = config.wsToken;
    this.lang = config.lang ?? "es";
  }

  private async callWS(fn: string, params: Record<string, string | number>): Promise<any> {
    const url = new URL(`${this.baseUrl}/webservice/rest/server.php`);
    url.searchParams.set("wstoken", this.wsToken);
    url.searchParams.set("wsfunction", fn);
    url.searchParams.set("moodlewsrestformat", "json");
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v));
    }

    const res = await fetch(url.toString(), {
      headers: { "Accept": "application/json" },
    });

    if (!res.ok) {
      throw new Error(`Moodle API error: HTTP ${res.status}`);
    }

    const data = await res.json() as any;

    if (data?.exception) {
      throw new Error(`Moodle error: ${data.message ?? data.exception}`);
    }

    return data;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const data = await this.callWS("core_webservice_get_site_info", {});
      return {
        ok: true,
        message: `✅ Conectado a Moodle: ${data.sitename ?? this.baseUrl} (usuario: ${data.fullname ?? "?"})`,
      };
    } catch (err: any) {
      return { ok: false, message: `❌ Error de conexión Moodle: ${err.message}` };
    }
  }

  async listCourses(): Promise<LmsCourse[]> {
    const data = await this.callWS("core_course_get_courses", {});
    const courses: MoodleCourseInfo[] = Array.isArray(data) ? data : [];
    return courses
      .filter((c) => c.id !== 1) // excluye el "sitio" raíz de Moodle
      .map((c) => ({
        id: c.id,
        name: c.fullname,
        description: c.summary ? stripHtml(c.summary) : undefined,
        topics: [],
      }));
  }

  async getCourseContext(courseId: string | number): Promise<LmsCourseContext> {
    const sections: MoodleSection[] = await this.callWS("core_course_get_contents", {
      courseid: String(courseId),
    });

    let courseName = `Curso Moodle ${courseId}`;
    try {
      const info: MoodleCourseInfo[] = await this.callWS("core_course_get_courses", {
        "options[ids][0]": String(courseId),
      });
      if (info?.length > 0) courseName = info[0].fullname;
    } catch {
      // El nombre del curso no es crítico
    }

    const topics: LmsTopic[] = sections
      .filter((s) => s.name && s.name !== "General")
      .map((s) => ({
        name: s.name,
        resources: (s.modules ?? []).map((m) => mapMoodleModule(m)),
      }))
      .filter((t) => t.resources.length > 0);

    const course: LmsCourse = {
      id: courseId,
      name: courseName,
      topics,
    };

    return {
      contextKey: `moodle-course-${courseId}`,
      systemPrompt: this.buildSystemPrompt(course, this.lang),
      course,
    };
  }
}

function mapMoodleModule(m: MoodleModule): LmsResource {
  const typeMap: Record<string, LmsResource["type"]> = {
    page: "page",
    resource: "file",
    url: "url",
    assign: "assignment",
    quiz: "quiz",
  };
  return {
    name: m.name,
    type: typeMap[m.modname] ?? "other",
    content: m.description ? stripHtml(m.description) : undefined,
    url: m.url,
  };
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}
