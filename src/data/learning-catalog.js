import { getLearningPaths } from "./ruta.js";
import { getModulePage } from "./module-pages.js";
import { sourceTopics } from "./source-topics.js";
import { programmingTopics } from "./programming-basics.js";
import { excelTopics } from "./excel-topics.js";

// Metadata only: private exercise bodies must never be bundled here.
const activities = [
  {
    id: "fundamentals-input-process-output",
    moduleId: "fundamentos",
    version: 1,
    href: "/ruta/software/fundamentos/entrada-proceso-salida/",
    titles: { es: "Del dato a una conclusión", en: "From data to a conclusion" },
    progress: {
      checkpoints: ["identify", "check", "compare", "explain"],
      reporting: "self_reported",
    },
  },
  {
    id: "pseudocode-decisions",
    moduleId: "pseudocodigo",
    version: 1,
    href: "/ruta/software/pseudocodigo/decisiones/",
    titles: { es: "Decisiones a la vista", en: "Decisions in view" },
    progress: null,
  },
  {
    id: "programming-variables",
    moduleId: "programacion-basica",
    version: 1,
    href: "/acceso/",
    delivery: "authenticated",
    contentLanguages: ["es", "en"],
    titles: { es: "Variables y cambios de estado", en: "Variables and state changes" },
    progress: { checkpoints: ["read", "compare"], reporting: "self_reported" },
  },
  ...sourceTopics,
  ...excelTopics,
];

export function getLearningCatalog(lang = "es") {
  const language = lang === "en" ? "en" : "es";
  const localize = (href) => `${language === "en" ? "/en" : ""}${href}`;
  return getLearningPaths(language).map((path) => ({
    id: path.id,
    title: path.title,
    href: localize(path.href),
    modules: path.modules.map((module) => ({
      id: module.id,
      title: module.title,
      access: module.access,
      status: module.status,
      sourceHref: module.href,
      href:
        getModulePage(module.id, language) ??
        (path.id === "excel-productivity" ? localize(path.href) : null),
      activities: activities
        .filter((activity) => activity.moduleId === module.id)
        .map((activity) => ({
          ...activity,
          title: activity.titles[language],
          href: activity.delivery === "authenticated" ? activity.href : localize(activity.href),
          access: module.access,
          progress: activity.progress
            ? { ...activity.progress, checkpoints: [...activity.progress.checkpoints] }
            : null,
        })),
    })),
  }));
}

export function getLearningActivity(id, lang = "es") {
  return getLearningCatalog(lang)
    .flatMap((path) => path.modules)
    .flatMap((module) => module.activities)
    .find((activity) => activity.id === id);
}

export function getProgrammingStudyPlan() {
  const lessons = sourceTopics
    .slice(0, 2)
    .filter((topic) => !topic.prepared)
    .map((topic) => ({
      id: topic.id,
      title: topic.titles.es,
      goal: programmingTopics.find((item) => item.id === topic.folder).goal.es,
      kind: "material",
      materialCount: topic.materialCount,
    }));
  return [
    ...lessons,
    {
      id: "programming-variables",
      title: getLearningActivity("programming-variables").titles.es,
      goal: "Sigue el valor de una variable antes y después de una asignación.",
      kind: "practice",
      materialCount: 0,
    },
  ];
}

export function getProgrammingSequence() {
  return [
    ...getProgrammingStudyPlan(),
    ...sourceTopics.slice(2).map((topic) => ({
      id: topic.id,
      title: topic.titles.es,
      kind: "material",
      materialCount: topic.materialCount,
      goal: programmingTopics.find((item) => item.id === topic.folder).goal.es,
    })),
  ];
}
