/**
 * LLM Router — EduTokenSaver
 *
 * Enruta cada llamada al proveedor disponible en este orden:
 *   1. Groq (GRATIS — llama-3.3-70b o llama-4-scout)
 *   2. Gemini (si GEMINI_API_KEY está configurada)
 *   3. OpenAI (gpt-4o-mini — fallback final)
 *
 * Si solo tienes una API key, úsala — el router se adapta automáticamente.
 * Para educadores sin presupuesto: solo necesitas GROQ_API_KEY (gratuita).
 *
 * Obtén tu clave gratuita de Groq en: https://console.groq.com
 */

import Groq from "groq-sdk";
import OpenAI from "openai";

export type LLMProvider = "groq" | "openai" | "gemini";
export type LLMTask = "simple" | "complex" | "document";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMOptions {
  task?: LLMTask;
  maxTokens?: number;
  temperature?: number;
  responseFormat?: "json" | "text";
  preferProvider?: LLMProvider;
}

export interface LLMResult {
  content: string;
  provider: LLMProvider;
  model: string;
  tokensIn: number;
  tokensOut: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface LLMRouterConfig {
  groqApiKey?: string;
  openaiApiKey?: string;
  geminiApiKey?: string;
}

const MODELS = {
  groq_simple:  "meta-llama/llama-4-scout-17b-16e-instruct",
  groq_complex: "llama-3.3-70b-versatile",
  openai:       "gpt-4o-mini",
  gemini:       "gemini-2.0-flash",
};

const COST_PER_MILLION: Record<string, { in: number; out: number }> = {
  [MODELS.groq_simple]:  { in: 0,    out: 0    },
  [MODELS.groq_complex]: { in: 0,    out: 0    },
  [MODELS.openai]:       { in: 0.15, out: 0.60 },
  [MODELS.gemini]:       { in: 0.07, out: 0.30 },
};

function computeCost(model: string, tokensIn: number, tokensOut: number): number {
  const rates = COST_PER_MILLION[model] ?? { in: 0.15, out: 0.60 };
  return (tokensIn * rates.in + tokensOut * rates.out) / 1_000_000;
}

export class LLMRouter {
  private groqClient: Groq | null = null;
  private openaiClient: OpenAI | null = null;
  private config: LLMRouterConfig;

  constructor(config: LLMRouterConfig) {
    this.config = config;

    if (config.groqApiKey) {
      this.groqClient = new Groq({ apiKey: config.groqApiKey });
    }
    if (config.openaiApiKey) {
      this.openaiClient = new OpenAI({ apiKey: config.openaiApiKey });
    }

    const available = [
      config.groqApiKey   ? "Groq ✅"   : "Groq ❌",
      config.geminiApiKey ? "Gemini ✅" : "Gemini ❌",
      config.openaiApiKey ? "OpenAI ✅" : "OpenAI ❌",
    ];
    console.log(`[EduTokenSaver] Proveedores: ${available.join(" | ")}`);

    if (!config.groqApiKey && !config.openaiApiKey && !config.geminiApiKey) {
      throw new Error(
        "Se necesita al menos una API key. Configura GROQ_API_KEY (gratuita) en tu .env"
      );
    }
  }

  private async callGroq(
    messages: LLMMessage[],
    options: LLMOptions
  ): Promise<LLMResult> {
    if (!this.groqClient) throw new Error("Groq no configurado");

    const model =
      options.task === "complex" ? MODELS.groq_complex : MODELS.groq_simple;

    const completion = await this.groqClient.chat.completions.create({
      model,
      messages: messages as any,
      max_tokens: options.maxTokens ?? 2000,
      temperature: options.temperature ?? 0.7,
      ...(options.responseFormat === "json"
        ? { response_format: { type: "json_object" } }
        : {}),
    });

    const tokensIn = completion.usage?.prompt_tokens ?? 0;
    const tokensOut = completion.usage?.completion_tokens ?? 0;

    return {
      content: completion.choices[0]?.message?.content ?? "",
      provider: "groq",
      model,
      tokensIn,
      tokensOut,
      totalTokens: tokensIn + tokensOut,
      estimatedCostUsd: computeCost(model, tokensIn, tokensOut),
    };
  }

  private async callGemini(
    messages: LLMMessage[],
    options: LLMOptions
  ): Promise<LLMResult> {
    if (!this.config.geminiApiKey) throw new Error("Gemini no configurado");

    // Dynamic import for optional dependency
    let GoogleGenerativeAI: any;
    try {
      const mod = await import("@google/generative-ai" as any);
      GoogleGenerativeAI = mod.GoogleGenerativeAI;
    } catch {
      throw new Error(
        "Instala @google/generative-ai: npm install @google/generative-ai"
      );
    }

    const client = new GoogleGenerativeAI(this.config.geminiApiKey);
    const systemMsg = messages.find((m) => m.role === "system")?.content ?? "";
    const userMsgs  = messages.filter((m) => m.role !== "system");
    const lastMsg   = userMsgs[userMsgs.length - 1]?.content ?? "";

    const model = client.getGenerativeModel({
      model: MODELS.gemini,
      generationConfig: {
        maxOutputTokens: options.maxTokens ?? 2000,
        temperature: options.temperature ?? 0.7,
      },
      ...(systemMsg ? { systemInstruction: systemMsg } : {}),
    } as any);

    const history = userMsgs.slice(0, -1).map((m: LLMMessage) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const chat = model.startChat({ history });

    let prompt = lastMsg;
    if (options.responseFormat === "json") {
      prompt += "\n\nResponde ÚNICAMENTE con JSON válido, sin texto adicional.";
    }

    const result = await chat.sendMessage(prompt);
    const meta = result.response.usageMetadata;
    const tokensIn  = meta?.promptTokenCount     ?? 0;
    const tokensOut = meta?.candidatesTokenCount ?? 0;

    return {
      content: result.response.text(),
      provider: "gemini",
      model: MODELS.gemini,
      tokensIn,
      tokensOut,
      totalTokens: tokensIn + tokensOut,
      estimatedCostUsd: computeCost(MODELS.gemini, tokensIn, tokensOut),
    };
  }

  private async callOpenAI(
    messages: LLMMessage[],
    options: LLMOptions
  ): Promise<LLMResult> {
    if (!this.openaiClient) throw new Error("OpenAI no configurado");

    const response = await this.openaiClient.chat.completions.create({
      model: MODELS.openai,
      messages: messages as any,
      max_tokens: options.maxTokens ?? 2000,
      temperature: options.temperature ?? 0.7,
      ...(options.responseFormat === "json"
        ? { response_format: { type: "json_object" } }
        : {}),
    });

    const tokensIn = response.usage?.prompt_tokens ?? 0;
    const tokensOut = response.usage?.completion_tokens ?? 0;

    return {
      content: response.choices[0]?.message?.content ?? "",
      provider: "openai",
      model: MODELS.openai,
      tokensIn,
      tokensOut,
      totalTokens: tokensIn + tokensOut,
      estimatedCostUsd: computeCost(MODELS.openai, tokensIn, tokensOut),
    };
  }

  /**
   * Llama al LLM con fallback automático: Groq → Gemini → OpenAI
   * Si preferProvider está definido, intenta ese proveedor primero,
   * luego continúa con los demás en orden estándar.
   */
  async callLLM(
    messages: LLMMessage[],
    options: LLMOptions = {}
  ): Promise<LLMResult> {
    const errors: string[] = [];

    // Mapa de nombre → función de llamada (solo proveedores configurados)
    type ProviderEntry = { name: LLMProvider; fn: () => Promise<LLMResult> };
    const available: ProviderEntry[] = [];
    if (this.config.groqApiKey)   available.push({ name: "groq",   fn: () => this.callGroq(messages, options) });
    if (this.config.geminiApiKey) available.push({ name: "gemini", fn: () => this.callGemini(messages, options) });
    if (this.config.openaiApiKey) available.push({ name: "openai", fn: () => this.callOpenAI(messages, options) });

    if (available.length === 0) {
      throw new Error("No hay proveedores configurados. Revisa tu .env");
    }

    // Si se prefiere un proveedor, reordena: primero el preferido, luego los demás
    let ordered: ProviderEntry[];
    if (options.preferProvider) {
      const preferred = options.preferProvider;
      const preferredEntry = available.find((p) => p.name === preferred);
      const rest = available.filter((p) => p.name !== preferred);
      ordered = preferredEntry ? [preferredEntry, ...rest] : available;
    } else {
      ordered = available;
    }

    for (const { name, fn } of ordered) {
      try {
        return await fn();
      } catch (err: any) {
        const msg = err?.message ?? "Error desconocido";
        errors.push(`[${name}] ${msg}`);
        console.warn(`[EduTokenSaver] ${name} falló, intentando siguiente...`, msg);
      }
    }

    throw new Error(`Todos los proveedores fallaron:\n${errors.join("\n")}`);
  }
}

export function createRouter(config?: Partial<LLMRouterConfig>): LLMRouter {
  return new LLMRouter({
    groqApiKey:   config?.groqApiKey   ?? process.env.GROQ_API_KEY,
    openaiApiKey: config?.openaiApiKey ?? process.env.OPENAI_API_KEY,
    geminiApiKey: config?.geminiApiKey ?? process.env.GEMINI_API_KEY,
  });
}
