export const programmingSource =
  "https://github.com/chiletedevpath/aprendizaje/tree/main/02-programacion-basica/";

const topics = [
  [
    "01-entorno-y-entrada-salida",
    "Entorno y entrada/salida",
    "Environment and input/output",
    "Reconoce el punto de entrada y trabaja con la consola.",
    "Recognize the entry point and work with the console.",
  ],
  [
    "02-variables-constantes-y-tipos",
    "Variables, constantes y tipos",
    "Variables, constants and types",
    "Representa datos y distingue qué puede cambiar.",
    "Represent data and distinguish what can change.",
  ],
  [
    "03-operadores-y-conversiones",
    "Operadores y conversiones",
    "Operators and conversions",
    "Construye expresiones y comprueba el tipo del resultado.",
    "Build expressions and check the result type.",
  ],
  [
    "04-condicionales",
    "Condicionales",
    "Conditionals",
    "Traduce una regla a decisiones simples y múltiples.",
    "Turn a rule into single and multiple decisions.",
  ],
  [
    "05-bucles",
    "Bucles",
    "Loops",
    "Repite procesos y justifica cuándo deben terminar.",
    "Repeat processes and justify when they should end.",
  ],
  [
    "06-funciones-y-metodos",
    "Funciones y métodos",
    "Functions and methods",
    "Divide la solución en unidades pequeñas y reutilizables.",
    "Break a solution into small, reusable units.",
  ],
  [
    "07-cadenas-y-caracteres",
    "Cadenas y caracteres",
    "Strings and characters",
    "Recorre texto y valida su contenido.",
    "Traverse text and validate its contents.",
  ],
  [
    "08-arreglos-y-matrices",
    "Arreglos y matrices",
    "Arrays and matrices",
    "Organiza y recorre datos de tamaño fijo.",
    "Organize and traverse fixed-size data.",
  ],
  [
    "09-colecciones",
    "Colecciones",
    "Collections",
    "Trabaja con listas, conjuntos y asociaciones clave-valor.",
    "Work with lists, sets and key-value associations.",
  ],
  [
    "10-validacion-errores-y-excepciones",
    "Validación, errores y excepciones",
    "Validation, errors and exceptions",
    "Prevén estados inválidos y maneja errores de ejecución.",
    "Prevent invalid states and handle runtime errors.",
  ],
  [
    "11-archivos-y-persistencia-basica",
    "Archivos y persistencia básica",
    "Files and basic persistence",
    "Guarda y recupera texto sin una base de datos.",
    "Save and retrieve text without a database.",
  ],
  [
    "12-biblioteca-estandar",
    "Biblioteca estándar",
    "Standard library",
    "Aprovecha funciones del lenguaje antes de crearlas de nuevo.",
    "Use existing language functions before rebuilding them.",
  ],
  [
    "13-modularizacion",
    "Modularización",
    "Modularization",
    "Agrupa responsabilidades y reduce duplicación.",
    "Group responsibilities and reduce duplication.",
  ],
  [
    "14-depuracion-y-pruebas",
    "Depuración y pruebas básicas",
    "Debugging and basic testing",
    "Localiza defectos y comprueba resultados con evidencia.",
    "Locate defects and check results with evidence.",
  ],
  [
    "15-integracion",
    "Práctica integrada",
    "Integrated practice",
    "Combina los fundamentos en una solución pequeña y mantenible.",
    "Combine the fundamentals in a small, maintainable solution.",
  ],
];

// Complementary language folders verified against Aprendizaje; not every topic has them.
const complementary = {
  2: ["javascript"],
  4: ["javascript"],
  6: ["javascript", "typescript"],
  7: ["javascript"],
  8: ["javascript", "typescript"],
  9: ["javascript", "typescript"],
  15: ["javascript"],
};
export const programmingTopics = topics.map(([id, es, en, goalEs, goalEn], index) => ({
  id,
  number: index + 1,
  title: { es, en },
  goal: { es: goalEs, en: goalEn },
  complementary: complementary[index + 1] || [],
}));
export const programmingLevels = [
  { id: "basico", title: { es: "Básico", en: "Basic" }, start: 1, end: 5 },
  {
    id: "basico-avanzado",
    title: { es: "Básico avanzado", en: "Advanced basic" },
    start: 6,
    end: 8,
  },
  {
    id: "intermedio-inicial",
    title: { es: "Intermedio inicial", en: "Early intermediate" },
    start: 9,
    end: 10,
  },
  { id: "intermedio", title: { es: "Intermedio", en: "Intermediate" }, start: 11, end: 15 },
];
