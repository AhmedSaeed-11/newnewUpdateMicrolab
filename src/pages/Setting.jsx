import { useEffect, useState } from "react";
import { deleteUser, updatePassword } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { deleteUserData } from "../lib/db";
import { useNavigate } from "react-router-dom";
import { DEFAULT_APP_SETTINGS, applyLanguage, applyTheme, saveUserAppSettings } from "../lib/appPreferences";

const UI = {
  English: {
    kicker: "Account Center",
    title: "Account Settings",
    subtitle: "Manage account security, notifications, and preferences.",
    save: "Save Settings",
    saving: "Saving...",
    account: "Account Information",
    accountDesc: "Basic account data. Edit your public name and image from the Profile page.",
    email: "Email",
    created: "Created At",
    editProfile: "Go to Edit Profile",
    security: "Security",
    securityDesc: "Change your password and keep your account protected.",
    newPassword: "New password",
    confirmPassword: "Confirm password",
    passwordPlaceholder: "At least 6 characters",
    repeatPassword: "Repeat new password",
    changePassword: "Change Password",
    securityHint: "If Firebase shows requires-recent-login, log out, sign in again, and retry.",
    notifications: "Notifications",
    notificationsDesc: "Choose which real updates you want to receive after login.",
    courseUpdates: "Course updates",
    courseUpdatesDesc: "Notify me when a course is added or updated.",
    communityReplies: "Community replies",
    communityRepliesDesc: "Notify me when someone replies to my discussions.",
    newBlogPosts: "New blog posts",
    newBlogPostsDesc: "Notify me when a new blog post is published.",
    preferences: "Preferences",
    preferencesDesc: "Language and theme are applied to the interface.",
    theme: "Theme",
    language: "Language",
    system: "System",
    light: "Light",
    dark: "Dark",
    english: "English",
    arabic: "Arabic",
    noteTitle: "Language note",
    noteText: "Arabic mode translates the main interface. Course content, quizzes, and AR pages remain unchanged.",
    danger: "Danger Zone",
    dangerDesc: "Export your data or permanently delete your account.",
    exportData: "Export My Data",
    deleteAccount: "Delete Account",
  },
  Arabic: {
    kicker: "مركز الحساب",
    title: "إعدادات الحساب",
    subtitle: "تحكم في أمان الحساب والإشعارات والتفضيلات.",
    save: "حفظ الإعدادات",
    saving: "جاري الحفظ...",
    account: "معلومات الحساب",
    accountDesc: "بيانات الحساب الأساسية. عدّل الاسم والصورة من صفحة الملف الشخصي.",
    email: "البريد الإلكتروني",
    created: "تاريخ الإنشاء",
    editProfile: "الذهاب لتعديل الملف",
    security: "الأمان",
    securityDesc: "غيّر كلمة المرور وحافظ على أمان حسابك.",
    newPassword: "كلمة مرور جديدة",
    confirmPassword: "تأكيد كلمة المرور",
    passwordPlaceholder: "على الأقل 6 أحرف",
    repeatPassword: "كرر كلمة المرور الجديدة",
    changePassword: "تغيير كلمة المرور",
    securityHint: "لو ظهر requires-recent-login، سجل خروج ثم ادخل مرة أخرى وجرب.",
    notifications: "الإشعارات",
    notificationsDesc: "اختار التحديثات الفعلية التي تريد استقبالها بعد تسجيل الدخول.",
    courseUpdates: "تحديثات الكورسات",
    courseUpdatesDesc: "إشعاري عند إضافة أو تعديل كورس.",
    communityReplies: "ردود المجتمع",
    communityRepliesDesc: "إشعاري عندما يرد شخص على مناقشاتي.",
    newBlogPosts: "منشورات المدونة الجديدة",
    newBlogPostsDesc: "إشعاري عند نشر بوست جديد في المدونة.",
    preferences: "التفضيلات",
    preferencesDesc: "اللغة والثيم يتم تطبيقهم على واجهة الموقع.",
    theme: "الثيم",
    language: "اللغة",
    system: "النظام",
    light: "فاتح",
    dark: "داكن",
    english: "الإنجليزية",
    arabic: "العربية",
    noteTitle: "ملاحظة اللغة",
    noteText: "وضع العربي يترجم الواجهة الأساسية. محتوى الكورسات، الكويزات، وصفحات AR تظل كما هي.",
    danger: "منطقة الخطر",
    dangerDesc: "صدّر بياناتك أو احذف حسابك نهائيًا.",
    exportData: "تصدير بياناتي",
    deleteAccount: "حذف الحساب",
  },
};

export default function Settings() {
  const user = auth.currentUser;
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settings, setSettings] = useState(DEFAULT_APP_SETTINGS);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const lang = settings.language === "Arabic" ? "Arabic" : "English";
  const t = UI[lang];

  useEffect(() => {
    (async () => {
      try {
        if (!user) return;
        const ref = doc(db, "users", user.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          const loaded = { ...DEFAULT_APP_SETTINGS, ...(data.settings || {}) };
          setSettings(loaded);
          applyTheme(loaded.theme);
          applyLanguage(loaded.language);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const toast = (type, text) => setMsg({ type, text });

  const updateSetting = (key, value) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "theme") applyTheme(value);
      if (key === "language") applyLanguage(value);
      return next;
    });
  };

  const handleSaveSettings = async () => {
    try {
      if (!user) return;
      setSaving(true);
      setMsg({ type: "", text: "" });
      await saveUserAppSettings(user.uid, settings);
      toast("success", lang === "Arabic" ? "تم حفظ الإعدادات بنجاح ✅" : "Settings saved successfully ✅");
    } catch (e) {
      console.error(e);
      toast("danger", e?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    try {
      if (!user) return;
      if (!newPassword || newPassword.length < 6) return toast("warning", "Password must be at least 6 characters");
      if (newPassword !== confirmPassword) return toast("warning", "Passwords do not match");
      setSaving(true);
      setMsg({ type: "", text: "" });
      await updatePassword(user, newPassword);
      setNewPassword("");
      setConfirmPassword("");
      toast("success", "Password changed successfully ✅");
    } catch (e) {
      console.error(e);
      toast("danger", e?.code === "auth/requires-recent-login" ? "For security: please logout, sign in again, then retry." : e?.message || "Failed to change password");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    const ok = confirm("Are you sure you want to delete your account? This cannot be undone.");
    if (!ok) return;
    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      await deleteUserData(user.uid);
      await deleteUser(user);
      nav("/auth", { replace: true });
    } catch (e) {
      console.error(e);
      toast("danger", e?.code === "auth/requires-recent-login" ? "For security: please logout, sign in again, then try deleting again." : e?.message || "Failed to delete account");
    } finally {
      setSaving(false);
    }
  };

  const exportAccountData = () => {
    const data = { email: user?.email || "", createdAt: user?.metadata?.creationTime || "", lastLogin: user?.metadata?.lastSignInTime || "", settings };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "microlab-account-data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) return <div className="container py-5"><p className="text-muted">Please sign in first.</p></div>;
  if (loading) return <div className="container py-5"><p className="text-muted">Loading settings...</p></div>;

  return (
    <section className="settings-page pro-settings-page settings-accordion-page" data-no-translate="true">
      <div className="container">
        <div className="settings-top pro-settings-top">
          <div>
            <span className="settings-kicker">{t.kicker}</span>
            <h2>{t.title}</h2>
            <p>{t.subtitle}</p>
          </div>
          <button className="btn btn-primary fw-bold" onClick={handleSaveSettings} disabled={saving}>
            {saving ? t.saving : t.save}
          </button>
        </div>

        {msg.text ? <div className={`alert alert-${msg.type}`} role="alert">{msg.text}</div> : null}

        <div className="settings-stack">
          <div className="settings-card pro-settings-card settings-fixed-card">
            <div className="settings-card-title">
              <i className="bi bi-person-badge" />
              <div>
                <h5>{t.account}</h5>
                <p>{t.accountDesc}</p>
              </div>
            </div>

            <div className="account-info-list">
              <div><span>{t.email}</span><strong>{user.email || "Not available"}</strong></div>
              <div><span>{t.created}</span><strong>{user.metadata?.creationTime || "Not available"}</strong></div>
            </div>

            <button className="btn btn-outline-primary fw-bold mt-3" onClick={() => nav("/profile")}>
              {t.editProfile}
            </button>
          </div>

          <details className="settings-dropdown-card" open>
            <summary>
              <span><i className="bi bi-shield-lock" /> {t.security}</span>
              <i className="bi bi-chevron-down" />
            </summary>
            <div className="settings-dropdown-body">
              <p className="settings-section-desc">{t.securityDesc}</p>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">{t.newPassword}</label>
                  <input type="password" className="form-control settings-input" value={newPassword} onChange={(e)=>setNewPassword(e.target.value)} placeholder={t.passwordPlaceholder}/>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">{t.confirmPassword}</label>
                  <input type="password" className="form-control settings-input" value={confirmPassword} onChange={(e)=>setConfirmPassword(e.target.value)} placeholder={t.repeatPassword}/>
                </div>
              </div>
              <button className="btn btn-outline-primary fw-bold mt-3" onClick={handleChangePassword} disabled={saving}>
                {t.changePassword}
              </button>
              <p className="settings-hint mt-3">{t.securityHint}</p>
            </div>
          </details>

          <details className="settings-dropdown-card" open>
            <summary>
              <span><i className="bi bi-bell" /> {t.notifications}</span>
              <i className="bi bi-chevron-down" />
            </summary>
            <div className="settings-dropdown-body">
              <p className="settings-section-desc">{t.notificationsDesc}</p>
              <SettingSwitch title={t.courseUpdates} desc={t.courseUpdatesDesc} checked={settings.courseUpdates} onChange={(value)=>updateSetting("courseUpdates", value)} />
              <SettingSwitch title={t.communityReplies} desc={t.communityRepliesDesc} checked={settings.communityReplies} onChange={(value)=>updateSetting("communityReplies", value)} />
              <SettingSwitch title={t.newBlogPosts} desc={t.newBlogPostsDesc} checked={settings.newMessages} onChange={(value)=>updateSetting("newMessages", value)} />
            </div>
          </details>

          <details className="settings-dropdown-card" open>
            <summary>
              <span><i className="bi bi-sliders" /> {t.preferences}</span>
              <i className="bi bi-chevron-down" />
            </summary>
            <div className="settings-dropdown-body">
              <p className="settings-section-desc">{t.preferencesDesc}</p>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label fw-semibold">{t.theme}</label>
                  <select className="form-select settings-input" value={settings.theme} onChange={(e)=>updateSetting("theme", e.target.value)}>
                    <option value="System">{t.system}</option>
                    <option value="Light">{t.light}</option>
                    <option value="Dark">{t.dark}</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold">{t.language}</label>
                  <select className="form-select settings-input" value={settings.language} onChange={(e)=>updateSetting("language", e.target.value)}>
                    <option value="English">{t.english}</option>
                    <option value="Arabic">{t.arabic}</option>
                  </select>
                </div>
              </div>
              <div className="settings-note"><strong>{t.noteTitle}:</strong> {t.noteText}</div>
            </div>
          </details>

          <details className="settings-dropdown-card danger-dropdown-card">
            <summary>
              <span><i className="bi bi-exclamation-triangle" /> {t.danger}</span>
              <i className="bi bi-chevron-down" />
            </summary>
            <div className="settings-dropdown-body">
              <p className="settings-section-desc">{t.dangerDesc}</p>
              <div className="d-flex flex-wrap gap-2">
                <button className="btn btn-outline-secondary fw-bold" onClick={exportAccountData}>{t.exportData}</button>
                <button className="btn btn-danger fw-bold" onClick={handleDeleteAccount} disabled={saving}>{t.deleteAccount}</button>
              </div>
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}


function SettingSwitch({ title, desc, checked, onChange }) {
  return <div className="setting-switch-row"><div><h6>{title}</h6><p>{desc}</p></div><label className="settings-switch"><input type="checkbox" checked={!!checked} onChange={(e)=>onChange(e.target.checked)} /><span /></label></div>;
}
