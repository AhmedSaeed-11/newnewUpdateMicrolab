export function resolveAbsoluteUrl(rawUrl = "") {
  const value = String(rawUrl || "").trim();
  if (!value) return "";
  if (/^(https?:|intent:|[a-z][a-z0-9+.-]*:\/\/)/i.test(value)) return value;
  if (typeof window === "undefined") return value;
  try {
    return new URL(value, window.location.origin).toString();
  } catch {
    return value;
  }
}

export function defaultArduinoDeepLink(course = {}) {
  const explicit = String(course?.arDeepLink || course?.appDeepLink || "").trim();
  if (explicit) return explicit;
  return "boardlabar://arduino-ar";
}

export function defaultArduinoApkPath(course = {}) {
  const explicit = String(course?.arApkUrl || course?.apkUrl || "").trim();
  if (explicit) return explicit;

  const rawKey = String(course?.id || course?.arCourseKey || "arduino").trim();
  const safeKey = rawKey.replace(/[^a-zA-Z0-9_-]/g, "") || "arduino";
  return `/ar/courses/${safeKey}/app.apk`;
}

export function buildAppLauncherUrl({ appUrl = "", apkUrl = "", label = "Arduino AR APK" } = {}) {
  const resolvedAppUrl = resolveAbsoluteUrl(appUrl);
  const resolvedApkUrl = resolveAbsoluteUrl(apkUrl);
  if (!resolvedAppUrl || !resolvedApkUrl) return "";
  const fallbackUrl = resolveAbsoluteUrl("/ar/open-app.html");
  if (!fallbackUrl) return "";
  const url = new URL(fallbackUrl);
  url.searchParams.set("app", resolvedAppUrl);
  url.searchParams.set("apk", resolvedApkUrl);
  url.searchParams.set("label", label || "Arduino AR APK");
  return url.toString();
}
