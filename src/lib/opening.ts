// Runs before the page is drawn, like the theme, so the opening never appears late. Only on the way in to the home page,
// once each time the app is opened, and never for someone who has asked their device for less movement.
export const startOpening = `try{if(location.pathname==="/"&&!sessionStorage.getItem("logged-opened")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("logged-opened","1");document.documentElement.dataset.opening=""}}catch(e){}`;
