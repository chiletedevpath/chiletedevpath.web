const modulePages = {
  fundamentos: "/ruta/software/fundamentos/",
  pseudocodigo: "/ruta/software/pseudocodigo/",
  "programacion-basica": "/ruta/software/programacion-basica/",
};

export const getModulePage = (id, lang = "es") => {
  const path = modulePages[id];
  return path ? `${lang === "en" ? "/en" : ""}${path}` : undefined;
};

export const getModuleDestination = (module, lang, accountEnabled = false) =>
  accountEnabled && module.access === "account"
    ? `/acceso/?modulo=${encodeURIComponent(module.id)}`
    : getModulePage(module.id, lang) || module.href;
