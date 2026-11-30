// Reviewed source metadata only. Never import curriculum text into the web bundle.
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
