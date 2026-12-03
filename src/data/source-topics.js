// Reviewed source metadata only. Never import curriculum text into the web bundle.
import { programmingTopics } from "./programming-basics.js";
export const sourceTopics = [
  {
    id: "programming-console",
    folder: "01-entorno-y-entrada-salida",
    materialCount: 10,
    titles: { es: "Entorno y entrada/salida", en: "Environment and input/output" },
    prepared: false,
  },
  {
    id: "programming-types",
    folder: "02-variables-constantes-y-tipos",
    materialCount: 13,
    titles: { es: "Variables, constantes y tipos", en: "Variables, constants and types" },
    prepared: false,
    registerProgress: true,
  },
  ...[
    [3, "operators", 13],
    [4, "conditionals", 21],
    [5, "loops", 15],
    [6, "functions", 16],
    [7, "strings", 17],
    [8, "arrays", 35],
    [9, "collections", 17],
    [10, "validation", 14],
    [11, "files", 7],
    [12, "library", 8],
    [13, "modules", 8],
    [14, "debugging", 7],
    [15, "integration", 11],
  ].map(([number, slug, materialCount]) => {
    const topic = programmingTopics.find((topic) => topic.number === number);
    return {
      id: `programming-${slug}`,
      folder: topic.id,
      materialCount,
      titles: topic.title,
      prepared: false,
      registerProgress: true,
    };
  }),
].map((topic) => ({
  ...topic,
  moduleId: "programacion-basica",
  version: 1,
  href: "/acceso/",
  delivery: "authenticated",
  contentLanguages: ["es"],
  format: "source-bundle-v1",
  progressLabels: {
    inProgress: "En curso · Lectura de materiales.",
    completed: "Tema terminado, declarado por ti.",
  },
  progress: { checkpoints: ["read", "compare"], reporting: "self_reported" },
}));
