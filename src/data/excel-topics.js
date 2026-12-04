import { getLearningPaths } from "./ruta.js";
import { excelPractices } from "./excel-practices.js";

const translated = getLearningPaths("en").find((path) => path.id === "excel-productivity").modules;
export const excelTopics = getLearningPaths()
  .find((path) => path.id === "excel-productivity")
  .modules.map((module) => ({
    id: module.id,
    moduleId: module.id,
    version: 1,
    href: "/acceso/",
    delivery: "authenticated",
    contentLanguages: ["es"],
    format: "workbook-bundle-v1",
    titles: { es: module.title, en: translated.find((item) => item.id === module.id).title },
    goal: module.description,
    files: [...excelPractices[module.id]],
    materialCount: excelPractices[module.id].length,
    progress: { checkpoints: ["read", "compare"], reporting: "self_reported" },
    progressLabels: {
      inProgress: "En curso · Práctica de Excel.",
      completed: "Tema terminado, declarado por ti.",
    },
  }));
