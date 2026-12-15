// Theme ko <html data-theme="dark|light"> se control karte hain.
// Choice localStorage me save hoti hai (key: "theme").

export const THEME_KEY = "theme";

const META_COLORS = {
  dark: "#070d1a",
  light: "#f4f7fb",
};

export function getTheme() {
  return document.documentElement.getAttribute("data-theme") === "light"
    ? "light"
    : "dark";
}

export function setTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  const root = document.documentElement;

  // Smooth color transition ke liye chhota sa temporary class
  root.classList.add("theme-switching");
  root.setAttribute("data-theme", next);

  // Mobile browser ka address bar color
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", META_COLORS[next]);

  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (error) {
    console.error("Could not save the theme:", error);
  }

  window.setTimeout(() => root.classList.remove("theme-switching"), 350);

  return next;
}