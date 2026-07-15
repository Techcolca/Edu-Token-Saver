/**
 * Ejemplo 3: Banco de Preguntas con reutilización inteligente
 *
 * Genera un banco de preguntas para un tema y lo reutiliza cuando
 * el mismo tema se solicita de nuevo — incluso con palabras distintas.
 *
 * Caso real: Un profesor pide "preguntas de matemáticas para 5to grado"
 * y otro profesor pide "ejercicios de aritmética para quinto grado".
 * Con caché semántica → la segunda petición es GRATIS.
 *
 * Cómo correr:
 *   npm run example:banco
 */

import "dotenv/config";
import { createEduAI } from "../src/index";

interface BankQuestion {
  pregunta: string;
  tipo: "multiple_choice" | "true_false" | "short_answer";
  opciones?: string[];
  respuestaCorrecta: string;
  explicacion: string;
  dificultad: "facil" | "media" | "dificil";
  competencia: string;
  puntos: number;
}

async function generarBanco(
  ai: ReturnType<typeof createEduAI>,
  tema: string,
  cantidad: number,
  materia: string
): Promise<BankQuestion[]> {
  const prompt = `Genera ${cantidad} preguntas variadas para un banco de evaluación sobre "${tema}" en la materia de ${materia}.

TIPOS (mezcla obligatoria):
- 50% selección múltiple (tipo: "multiple_choice") con 4 opciones
- 25% verdadero/falso (tipo: "true_false")
- 25% respuesta corta (tipo: "short_answer")

Responde SOLO en JSON:
{
  "preguntas": [
    {
      "pregunta": "texto",
      "tipo": "multiple_choice",
      "opciones": ["A","B","C","D"],
      "respuestaCorrecta": "A",
      "explicacion": "razón",
      "dificultad": "media",
      "competencia": "Comprensión conceptual",
      "puntos": 10
    }
  ]
}`;

  const respuesta = await ai.ask(prompt, {
    systemPrompt:
      "Eres un experto en evaluación educativa. Genera bancos de preguntas variadas, claras y pedagógicamente válidas. Responde SOLO en JSON.",
    contextKey: `banco-${materia}-${tema}`,
    llmOptions: { responseFormat: "json", maxTokens: 4000, task: "complex" },
  });

  try {
    const jsonMatch = respuesta.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return parsed.preguntas ?? [];
    }
  } catch {
    console.warn("Error parseando JSON del banco");
  }
  return [];
}

async function main() {
  const ai = createEduAI();

  console.log("\n🎓 EduTokenSaver — Ejemplo: Banco de Preguntas");
  console.log("─".repeat(55));

  const solicitudes = [
    { tema: "Fracciones y decimales", materia: "Matemáticas", cantidad: 8 },
    { tema: "La fotosíntesis",        materia: "Ciencias Naturales", cantidad: 6 },
    { tema: "Fracciones y decimales", materia: "Matemáticas", cantidad: 8 },
    { tema: "La fotosíntesis",        materia: "Ciencias Naturales", cantidad: 6 },
  ];

  for (const sol of solicitudes) {
    console.log(`\n📚 Banco: "${sol.tema}" (${sol.materia}) — ${sol.cantidad} preguntas`);

    const preguntas = await generarBanco(ai, sol.tema, sol.cantidad, sol.materia);

    if (preguntas.length > 0) {
      const tipos = preguntas.reduce(
        (acc, p) => {
          acc[p.tipo] = (acc[p.tipo] ?? 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );

      console.log(`   ✅ ${preguntas.length} preguntas generadas`);
      console.log(`   Tipos: ${JSON.stringify(tipos)}`);
      console.log(`   Ejemplo: "${preguntas[0]?.pregunta.substring(0, 80)}..."`);
    } else {
      console.log("   ⚠️  Sin preguntas (revisa tu API key)");
    }

    await new Promise((r) => setTimeout(r, 400));
  }

  console.log("\n💡 Las solicitudes repetidas vinieron del caché — 0 tokens gastados:");
  ai.printSavings();
}

main().catch(console.error);
