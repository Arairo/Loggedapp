export type Theme = "device" | "light" | "dark";
export const THEME = "logged-theme";

// Runs before the page is drawn, so a dark page never flashes white. It's text because it goes straight into the page.
export const startTheme = `try{var t=localStorage.getItem("${THEME}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
