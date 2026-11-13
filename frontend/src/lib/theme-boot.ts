/** Runs before the first paint (see app/layout.tsx), so a saved theme choice never flashes the other theme. */
export const THEME_BOOT = `try{var t=localStorage.getItem("pi-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
