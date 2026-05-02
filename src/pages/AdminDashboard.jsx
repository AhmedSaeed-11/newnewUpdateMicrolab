import { useEffect, useMemo, useState } from "react";
import {
  addCourseQuestion,
  blockAccountByEmail,
  createCourse,
  createPost,
  createManualNotification,
  deleteAllCourseQuestions,
  deleteCourse,
  deleteCourseQuestion,
  deletePost,
  deleteReply,
  deleteThread,
  getAllCourses,
  getAllSubmissions,
  getBlockedAccounts,
  getCourseQuestions,
  getPosts,
  getReplies,
  subscribeToThreads,
  unblockAccountByEmail,
  updateCourse,
  updateCourseQuestion,
  updatePost,
  updateReply,
  updateThread,
  uploadFile,
} from "../lib/db";
import { useAuth } from "../state/AuthContext";

const EMPTY_QUESTION_FORM = { text: "", optionA: "", optionB: "", optionC: "", optionD: "", correctIndex: 0 };
const EMPTY_COURSE_FORM = { title: "", description: "", level: "", contentMdUrl: "", contentMdText: "", bookPdfUrl: "", bookPdfLabel: "", arCourseKey: "", arApkUrl: "", arApkLabel: "", arDeepLink: "" };
const EMPTY_POST_FORM = { courseId: "", title: "", content: "", coverUrl: "" };
const EMPTY_THREAD_FORM = { title: "", desc: "", courseId: "", category: "General Discussion", imageUrl: "" };
const EMPTY_BLOCK_FORM = { email: "", message: "" };
const EMPTY_NOTIFICATION_FORM = { target: "all", email: "", title: "", message: "", actionPath: "/" };
const DISCUSSION_CATEGORIES = [
  "General Discussion",
  "Course Help",
  "Assignments & Projects",
  "Exams & Quizzes",
  "Resources & References",
  "Tips & Best Practices",
  "Career & Learning Path",
];
const ADMIN_TABS = [
  { id: "courses", label: "Manage Courses" },
  { id: "quizzes", label: "Manage Quizzes" },
  { id: "blog", label: "Manage Blog" },
  { id: "community", label: "Manage Community" },
  { id: "accounts", label: "Manage Accounts" },
  { id: "notifications", label: "Send Notifications" },
  { id: "submissions", label: "Quiz Submissions" },
];

const INSTRUCTOR_TABS = [
  { id: "courses", label: "Manage Courses" },
  { id: "quizzes", label: "Manage Quizzes" },
  { id: "submissions", label: "Student Grades" },
];

function formatDate(value) {
  try {
    if (!value) return "-";
    if (typeof value.toDate === "function") return value.toDate().toLocaleString();
    if (typeof value.seconds === "number") return new Date(value.seconds * 1000).toLocaleString();
    if (typeof value === "string") return new Date(value).toLocaleString();
    return String(value);
  } catch {
    return "-";
  }
}

function normalizeQuestionPayload(formState) {
  const options = [formState.optionA, formState.optionB, formState.optionC, formState.optionD].map((item) => item.trim());
  return { text: formState.text.trim(), options, correctIndex: Number(formState.correctIndex) };
}

function validateQuestionForm(formState) {
  const payload = normalizeQuestionPayload(formState);
  if (!payload.text) throw new Error("Question text is required.");
  if (payload.options.some((option) => !option)) throw new Error("Please fill in all four answer options.");
  if (!Number.isInteger(payload.correctIndex) || payload.correctIndex < 0 || payload.correctIndex > 3) throw new Error("Please choose the correct answer.");
  return payload;
}

function validateCourseForm(formState) {
  if (!formState.title.trim()) throw new Error("Course title is required.");
  return {
    title: formState.title.trim(),
    description: formState.description.trim(),
    level: formState.level.trim(),
    contentMdUrl: formState.contentMdUrl.trim(),
    contentMdText: formState.contentMdText,
    bookPdfUrl: formState.bookPdfUrl.trim(),
    bookPdfLabel: formState.bookPdfLabel.trim(),
    arCourseKey: formState.arCourseKey.trim(),
    arApkUrl: formState.arApkUrl.trim(),
    arApkLabel: formState.arApkLabel.trim(),
    arDeepLink: formState.arDeepLink.trim(),
  };
}

function SectionCard({ title, subtitle, action, children }) {
  return (
    <section className="card shadow-sm border-0 mb-4">
      <div className="card-body p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3 pb-3 border-bottom">
          <div>
            <h5 className="fw-bold mb-1">{title}</h5>
            {subtitle ? <p className="text-muted small mb-0">{subtitle}</p> : null}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

export default function AdminDashboard({ mode = "admin" }) {
  const { user } = useAuth();
  const isInstructorMode = mode === "instructor";
  const tabs = isInstructorMode ? INSTRUCTOR_TABS : ADMIN_TABS;
  const [activeTab, setActiveTab] = useState("courses");
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [questions, setQuestions] = useState([]);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [posts, setPosts] = useState([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [threads, setThreads] = useState([]);
  const [threadReplies, setThreadReplies] = useState({});
  const [expandedThreadId, setExpandedThreadId] = useState("");
  const [editingReply, setEditingReply] = useState({ threadId: "", replyId: "", text: "" });
  const [blockedAccounts, setBlockedAccounts] = useState([]);

  const [message, setMessage] = useState("");
  const [questionForm, setQuestionForm] = useState(EMPTY_QUESTION_FORM);
  const [editingQuestionId, setEditingQuestionId] = useState("");
  const [questionsExpanded, setQuestionsExpanded] = useState(false);

  const [courseForm, setCourseForm] = useState(EMPTY_COURSE_FORM);
  const [editingCourseId, setEditingCourseId] = useState("");

  const [editingPostId, setEditingPostId] = useState("");
  const [postForm, setPostForm] = useState(EMPTY_POST_FORM);
  const [postImageFile, setPostImageFile] = useState(null);
  const [savingPost, setSavingPost] = useState(false);

  const [editingThreadId, setEditingThreadId] = useState("");
  const [threadForm, setThreadForm] = useState(EMPTY_THREAD_FORM);

  const [blockForm, setBlockForm] = useState(EMPTY_BLOCK_FORM);
  const [blockingAccount, setBlockingAccount] = useState(false);
  const [notificationForm, setNotificationForm] = useState(EMPTY_NOTIFICATION_FORM);
  const [sendingNotification, setSendingNotification] = useState(false);

  const selectedCourse = useMemo(() => courses.find((course) => course.id === courseId) || null, [courses, courseId]);

  const submissionRows = useMemo(() => {
    const rows = Array.isArray(submissions) ? submissions : [];
    if (!courseId) return rows;
    return rows.filter((row) => String(row.courseId || "") === String(courseId));
  }, [submissions, courseId]);

  const loadCourses = async () => {
    const rows = await getAllCourses();
    const normalized = Array.isArray(rows) ? rows : [];
    setCourses(normalized);
    if (!courseId && normalized[0]?.id) setCourseId(normalized[0].id);
    if (courseId && !normalized.some((row) => row.id === courseId)) setCourseId(normalized[0]?.id || "");
  };

  const loadQuestions = async (selectedId = courseId) => {
    if (!selectedId) {
      setQuestions([]);
      return;
    }
    setQuestionLoading(true);
    try {
      const rows = await getCourseQuestions(selectedId);
      setQuestions(rows || []);
    } catch (error) {
      console.error(error);
      setQuestions([]);
      setMessage("Failed to load the question list.");
    } finally {
      setQuestionLoading(false);
    }
  };

  const loadSubmissions = async () => {
    setSubmissionsLoading(true);
    try {
      const rows = await getAllSubmissions();
      setSubmissions(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error(error);
      setSubmissions([]);
      setMessage("Failed to load submissions.");
    } finally {
      setSubmissionsLoading(false);
    }
  };

  const loadPosts = async () => {
    setPostsLoading(true);
    try {
      const rows = await getPosts();
      setPosts(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error(error);
      setPosts([]);
      setMessage("Failed to load blog posts.");
    } finally {
      setPostsLoading(false);
    }
  };

  const loadBlockedAccounts = async () => {
    try {
      const rows = await getBlockedAccounts();
      setBlockedAccounts(Array.isArray(rows) ? rows : []);
    } catch (error) {
      console.error(error);
      setBlockedAccounts([]);
      setMessage("Failed to load blocked accounts.");
    }
  };

  useEffect(() => {
    (async () => {
      try {
        await loadCourses();
        if (isInstructorMode) {
          await loadSubmissions();
        } else {
          await Promise.all([loadSubmissions(), loadPosts(), loadBlockedAccounts()]);
        }
      } catch (error) {
        console.error(error);
        setMessage(`Failed to load ${isInstructorMode ? "instructor" : "admin"} data.`);
      }
    })();

    if (isInstructorMode) return undefined;
    const unsubscribeThreads = subscribeToThreads((rows) => setThreads(Array.isArray(rows) ? rows : []));
    return () => unsubscribeThreads?.();
  }, [isInstructorMode]);

  useEffect(() => {
    if (courseId) loadQuestions(courseId);
  }, [courseId]);

  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab("courses");
    }
  }, [activeTab, tabs]);

  const resetQuestionForm = () => {
    setQuestionForm(EMPTY_QUESTION_FORM);
    setEditingQuestionId("");
  };

  const resetCourseForm = () => {
    setCourseForm(EMPTY_COURSE_FORM);
    setEditingCourseId("");
  };

  const resetPostForm = () => {
    setEditingPostId("");
    setPostForm(EMPTY_POST_FORM);
    setPostImageFile(null);
  };

  const resetThreadForm = () => {
    setEditingThreadId("");
    setThreadForm(EMPTY_THREAD_FORM);
  };

  const handleSaveQuestion = async () => {
    setMessage("");
    if (!courseId) return setMessage("Please choose a course first.");
    try {
      const payload = validateQuestionForm(questionForm);
      if (editingQuestionId) {
        await updateCourseQuestion(courseId, editingQuestionId, payload);
        setMessage("Question updated successfully.");
      } else {
        await addCourseQuestion(courseId, payload);
        setMessage("Question added successfully.");
      }
      resetQuestionForm();
      await loadQuestions(courseId);
    } catch (error) {
      setMessage(error?.message || "Failed to save the question.");
    }
  };

  const handleSaveCourse = async () => {
    setMessage("");
    try {
      const payload = validateCourseForm(courseForm);
      if (editingCourseId) {
        await updateCourse(editingCourseId, payload);
        setMessage("Course updated successfully.");
      } else {
        await createCourse(payload);
        setMessage("Course created successfully.");
      }
      resetCourseForm();
      await loadCourses();
    } catch (error) {
      setMessage(error?.message || "Failed to save the course.");
    }
  };

  const handleDeleteCourse = async (row) => {
    if (!row?.id || !window.confirm(`Delete course "${row.title}"?`)) return;
    try {
      await deleteCourse(row.id);
      if (editingCourseId === row.id) resetCourseForm();
      if (courseId === row.id) resetQuestionForm();
      setMessage("Course deleted successfully.");
      await loadCourses();
      await loadQuestions();
    } catch (error) {
      setMessage(error?.message || "Failed to delete the course.");
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    if (!courseId || !questionId || !window.confirm("Delete this question?")) return;
    try {
      await deleteCourseQuestion(courseId, questionId);
      if (editingQuestionId === questionId) resetQuestionForm();
      setMessage("Question deleted successfully.");
      await loadQuestions(courseId);
    } catch (error) {
      setMessage(error?.message || "Failed to delete the question.");
    }
  };

  const handleDeleteAllQuestions = async () => {
    if (!courseId || !window.confirm("Delete all questions for the selected course?")) return;
    try {
      const deletedCount = await deleteAllCourseQuestions(courseId);
      resetQuestionForm();
      setMessage(`Deleted ${deletedCount} question(s).`);
      await loadQuestions(courseId);
    } catch (error) {
      setMessage(error?.message || "Failed to delete all questions.");
    }
  };

  const handleSavePost = async () => {
    setMessage("");
    const selected = courses.find((course) => course.id === postForm.courseId);
    if (!selected) return setMessage("Please choose the course for the post.");
    if (!postForm.title.trim() || !postForm.content.trim()) return setMessage("Please complete the post title and content.");

    setSavingPost(true);
    try {
      let coverUrl = postForm.coverUrl || "";
      if (postImageFile) coverUrl = await uploadFile(postImageFile, `blog/admin/${Date.now()}-${postImageFile.name}`);

      const payload = {
        title: postForm.title.trim(),
        content: postForm.content.trim(),
        coverUrl,
        courseId: selected.id,
        courseName: selected.title,
        authorName: "Admin",
        authorEmail: "adminahmed@gmail.com",
      };

      if (editingPostId) {
        await updatePost(editingPostId, payload);
        setMessage("Post updated successfully.");
      } else {
        await createPost(payload);
        setMessage("Post created successfully.");
      }

      resetPostForm();
      await loadPosts();
    } catch (error) {
      setMessage(error?.message || "Failed to save the post.");
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async (row) => {
    if (!row?.id || !window.confirm(`Delete post "${row.title}"?`)) return;
    try {
      await deletePost(row.id);
      if (editingPostId === row.id) resetPostForm();
      setMessage("Post deleted successfully.");
      await loadPosts();
    } catch (error) {
      setMessage(error?.message || "Failed to delete the post.");
    }
  };

  const handleSaveThread = async () => {
    if (!editingThreadId) return;
    const selected = courses.find((course) => course.id === threadForm.courseId);
    if (!selected) return setMessage("Please choose a course for this discussion.");
    try {
      await updateThread(editingThreadId, {
        title: threadForm.title.trim(),
        desc: threadForm.desc.trim(),
        category: threadForm.category.trim() || DISCUSSION_CATEGORIES[0],
        courseId: selected.id,
        courseName: selected.title,
        imageUrl: threadForm.imageUrl || "",
      });
      setMessage("Discussion updated successfully.");
      resetThreadForm();
    } catch (error) {
      setMessage(error?.message || "Failed to update the discussion.");
    }
  };

  const handleDeleteThread = async (row) => {
    if (!row?.id || !window.confirm(`Delete discussion "${row.title}"?`)) return;
    try {
      await deleteThread(row.id);
      if (editingThreadId === row.id) resetThreadForm();
      setMessage("Discussion deleted successfully.");
    } catch (error) {
      setMessage(error?.message || "Failed to delete the discussion.");
    }
  };

  const handleToggleReplies = async (threadId) => {
    if (expandedThreadId === threadId) {
      setExpandedThreadId("");
      return;
    }
    setExpandedThreadId(threadId);
    if (!threadReplies[threadId]) {
      const rows = await getReplies(threadId);
      setThreadReplies((prev) => ({ ...prev, [threadId]: rows || [] }));
    }
  };

  const handleSaveReply = async () => {
    if (!editingReply.threadId || !editingReply.replyId) return;
    try {
      await updateReply(editingReply.threadId, editingReply.replyId, { text: editingReply.text.trim() });
      const rows = await getReplies(editingReply.threadId);
      setThreadReplies((prev) => ({ ...prev, [editingReply.threadId]: rows || [] }));
      setEditingReply({ threadId: "", replyId: "", text: "" });
      setMessage("Reply updated successfully.");
    } catch (error) {
      setMessage(error?.message || "Failed to update the reply.");
    }
  };

  const handleDeleteReply = async (threadId, replyId) => {
    if (!window.confirm("Delete this reply?")) return;
    try {
      await deleteReply(threadId, replyId);
      const rows = await getReplies(threadId);
      setThreadReplies((prev) => ({ ...prev, [threadId]: rows || [] }));
      setMessage("Reply deleted successfully.");
    } catch (error) {
      setMessage(error?.message || "Failed to delete the reply.");
    }
  };

  const handleSendAdminNotification = async () => {
    setMessage("");
    try {
      if (!notificationForm.title.trim()) return setMessage("Please write a notification title.");
      if (!notificationForm.message.trim()) return setMessage("Please write a notification message.");
      if (notificationForm.target === "email" && !notificationForm.email.trim()) return setMessage("Please enter the student email.");

      setSendingNotification(true);
      await createManualNotification({
        target: notificationForm.target,
        email: notificationForm.email,
        title: notificationForm.title,
        message: notificationForm.message,
        actionPath: notificationForm.actionPath || "/",
        createdBy: user?.email || "",
      });
      setNotificationForm(EMPTY_NOTIFICATION_FORM);
      setMessage("Notification sent successfully.");
    } catch (error) {
      setMessage(error?.message || "Failed to send notification.");
    } finally {
      setSendingNotification(false);
    }
  };

  const handleBlockAccount = async () => {
    setMessage("");
    const email = blockForm.email.trim().toLowerCase();
    const adminMessage = blockForm.message.trim();

    if (!email) return setMessage("Please enter the learner email.");
    if (!adminMessage) return setMessage("Please write the message that will appear for the learner.");

    setBlockingAccount(true);
    try {
      await blockAccountByEmail(email, adminMessage);
      setBlockForm(EMPTY_BLOCK_FORM);
      await loadBlockedAccounts();
      setMessage("Account has been disabled successfully.");
    } catch (error) {
      setMessage(error?.message || "Failed to disable this account.");
    } finally {
      setBlockingAccount(false);
    }
  };

  const handleUnblockAccount = async (email) => {
    if (!email || !window.confirm(`Re-open account for ${email}?`)) return;
    try {
      await unblockAccountByEmail(email);
      await loadBlockedAccounts();
      setMessage("Account has been re-opened successfully.");
    } catch (error) {
      setMessage(error?.message || "Failed to re-open this account.");
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">{isInstructorMode ? "Instr. Dashboard" : "Admin Dashboard"}</h2>
          <p className="text-muted mb-0">{isInstructorMode ? "Instructors can manage courses, add quiz questions, and review student grades only. Blog, community, accounts, and broader admin controls stay restricted." : "Everything is still here, but now each part is organized inside its own tab."}</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-outline-secondary" onClick={loadCourses}>Refresh courses</button>
          <button className="btn btn-outline-secondary" onClick={loadSubmissions} disabled={submissionsLoading}>{submissionsLoading ? "Refreshing submissions..." : "Refresh submissions"}</button>
          {!isInstructorMode ? <button className="btn btn-outline-secondary" onClick={loadPosts} disabled={postsLoading}>{postsLoading ? "Refreshing posts..." : "Refresh posts"}</button> : null}
          {!isInstructorMode ? <button className="btn btn-outline-secondary" onClick={loadBlockedAccounts}>Refresh account control</button> : null}
        </div>
      </div>

      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body p-3">
          <div className="d-flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn ${activeTab === tab.id ? "btn-primary" : "btn-outline-primary"}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {message ? <div className="alert alert-info">{message}</div> : null}

      {activeTab === "courses" ? (
        <div className="row g-4">
          <div className="col-12 col-xl-6">
            <SectionCard title={editingCourseId ? "Edit course" : "Create course"} subtitle="Add, update, and organize course records." action={editingCourseId ? <button className="btn btn-sm btn-outline-secondary" onClick={resetCourseForm}>Cancel edit</button> : null}>
              <div className="mb-3"><label className="form-label fw-semibold">Course title</label><input className="form-control" value={courseForm.title} onChange={(e) => setCourseForm((v) => ({ ...v, title: e.target.value }))} /></div>
              <div className="mb-3"><label className="form-label fw-semibold">Description</label><textarea className="form-control" rows={3} value={courseForm.description} onChange={(e) => setCourseForm((v) => ({ ...v, description: e.target.value }))} /></div>
              <div className="row g-3">
                <div className="col-md-6"><label className="form-label fw-semibold">Level</label><input className="form-control" value={courseForm.level} onChange={(e) => setCourseForm((v) => ({ ...v, level: e.target.value }))} /></div>
                <div className="col-md-6"><label className="form-label fw-semibold">AR course key</label><input className="form-control" value={courseForm.arCourseKey} onChange={(e) => setCourseForm((v) => ({ ...v, arCourseKey: e.target.value }))} /></div>
              </div>
              <div className="mt-3 mb-3"><label className="form-label fw-semibold">Markdown URL</label><input className="form-control" value={courseForm.contentMdUrl} onChange={(e) => setCourseForm((v) => ({ ...v, contentMdUrl: e.target.value }))} /></div>
              <div className="row g-3 mb-3">
                <div className="col-md-8"><label className="form-label fw-semibold">Book PDF link</label><input className="form-control" placeholder="/books/course-book.pdf" value={courseForm.bookPdfUrl} onChange={(e) => setCourseForm((v) => ({ ...v, bookPdfUrl: e.target.value }))} /></div>
                <div className="col-md-4"><label className="form-label fw-semibold">Book label</label><input className="form-control" placeholder="Course Book PDF" value={courseForm.bookPdfLabel} onChange={(e) => setCourseForm((v) => ({ ...v, bookPdfLabel: e.target.value }))} /></div>
              </div>
              <div className="row g-3 mb-3">
                <div className="col-md-6"><label className="form-label fw-semibold">Arduino AR APK link</label><input className="form-control" placeholder="/ar/courses/arduino/app.apk" value={courseForm.arApkUrl} onChange={(e) => setCourseForm((v) => ({ ...v, arApkUrl: e.target.value }))} /></div>
                <div className="col-md-3"><label className="form-label fw-semibold">APK label</label><input className="form-control" placeholder="Arduino AR APK" value={courseForm.arApkLabel} onChange={(e) => setCourseForm((v) => ({ ...v, arApkLabel: e.target.value }))} /></div>
                <div className="col-md-3"><label className="form-label fw-semibold">App deep link</label><input className="form-control" placeholder="boardlabar://arduino-ar" value={courseForm.arDeepLink} onChange={(e) => setCourseForm((v) => ({ ...v, arDeepLink: e.target.value }))} /></div>
              </div>
              <div className="mb-3"><label className="form-label fw-semibold">Markdown content</label><textarea className="form-control" rows={8} value={courseForm.contentMdText} onChange={(e) => setCourseForm((v) => ({ ...v, contentMdText: e.target.value }))} /></div>
              <button className="btn btn-primary" onClick={handleSaveCourse}>{editingCourseId ? "Save course" : "Create course"}</button>
            </SectionCard>
          </div>

          <div className="col-12 col-xl-6">
            <SectionCard title="Course list" subtitle="Choose a course to manage quiz questions or edit course data.">
              {courses.length === 0 ? <div className="text-muted">No courses found.</div> : (
                <div className="table-responsive">
                  <table className="table align-middle">
                    <thead><tr><th>Course</th><th>Level</th><th className="text-end">Actions</th></tr></thead>
                    <tbody>
                      {courses.map((row) => (
                        <tr key={row.id} className={row.id === courseId ? "table-active" : ""}>
                          <td>
                            <button className="btn btn-link p-0 text-decoration-none fw-semibold" onClick={() => setCourseId(row.id)}>{row.title}</button>
                            <div className="small text-muted text-truncate" style={{ maxWidth: 320 }}>{row.description || "-"}</div>
                          </td>
                          <td>{row.level || "-"}</td>
                          <td className="text-end">
                            <div className="d-flex justify-content-end gap-2">
                              <button className="btn btn-sm btn-outline-primary" onClick={() => { setEditingCourseId(row.id); setCourseForm({ title: row.title || "", description: row.description || "", level: row.level || "", contentMdUrl: row.contentMdUrl || "", contentMdText: row.contentMdText || "", bookPdfUrl: row.bookPdfUrl || row.bookUrl || "", bookPdfLabel: row.bookPdfLabel || row.bookLabel || "", arCourseKey: row.arCourseKey || "", arApkUrl: row.arApkUrl || row.apkUrl || "", arApkLabel: row.arApkLabel || row.apkLabel || "", arDeepLink: row.arDeepLink || row.appDeepLink || "" }); }}>Edit</button>
                              <button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteCourse(row)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {activeTab === "quizzes" ? (
        <SectionCard title={editingQuestionId ? `Edit question for ${selectedCourse?.title || "course"}` : `Question bank${selectedCourse ? ` · ${selectedCourse.title}` : ""}`} subtitle="Add and maintain the quiz question bank for the selected course." action={<div className="d-flex gap-2"><button className="btn btn-sm btn-outline-secondary" onClick={() => setQuestionsExpanded((v) => !v)}>{questionsExpanded ? "Hide questions" : "Show questions"}</button><button className="btn btn-sm btn-outline-danger" onClick={handleDeleteAllQuestions} disabled={!courseId}>Delete all</button></div>}>
          <div className="row g-4">
            <div className="col-lg-5">
              <div className="mb-3"><label className="form-label fw-semibold">Selected course</label><select className="form-select" value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="">Select course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></div>
              <div className="mb-3"><label className="form-label fw-semibold">Question</label><textarea className="form-control" rows={4} value={questionForm.text} onChange={(e) => setQuestionForm((v) => ({ ...v, text: e.target.value }))} /></div>
              {['A','B','C','D'].map((label, idx) => {
                const key = ['optionA','optionB','optionC','optionD'][idx];
                return <div className="mb-3" key={key}><label className="form-label fw-semibold">Option {label}</label><input className="form-control" value={questionForm[key]} onChange={(e) => setQuestionForm((v) => ({ ...v, [key]: e.target.value }))} /></div>;
              })}
              <div className="mb-3"><label className="form-label fw-semibold">Correct answer</label><select className="form-select" value={questionForm.correctIndex} onChange={(e) => setQuestionForm((v) => ({ ...v, correctIndex: Number(e.target.value) }))}><option value={0}>Option A</option><option value={1}>Option B</option><option value={2}>Option C</option><option value={3}>Option D</option></select></div>
              <div className="d-flex gap-2"><button className="btn btn-primary" onClick={handleSaveQuestion}>{editingQuestionId ? "Save question" : "Add question"}</button>{editingQuestionId ? <button className="btn btn-outline-secondary" onClick={resetQuestionForm}>Cancel</button> : null}</div>
            </div>
            <div className="col-lg-7">
              {!questionsExpanded ? <div className="text-muted">Questions are hidden. Press <strong>Show questions</strong> to expand the full list.</div> : questionLoading ? <div className="text-muted">Loading questions...</div> : questions.length === 0 ? <div className="text-muted">No questions found for this course.</div> : (
                <div className="accordion" id="questionsAccordion">
                  {questions.map((question, index) => {
                    const collapseId = `question-${question.id}`;
                    return <div className="accordion-item" key={question.id}><h2 className="accordion-header"><button className="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target={`#${collapseId}`}>Q{index + 1}. {question.text}</button></h2><div id={collapseId} className="accordion-collapse collapse" data-bs-parent="#questionsAccordion"><div className="accordion-body"><ol className="mb-3">{(question.options || []).map((option, optionIndex) => <li key={optionIndex} className={question.correctIndex === optionIndex ? "fw-semibold text-success" : ""}>{option}</li>)}</ol><div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => { setEditingQuestionId(question.id); setQuestionForm({ text: question.text || "", optionA: question.options?.[0] || "", optionB: question.options?.[1] || "", optionC: question.options?.[2] || "", optionD: question.options?.[3] || "", correctIndex: question.correctIndex ?? 0 }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteQuestion(question.id)}>Delete</button></div></div></div></div>;
                  })}
                </div>
              )}
            </div>
          </div>
        </SectionCard>
      ) : null}

      {activeTab === "blog" ? (
        <SectionCard title={editingPostId ? "Edit blog post" : "Manage blog posts"} subtitle="Only admin can add, edit, or delete blog posts.">
          <div className="border rounded-4 p-3 mb-4 bg-light">
            <div className="row g-3">
              <div className="col-md-6"><label className="form-label fw-semibold">Course</label><select className="form-select" value={postForm.courseId} onChange={(e) => setPostForm((v) => ({ ...v, courseId: e.target.value }))}><option value="">Select course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></div>
              <div className="col-md-6"><label className="form-label fw-semibold">Post image</label><input type="file" className="form-control" accept="image/*" onChange={(e) => setPostImageFile(e.target.files?.[0] || null)} /></div>
            </div>
            <div className="mt-3"><label className="form-label fw-semibold">Post title</label><input className="form-control" value={postForm.title} onChange={(e) => setPostForm((v) => ({ ...v, title: e.target.value }))} /></div>
            <div className="mt-3"><label className="form-label fw-semibold">Post content</label><textarea className="form-control" rows={6} value={postForm.content} onChange={(e) => setPostForm((v) => ({ ...v, content: e.target.value }))} /></div>
            <div className="d-flex gap-2 mt-3"><button className="btn btn-primary" onClick={handleSavePost} disabled={savingPost}>{savingPost ? "Saving..." : editingPostId ? "Save post" : "Add post"}</button>{editingPostId ? <button className="btn btn-outline-secondary" onClick={resetPostForm}>Cancel</button> : null}</div>
          </div>
          {posts.length === 0 ? <div className="text-muted">No posts found.</div> : (
            <div className="table-responsive">
              <table className="table align-middle">
                <thead><tr><th>Post</th><th>Course</th><th>Date</th><th className="text-end">Actions</th></tr></thead>
                <tbody>
                  {posts.map((row) => <tr key={row.id}><td><div className="fw-semibold">{row.title}</div><div className="small text-muted text-truncate" style={{ maxWidth: 260 }}>{row.content || "-"}</div></td><td>{row.courseName || "General"}</td><td>{formatDate(row.date)}</td><td className="text-end"><div className="d-flex justify-content-end gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => { setEditingPostId(row.id); setPostForm({ courseId: row.courseId || "", title: row.title || "", content: row.content || "", coverUrl: row.coverUrl || "" }); }}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => handleDeletePost(row)}>Delete</button></div></td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      ) : null}

      {activeTab === "community" ? (
        <SectionCard title={editingThreadId ? "Edit community discussion" : "Manage community discussions"} subtitle="Review discussions, author emails, timestamps, and manage replies.">
          {editingThreadId ? <div className="border rounded-4 p-3 mb-3 bg-light"><div className="row g-3"><div className="col-md-6"><label className="form-label fw-semibold">Course name</label><select className="form-select" value={threadForm.courseId} onChange={(e) => setThreadForm((v) => ({ ...v, courseId: e.target.value }))}><option value="">Select course</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></div><div className="col-md-6"><label className="form-label fw-semibold">Category</label><select className="form-select" value={threadForm.category} onChange={(e) => setThreadForm((v) => ({ ...v, category: e.target.value }))}>{DISCUSSION_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></div></div><div className="mt-3"><label className="form-label fw-semibold">Discussion title</label><input className="form-control" value={threadForm.title} onChange={(e) => setThreadForm((v) => ({ ...v, title: e.target.value }))} /></div><div className="mt-3"><label className="form-label fw-semibold">Description</label><textarea className="form-control" rows={5} value={threadForm.desc} onChange={(e) => setThreadForm((v) => ({ ...v, desc: e.target.value }))} /></div><div className="mt-3"><label className="form-label fw-semibold">Image URL</label><input className="form-control" value={threadForm.imageUrl} onChange={(e) => setThreadForm((v) => ({ ...v, imageUrl: e.target.value }))} /></div><div className="d-flex gap-2 mt-3"><button className="btn btn-primary" onClick={handleSaveThread}>Save discussion</button><button className="btn btn-outline-secondary" onClick={resetThreadForm}>Cancel</button></div></div> : null}
          {threads.length === 0 ? <div className="text-muted">No discussions found.</div> : (
            <div className="d-flex flex-column gap-3">
              {threads.map((row) => <div className="border rounded-4 p-3" key={row.id}><div className="d-flex justify-content-between align-items-start gap-3 flex-wrap"><div><div className="fw-semibold">{row.title}</div><div className="small text-muted mt-1">Course Name: <strong>{row.courseName || "General"}</strong></div><div className="small text-muted mt-1">Category: <strong>{row.category || DISCUSSION_CATEGORIES[0]}</strong></div><div className="small text-muted mt-1">Author Email: <strong>{row.authorEmail || "Not available"}</strong></div><div className="small text-muted mt-1">Posted: <strong>{formatDate(row.date)}</strong></div><div className="small text-muted mt-1">{row.replies || 0} replies · {row.views || 0} views</div><div className="small text-muted text-truncate mt-2" style={{ maxWidth: 400 }}>{row.desc || "-"}</div></div><div className="d-flex gap-2 flex-wrap"><button className="btn btn-sm btn-outline-secondary" onClick={() => handleToggleReplies(row.id)}>{expandedThreadId === row.id ? "Hide replies" : "Manage replies"}</button><button className="btn btn-sm btn-outline-primary" onClick={() => { setEditingThreadId(row.id); setThreadForm({ title: row.title || "", desc: row.desc || "", category: row.category || DISCUSSION_CATEGORIES[0], courseId: row.courseId || "", imageUrl: row.imageUrl || "" }); }}>Edit</button><button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteThread(row)}>Delete</button></div></div>{expandedThreadId === row.id ? <div className="mt-3 pt-3 border-top">{(threadReplies[row.id] || []).length === 0 ? <div className="text-muted small">No replies found.</div> : (threadReplies[row.id] || []).map((reply) => <div className="border rounded-3 p-3 mb-2" key={reply.id}>{editingReply.threadId === row.id && editingReply.replyId === reply.id ? <><textarea className="form-control mb-2" rows={3} value={editingReply.text} onChange={(e) => setEditingReply((prev) => ({ ...prev, text: e.target.value }))} /><div className="d-flex gap-2"><button className="btn btn-sm btn-primary" onClick={handleSaveReply}>Save</button><button className="btn btn-sm btn-outline-secondary" onClick={() => setEditingReply({ threadId: "", replyId: "", text: "" })}>Cancel</button></div></> : <><div className="fw-semibold">{reply.author || "User"}</div><div className="small text-muted">Email: {reply.authorEmail || "Not available"}</div><div className="small text-muted mb-2">{formatDate(reply.date)}</div><div className="mb-2">{reply.text}</div><div className="d-flex gap-2"><button className="btn btn-sm btn-outline-primary" onClick={() => setEditingReply({ threadId: row.id, replyId: reply.id, text: reply.text || "" })}>Edit reply</button><button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteReply(row.id, reply.id)}>Delete reply</button></div></>}</div>)}</div> : null}</div>)}
            </div>
          )}
        </SectionCard>
      ) : null}

      {activeTab === "accounts" ? (
        <div className="row g-4">
          <div className="col-12 col-xl-5">
            <SectionCard title="Disable learner account" subtitle="Write the learner email and the message that will appear if they try to log in again.">
              <div className="mb-3"><label className="form-label fw-semibold">Learner email</label><input className="form-control" type="email" value={blockForm.email} onChange={(e) => setBlockForm((prev) => ({ ...prev, email: e.target.value }))} placeholder="student@example.com" /></div>
              <div className="mb-3"><label className="form-label fw-semibold">Message shown to learner</label><textarea className="form-control" rows={6} value={blockForm.message} onChange={(e) => setBlockForm((prev) => ({ ...prev, message: e.target.value }))} placeholder="Write why this account was disabled..." /></div>
              <button className="btn btn-danger" onClick={handleBlockAccount} disabled={blockingAccount}>{blockingAccount ? "Saving..." : "Disable account"}</button>
            </SectionCard>
          </div>

          <div className="col-12 col-xl-7">
            <SectionCard title="Disabled accounts" subtitle="You can review the saved messages or re-open any learner account.">
              {blockedAccounts.length === 0 ? <div className="text-muted">No disabled accounts found.</div> : (
                <div className="table-responsive">
                  <table className="table align-middle">
                    <thead><tr><th>Email</th><th>Admin message</th><th>Updated</th><th className="text-end">Action</th></tr></thead>
                    <tbody>
                      {blockedAccounts.map((row) => (
                        <tr key={row.id}>
                          <td className="fw-semibold">{row.email || row.id}</td>
                          <td style={{ minWidth: 260 }}>{row.message || "-"}</td>
                          <td>{formatDate(row.updatedAt)}</td>
                          <td className="text-end"><button className="btn btn-sm btn-outline-success" onClick={() => handleUnblockAccount(row.email || row.id)}>Re-open</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      ) : null}

      {activeTab === "notifications" && !isInstructorMode ? (
        <SectionCard title="Send notification to learners" subtitle="Send an announcement to all students or to one specific student email. The message will appear in the notification bell.">
          <div className="admin-notification-form">
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label fw-semibold">Target</label>
                <select
                  className="form-select"
                  value={notificationForm.target}
                  onChange={(e) => setNotificationForm((prev) => ({ ...prev, target: e.target.value }))}
                >
                  <option value="all">All students</option>
                  <option value="email">Specific student email</option>
                </select>
              </div>

              <div className="col-md-8">
                <label className="form-label fw-semibold">Student email</label>
                <input
                  className="form-control"
                  type="email"
                  value={notificationForm.email}
                  disabled={notificationForm.target !== "email"}
                  onChange={(e) => setNotificationForm((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="student@example.com"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Notification title</label>
                <input
                  className="form-control"
                  value={notificationForm.title}
                  onChange={(e) => setNotificationForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Important update"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold">Action path</label>
                <input
                  className="form-control"
                  value={notificationForm.actionPath}
                  onChange={(e) => setNotificationForm((prev) => ({ ...prev, actionPath: e.target.value }))}
                  placeholder="/personaldevelopment"
                />
                <div className="form-text">Examples: /personaldevelopment, /blog, /community</div>
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold">Message</label>
                <textarea
                  className="form-control"
                  rows={5}
                  value={notificationForm.message}
                  onChange={(e) => setNotificationForm((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Write the message that will be shown to the student..."
                />
              </div>
            </div>

            <div className="d-flex gap-2 mt-3">
              <button className="btn btn-primary fw-bold" onClick={handleSendAdminNotification} disabled={sendingNotification}>
                {sendingNotification ? "Sending..." : "Send Notification"}
              </button>
              <button className="btn btn-outline-secondary fw-bold" onClick={() => setNotificationForm(EMPTY_NOTIFICATION_FORM)}>
                Reset
              </button>
            </div>
          </div>
        </SectionCard>
      ) : null}

      {activeTab === "submissions" ? (
        <SectionCard title={isInstructorMode ? "Student grades" : "Quiz submissions"} subtitle={isInstructorMode ? "Review learner scores for the selected course only. This view is read-only for instructors." : "Recent learner quiz results across all courses."}>
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold">Filter by course</label>
              <select className="form-select" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                <option value="">All courses</option>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
              </select>
            </div>
            <div className="col-md-6 d-flex align-items-end">
              <div className="small text-muted">Signed in as: <strong>{user?.email || "Unknown user"}</strong></div>
            </div>
          </div>
          {submissionsLoading ? <div className="text-muted">Loading submissions...</div> : submissionRows.length === 0 ? <div className="text-muted">No submissions found for the current filter.</div> : <div className="table-responsive"><table className="table align-middle"><thead><tr><th>Learner</th><th>Course</th><th>Score</th><th>Attempt</th><th>Submitted</th></tr></thead><tbody>{submissionRows.map((row) => <tr key={row.id}><td><div className="fw-semibold">{row.displayName || "-"}</div><div className="small text-muted">{row.email || "-"}</div></td><td>{courses.find((course) => course.id === row.courseId)?.title || row.courseId || "-"}</td><td>{row.score}/{row.totalQuestions}</td><td>{row.attemptNumber || "-"}</td><td>{formatDate(row.submittedAt)}</td></tr>)}</tbody></table></div>}
        </SectionCard>
      ) : null}
    </div>
  );
}
