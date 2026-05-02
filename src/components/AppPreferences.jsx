import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { applyLanguage, applyTheme, getUserAppSettings } from "../lib/appPreferences";

const AR_TEXT = {
  "Home": "الرئيسية",
  "Courses": "الكورسات",
  "About": "من نحن",
  "Community": "المجتمع",
  "Personal Development": "تطوير شخصي",
  "Sign In": "تسجيل الدخول",
  "Profile": "الملف الشخصي",
  "Settings": "الإعدادات",
  "Logout": "تسجيل الخروج",
  "Blog": "المدونة",
  "Explore": "استكشف",
  "What we provide for you": "ماذا نقدم لك",
  "+1000 Courses": "+1000 كورس",
  "Industry Experts": "خبراء متخصصون",
  "Unlimited Access": "وصول غير محدود",
  "Explore a wide range of courses in all fields": "استكشف مجموعة واسعة من الكورسات في كل المجالات",
  "Professional content introduced by top experts": "محتوى احترافي يقدمه أفضل الخبراء",
  "Access all courses with one click": "ادخل لكل الكورسات بضغطة واحدة",
  "Frequently Asked Questions": "الأسئلة الشائعة",
  "Recent Discussions": "أحدث المناقشات",
  "View All": "عرض الكل",
  "Loading...": "جاري التحميل...",
  "Open": "فتح",
  "Account Settings": "إعدادات الحساب",
  "Manage account security, notifications, and preferences.": "تحكم في أمان الحساب والإشعارات والتفضيلات.",
  "Save Settings": "حفظ الإعدادات",
  "Saving...": "جاري الحفظ...",
  "Account Information": "معلومات الحساب",
  "Basic account data. Edit your public name and image from the Profile page.": "بيانات الحساب الأساسية. عدّل الاسم والصورة من صفحة الملف الشخصي.",
  "Email": "البريد الإلكتروني",
  "Created At": "تاريخ الإنشاء",
  "Go to Edit Profile": "الذهاب لتعديل الملف",
  "Security": "الأمان",
  "Change your password and keep your account protected.": "غيّر كلمة المرور وحافظ على أمان حسابك.",
  "New password": "كلمة مرور جديدة",
  "Confirm password": "تأكيد كلمة المرور",
  "Change Password": "تغيير كلمة المرور",
  "Notifications": "الإشعارات",
  "Choose which real updates you want to receive after login.": "اختار التحديثات الفعلية التي تريد استقبالها بعد تسجيل الدخول.",
  "Course updates": "تحديثات الكورسات",
  "Notify me when a course is added or updated.": "إشعاري عند إضافة أو تعديل كورس.",
  "Community replies": "ردود المجتمع",
  "Notify me when someone replies to my discussions.": "إشعاري عندما يرد شخص على مناقشاتي.",
  "New blog posts": "منشورات المدونة الجديدة",
  "Notify me when a new blog post is published.": "إشعاري عند نشر بوست جديد في المدونة.",
  "Preferences": "التفضيلات",
  "Language and theme are applied to the interface.": "اللغة والثيم يتم تطبيقهم على واجهة الموقع.",
  "Theme": "الثيم",
  "Language": "اللغة",
  "System": "النظام",
  "Light": "فاتح",
  "Dark": "داكن",
  "English": "الإنجليزية",
  "Arabic": "العربية",
  "Danger Zone": "منطقة الخطر",
  "Export your data or permanently delete your account.": "صدّر بياناتك أو احذف حسابك نهائيًا.",
  "Export My Data": "تصدير بياناتي",
  "Delete Account": "حذف الحساب",
  "OK": "موافق",
  "Go to update": "اذهب للتحديث",
  "New updates available": "توجد تحديثات جديدة",
  "No new notifications": "لا توجد إشعارات جديدة",
};

function shouldSkipPath(pathname) {
  return pathname.startsWith("/course") || pathname.startsWith("/content") || pathname.toLowerCase().includes("ar");
}

function translateNode(node) {
  if (!node || node.nodeType !== Node.TEXT_NODE) return;
  const parent = node.parentElement;
  if (!parent || parent.closest('[data-no-translate="true"], .md-content, .quiz-question-text, .quiz-option-text, .ar-experience')) return;
  const raw = node.nodeValue;
  const trimmed = raw.trim();
  if (!trimmed || !AR_TEXT[trimmed]) return;
  node.nodeValue = raw.replace(trimmed, AR_TEXT[trimmed]);
}

function translatePlaceholders(root) {
  root.querySelectorAll?.("input[placeholder], textarea[placeholder], button, a, option").forEach((el) => {
    if (el.closest('[data-no-translate="true"], .md-content, .quiz-question-text, .quiz-option-text, .ar-experience')) return;
    const ph = el.getAttribute?.("placeholder");
    if (ph && AR_TEXT[ph]) el.setAttribute("placeholder", AR_TEXT[ph]);
  });
}

function translatePage() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  const nodes = [];
  while ((node = walker.nextNode())) nodes.push(node);
  nodes.forEach(translateNode);
  translatePlaceholders(document.body);
}

export default function AppPreferences() {
  const { user } = useAuth();
  const location = useLocation();
  const observerRef = useRef(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const fallbackTheme = localStorage.getItem("microlab-theme") || "System";
      const fallbackLanguage = localStorage.getItem("microlab-language") || "English";
      let settings = { theme: fallbackTheme, language: fallbackLanguage };
      if (user?.uid) settings = await getUserAppSettings(user.uid).catch(() => settings);
      if (!alive) return;
      applyTheme(settings.theme);
      applyLanguage(settings.language);
      if (settings.language === "Arabic" && !shouldSkipPath(location.pathname)) {
        setTimeout(translatePage, 60);
      }
    })();
    return () => { alive = false; };
  }, [user?.uid, location.pathname]);

  useEffect(() => {
    observerRef.current?.disconnect?.();
    const language = localStorage.getItem("microlab-language") || "English";
    if (language !== "Arabic" || shouldSkipPath(location.pathname) || !document.body) return;

    const observer = new MutationObserver(() => translatePage());
    observer.observe(document.body, { childList: true, subtree: true });
    observerRef.current = observer;
    translatePage();
    return () => observer.disconnect();
  }, [location.pathname]);

  return null;
}
