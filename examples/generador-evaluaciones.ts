/**
 * Ejemplo 2: Generador de Evaluaciones con caché por tema
 *
 * Genera evaluaciones educativas mezclando 3 tipos de preguntas:
 *   - Selección múltiple (50%)
 *   - Verdadero/Falso (25%)
 *   - Respuesta corta (25%)
 *
 * Si ya generaste una evaluación sobre "fotosíntesis" antes,
 * la próxima vez sale del caché instantáneamente (0 tokens).
 *
 * Cómo correr:
 *   npm run example:evaluaciones
 */

import "dotenv/config";
import { createEduAI } from "../src/index";

interface Pregunta {
  id: string;
  pregunta: string;
  tipo: "multiple_choice" | "true_false" | "short_answer";
  opciones?: string[];
  respuestaCorrecta: string;
  explicacion: string;
  dificultad: "facil" | "media" | "dificil";
  puntos: number;
}

interface Evaluacion {
  titulo: string;
  descripcion: string;
  tiempoEstimadoMinutos: number;
  preguntas: Pregunta[];
}

async function generarEvaluacion(
  ai: ReturnType<typeof createEduAI>,
  tema: string,
  numPreguntas: number,
  dificultad: "facil" | "media" | "dificil" = "media"
): Promise<Evaluacion> {
  const mc = Math.round(numPreguntas * 0.5);
  const tf = Math.round(numPreguntas * 0.25);
  const sa = numPreguntas - mc - tf;

  const prompt = `Genera una evaluación educativa sobre "${tema}" con ${numPreguntas} preguntas.

DISTRIBUCIÓN OBLIGATORIA:
- ${mc} preguntas de selección múltiple (type: "multiple_choice")
- ${tf} preguntas verdadero/falso (type: "true_false")  
- ${sa} preguntas de respuesta corta (type: "short_answer")
Dificultad: ${dificultad}

Responde SOLO en JSON válido con esta estructura exacta:
{
  "titulo": "Evaluación de ${tema}",
  "descripcion": "Descripción breve",
  "tiempoEstimadoMinutos": 20,
  "preguntas": [
    {
      "id": "q1",
      "pregunta": "Texto de la pregunta",
      "tipo": "multiple_choice",
      "opciones": ["A", "B", "C", "D"],
      "respuestaCorrecta": "A",
      "explicacion": "Por qué A es correcta",
      "dificultad": "${dificultad}",
      "puntos": 10
    }
  ]
}`;

  const respuesta = await ai.ask(prompt, {
    systemPrompt:
      "Eres un experto pedagogo. Crea evaluaciones educativas variadas y claras. Responde SOLO en JSON válido.",
    contextKey: `evaluacion-${tema}-${dificultad}`,
    llmOptions: { responseFormat: "json", maxTokens: 3000, task: "complex" },
  });

  try {
    const jsonMatch = respuesta.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as Evaluacion;
    }
  } catch {
    console.warn("Error parseando JSON, devolviendo estructura vacía");
  }

  return {
    titulo: `Evaluación de ${tema}`,
    descripcion: "Error generando evaluación",
    tiempoEstimadoMinutos: 20,
    preguntas: [],
  };
}

async function main() {
  const ai = createEduAI();

  const temas = [
    { tema: "La Célula y sus Organelos", dificultad: "media" as const },
    { tema: "La Revolución Francesa",    dificultad: "facil" as const },
    { tema: "Álgebra Lineal Básica",     dificultad: "dificil" as const },
    { tema: "La Célula y sus Organelos", dificultad: "media" as const },
  ];

  console.log("\n🎓 EduTokenSaver — Ejemplo: Generador de Evaluaciones");
  console.log("─".repeat(55));

  for (const { tema, dificultad } of temas) {
    console.log(`\n📋 Generando evaluación: "${tema}" (${dificultad})...`);

    const evaluacion = await generarEvaluacion(ai, tema, 6, dificultad);

    console.log(`✅ "${evaluacion.titulo}" — ${evaluacion.preguntas.length} preguntas`);

    const tipos = evaluacion.preguntas.reduce(
      (acc, p) => {
        acc[p.tipo] = (acc[p.tipo] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );
    console.log(`   Tipos: ${JSON.stringify(tipos)}`);

    if (evaluacion.preguntas[0]) {
      console.log(
        `   Primera pregunta: "${evaluacion.preguntas[0].pregunta.substring(0, 80)}..."`
      );
    }

    await new Promise((r) => setTimeout(r, 500));
  }

  ai.printSavings();
}

main().catch(console.error);
