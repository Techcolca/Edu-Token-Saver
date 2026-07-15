/**
 * Ejemplo 1: Tutor Virtual con caché semántica
 *
 * Este ejemplo muestra cómo un tutor virtual puede responder miles de
 * preguntas de estudiantes sin gastar tokens repetidamente.
 *
 * Caso real: En un curso con 100 estudiantes, si 40 de ellos preguntan
 * "¿qué es la célula?" con distintas palabras, solo se gasta tokens UNA vez.
 *
 * Cómo correr:
 *   npm run example:tutor
 */

import "dotenv/config";
import { createEduAI } from "../src/index";

async function main() {
  const ai = createEduAI();

  const preguntasBiologia = [
    "¿Qué es la fotosíntesis?",
    "Explica la fotosíntesis",               // Similar → viene del caché
    "¿Cómo funciona la fotosíntesis?",        // Similar → viene del caché
    "¿Qué es la mitosis?",
    "¿Cuál es la diferencia entre mitosis y meiosis?",
    "Explica el proceso de la mitosis",        // Similar a la anterior → caché
    "¿Qué es el ADN?",
    "¿Para qué sirve el ADN en la célula?",    // Similar → caché
  ];

  console.log("\n🎓 EduTokenSaver — Ejemplo: Tutor Virtual de Biología");
  console.log("─".repeat(55));

  for (const pregunta of preguntasBiologia) {
    console.log(`\n❓ Estudiante: "${pregunta}"`);

    const respuesta = await ai.ask(pregunta, {
      systemPrompt:
        "Eres un tutor de biología para estudiantes de secundaria. " +
        "Da respuestas claras y concisas en máximo 3 párrafos cortos. " +
        "Usa ejemplos de la vida cotidiana.",
      contextKey: "biologia-secundaria",
    });

    console.log(`📚 Tutor: ${respuesta.substring(0, 200)}...`);

    await new Promise((r) => setTimeout(r, 500));
  }

  ai.printSavings();
}

main().catch(console.error);
