export const THEME_KEY = "ginga.theme.v1";

// Somente literais internos. O HTML já começa claro, mesmo sem JavaScript.
export const restoreTheme = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;
