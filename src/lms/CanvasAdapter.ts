/**
 * CanvasAdapter — Conector para Canvas LMS (Instructure)
 *
 * Usa la API REST de Canvas para obtener páginas, módulos y archivos
 * de un curso y convertirlos en contexto para el tutor IA.
 *
 * Requisitos en Canvas:
 *   1. Ir a Account → Settings → New Access Token
 *   2. Copiar el token generado a tu .env como CANVAS_TOKEN
 *   Ver: docs/lms-integration.md para la guía paso a paso
 *
 * Ejemplo:
 *   const canvas = new CanvasAdapter({
 *     baseUrl: "https://canvas.instructure.com",
 *     accessToken: process.env.CANVAS_TOKEN!,
 *   });
 *   const context = await canvas.getCourseContext("123456");
 *   const answer = await ai.ask("¿Cuál es la tarea de esta semana?", {
 *     systemPrompt: context.systemPrompt,
 *     contextKey: context.contextKey,
 *   });
 */

import { LmsAdapter, LmsCourse, LmsCourseContext, LmsTopic, LmsResource } from "./LmsAdapter";

export interface CanvasAdapterConfig {
  /** URL base de tu instancia Canvas, ej. "https://canvas.instructure.com" */
  baseUrl: string;
  /** Token de acceso personal de Canvas */
  accessToken: string;
  /** Idioma del system prompt generado (default: "es") */
  lang?: "es" | "en";
}

interface CanvasCourse {
  id: number;
  name: string;
  course_code?: string;
  public_description?: string;
}

interface CanvasPage {
  page_id?: number;
  url?: string;
  title: string;
  body?: string;
}

interface CanvasModule {
  id: number;
  name: string;
  items_count?: number;
  items_url?: string;
}

interface CanvasModuleItem {
  id: number;
  title: string;
  type: string;
  html_url?: string;
  content_id?: number;
}

interface CanvasAssignment {
  id: number;
  name: string;
  description?: string;
  due_at?: string;
}

export class CanvasAdapter extends LmsAdapter {
  readonly platform = "canvas" as const;
  private baseUrl: string;
  private accessToken: string;
  private lang: "es" | "en";

  constructor(config: CanvasAdapterConfig) {
    super();
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.accessToken = config.accessToken;
    this.lang = config.lang ?? "es";
  }

  private async callAPI<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(`${this.baseUrl}/api/v1${path}`);
    url.searchParams.set("per_page", "100");
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Canvas API error: HTTP ${res.status} — ${body.substring(0, 200)}`);
    }

    return res.json() as Promise<T>;
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    try {
      const data = await this.callAPI<{ name?: string; email?: string }>("/users/self");
      return {
        ok: true,
        message: `✅ Conectado a Canvas: ${this.baseUrl} (usuario: ${data.name ?? data.email ?? "?"})`,
      };
    } catch (err: any) {
      return { ok: false, message: `❌ Error de conexión Canvas: ${err.message}` };
    }
  }

  async listCourses(): Promise<LmsCourse[]> {
    const courses = await this.callAPI<CanvasCourse[]>("/courses", {
      enrollment_type: "teacher",
      state: "available",
    });
    return courses.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.public_description,
      topics: [],
    }));
  }

  async getCourseContext(courseId: string | number): Promise<LmsCourseContext> {
    const id = String(courseId);

    const [courseArr, pages, modules, assignments] = await Promise.allSettled([
      this.callAPI<CanvasCourse[]>(`/courses/${id}`),
      this.callAPI<CanvasPage[]>(`/courses/${id}/pages`),
      this.callAPI<CanvasModule[]>(`/courses/${id}/modules`),
      this.callAPI<CanvasAssignment[]>(`/courses/${id}/assignments`),
    ]);

    const courseInfo =
      courseArr.status === "fulfilled"
        ? (courseArr.value as unknown as CanvasCourse)
        : { id: Number(id), name: `Canvas Course ${id}` };

    const coursePages: CanvasPage[] = pages.status === "fulfilled" ? pages.value : [];
    const courseModules: CanvasModule[] = modules.status === "fulfilled" ? modules.value : [];
    const courseAssignments: CanvasAssignment[] =
      assignments.status === "fulfilled" ? assignments.value : [];

    const topics: LmsTopic[] = [];

    // Módulos → temas del curso
    if (courseModules.length > 0) {
      for (const mod of courseModules) {
        let items: CanvasModuleItem[] = [];
        try {
          items = await this.callAPI<CanvasModuleItem[]>(`/courses/${id}/modules/${mod.id}/items`);
        } catch {
          // Si no se pueden obtener los items, continuamos con el módulo vacío
        }
        topics.push({
          name: mod.name,
          resources: items.map((item) => ({
            name: item.title,
            type: mapCanvasType(item.type),
            url: item.html_url,
          })),
        });
      }
    }

    // Páginas → tema adicional si no hay módulos
    if (coursePages.length > 0 && topics.length === 0) {
      topics.push({
        name: this.lang === "en" ? "Course Pages" : "Páginas del Curso",
        resources: coursePages.map((p) => ({
          name: p.title,
          type: "page" as const,
          content: p.body ? stripHtml(p.body).substring(0, 500) : undefined,
        })),
      });
    }

    // Tareas/Assignments
    if (courseAssignments.length > 0) {
      topics.push({
        name: this.lang === "en" ? "Assignments" : "Tareas y Evaluaciones",
        resources: courseAssignments.map((a) => ({
          name: a.name + (a.due_at ? ` (Entrega: ${new Date(a.due_at).toLocaleDateString()})` : ""),
          type: "assignment" as const,
          content: a.description ? stripHtml(a.description).substring(0, 400) : undefined,
        })),
      });
    }

    const course: LmsCourse = {
      id: courseId,
      name: courseInfo.name ?? `Canvas Course ${id}`,
      description: courseInfo.public_description,
      topics,
    };

    return {
      contextKey: `canvas-course-${courseId}`,
      systemPrompt: this.buildSystemPrompt(course, this.lang),
      course,
    };
  }
}

function mapCanvasType(type: string): LmsResource["type"] {
  const map: Record<string, LmsResource["type"]> = {
    Page: "page",
    File: "file",
    ExternalUrl: "url",
    Assignment: "assignment",
    Quiz: "quiz",
  };
  return map[type] ?? "other";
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
