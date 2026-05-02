export const ADMIN_EMAILS = ["adminahmed@gmail.com"];

export const INSTRUCTOR_EMAILS = [
  "instrahmed@gmail.com"
];

function normalizeEmail(email = "") {
  return String(email || "").trim().toLowerCase();
}

export function isAdminEmail(email = "") {
  const normalized = normalizeEmail(email);
  return !!normalized && ADMIN_EMAILS.map(normalizeEmail).includes(normalized);
}

export function isInstructorEmail(email = "") {
  const normalized = normalizeEmail(email);
  return !!normalized && INSTRUCTOR_EMAILS.map(normalizeEmail).includes(normalized);
}

export function canAccessInstructorDashboard(email = "") {
  return isAdminEmail(email) || isInstructorEmail(email);
}
