import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

export const DEFAULT_APP_SETTINGS = {
  courseUpdates: true,
  communityReplies: true,
  newMessages: true,
  theme: "System",
  language: "English",
};

export async function getUserAppSettings(uid) {
  if (!uid) return DEFAULT_APP_SETTINGS;
  const snap = await getDoc(doc(db, "users", uid));
  const data = snap.exists() ? snap.data() || {} : {};
  return { ...DEFAULT_APP_SETTINGS, ...(data.settings || {}) };
}

export async function saveUserAppSettings(uid, settings) {
  if (!uid) return;
  const clean = {
    ...DEFAULT_APP_SETTINGS,
    ...settings,
    language: settings?.language === "Arabic" ? "Arabic" : "English",
    theme: ["Light", "Dark", "System"].includes(settings?.theme) ? settings.theme : "System",
  };
  await setDoc(
    doc(db, "users", uid),
    { settings: clean, updatedAt: new Date().toISOString() },
    { merge: true }
  );
  return clean;
}

export function applyTheme(theme = "System") {
  const root = document.documentElement;
  root.classList.remove("theme-light", "theme-dark");
  localStorage.setItem("microlab-theme", theme);

  let resolved = theme;
  if (theme === "System") {
    resolved = window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "Dark" : "Light";
  }
  root.classList.add(resolved === "Dark" ? "theme-dark" : "theme-light");
}

export function applyLanguage(language = "English") {
  const resolved = language === "Arabic" ? "Arabic" : "English";
  localStorage.setItem("microlab-language", resolved);
  document.documentElement.lang = resolved === "Arabic" ? "ar" : "en";
  document.documentElement.dir = resolved === "Arabic" ? "rtl" : "ltr";
  document.body?.setAttribute("data-language", resolved);
}
