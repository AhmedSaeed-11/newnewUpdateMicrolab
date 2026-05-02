import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import CourseQuiz from "../components/CourseQuiz";
import MindARCourse from "../components/AR/MindARCourse";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { getCourseById, getCourseThreads, upsertUserProgress, tryUnlockQuizAttemptsAfterContent } from "../lib/db";
import { buildAppLauncherUrl, defaultArduinoApkPath, defaultArduinoDeepLink, resolveAbsoluteUrl } from "../lib/arApp";

function isArduinoCourse(course) {
  const title = String(course?.title || "").toLowerCase();
  const key = String(course?.arCourseKey || course?.id || "").toLowerCase();
  return title.includes("arduino") || key.includes("arduino");
}

function ArduinoApkOnlyCard({ course = null, apkUrl = "", apkLabel = "Arduino AR APK", appDeepLink = "" }) {
  const effectiveApkUrl = useMemo(() => String(apkUrl || "").trim() || defaultArduinoApkPath(course || {}), [apkUrl, course]);
  const resolvedApkUrl = useMemo(() => resolveAbsoluteUrl(effectiveApkUrl), [effectiveApkUrl]);
  const resolvedAppDeepLink = useMemo(() => resolveAbsoluteUrl(appDeepLink), [appDeepLink]);
  const launchPageUrl = useMemo(() => buildAppLauncherUrl({ appUrl: resolvedAppDeepLink, apkUrl: resolvedApkUrl, label: apkLabel }), [resolvedAppDeepLink, resolvedApkUrl, apkLabel]);
  const qrUrl = useMemo(() => {
    if (!launchPageUrl) return "";
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(launchPageUrl)}`;
  }, [launchPageUrl]);
  const [copyState, setCopyState] = useState("idle");

  const copyLink = async () => {
    if (!resolvedApkUrl) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(resolvedApkUrl);
      } else {
        const tempInput = document.createElement("input");
        tempInput.value = resolvedApkUrl;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      }
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 1800);
    } catch {
      setCopyState("failed");
      window.setTimeout(() => setCopyState("idle"), 1800);
    }
  };

  return (
    <div className="card border-0 shadow-sm p-4 rounded-4 overflow-hidden">
      <div className="d-inline-flex align-items-center rounded-pill px-3 py-2 mb-4" style={{ background: "#0c4a6e" }}>
        <span className="small fw-bold text-uppercase text-white" style={{ letterSpacing: 0.8 }}>Android AR App</span>
      </div>

      {resolvedApkUrl ? (
        <div className="row g-4 align-items-center">
          <div className="col-lg-7 order-2 order-lg-1">
            <h3 className="fw-bold lh-sm mb-3">Open the Arduino AR App</h3>
            <p className="text-muted fs-6 lh-lg mb-4">
              Scan the QR code to open the installed Android app directly. If the app is not installed yet, the same QR code sends the learner to a page that explains how to download the APK. The buttons below always keep the direct APK file actions.
            </p>

            <div className="d-flex flex-wrap gap-3 mb-3">
              <a className="btn btn-primary px-4 py-2" href={resolvedApkUrl} target="_blank" rel="noreferrer">Download APK</a>
              <button className="btn btn-outline-secondary px-4 py-2" onClick={copyLink}>Copy APK Link</button>
            </div>

            <div className="fw-semibold text-success-emphasis mb-2">QR flow is ready</div>
            <div className="small text-muted">Installed app launch link: <span className="text-break">{resolvedAppDeepLink || defaultArduinoDeepLink()}</span></div>
            <div className="small text-muted text-break mt-2">APK file link: {resolvedApkUrl}</div>
            <div className="small text-muted mt-3">File label: <strong>{apkLabel || "Arduino AR APK"}</strong></div>
            {copyState === "copied" ? <div className="small text-success fw-semibold mt-3">The APK link was copied successfully.</div> : null}
            {copyState === "failed" ? <div className="small text-danger fw-semibold mt-3">The APK link could not be copied.</div> : null}
          </div>

          <div className="col-lg-5 text-center order-1 order-lg-2">
            <div className="border rounded-4 p-3 bg-white d-inline-block">
              {qrUrl ? <img src={qrUrl} alt="QR code to open the installed Arduino AR app or guide the learner to the APK download page" className="img-fluid rounded-4" style={{ maxWidth: 240 }} /> : null}
            </div>
            <div className="fw-semibold mt-3">Scan to open the installed app. If it is missing, the learner is asked to download it first.</div>
          </div>
        </div>
      ) : (
        <div className="alert alert-light border mb-0">No APK link is configured for this Arduino course yet.</div>
      )}
    </div>
  );
}

function CourseBookDownloadCard({ course = null }) {
  const label = String(course?.bookPdfLabel || course?.bookLabel || "Course Book PDF").trim();
  const rawUrl = String(course?.bookPdfUrl || course?.bookUrl || "/books/course-book.pdf").trim();
  const resolvedUrl = resolveAbsoluteUrl(rawUrl);

  if (!resolvedUrl) return null;

  return (
    <div className="sidebar-box course-book-box">
      <h6>Course Book</h6>
      <p className="mb-3">Download the PDF book for this course.</p>
      <a className="btn btn-primary w-100" href={resolvedUrl} download target="_blank" rel="noreferrer">
        Download Book PDF
      </a>
      <div className="small text-muted mt-2 text-break">{label}</div>
    </div>
  );
}

export default function CourseOverview() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();

  const [contentPct, setContentPct] = useState(0);
  const [contentStartSeen, setContentStartSeen] = useState(false);
  const [contentEndSeen, setContentEndSeen] = useState(false);

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);

  const [mdContent, setMdContent] = useState("");
  const [threads, setThreads] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const c = await getCourseById(id);
        setCourse(c || null);
      } catch (e) {
        console.error(e);
        setCourse(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);


  useEffect(() => {
    if (!user?.uid || !id || !course?.contentMdUrl && !course?.contentMdText) return;

    const nowIso = new Date().toISOString();
    setContentStartSeen(true);
    setContentEndSeen(false);

    upsertUserProgress(user.uid, id, {
      contentStartAt: nowIso,
      quizResetStartAt: nowIso,
      quizResetCompletedAt: null,
    }).catch(() => {});
  }, [user?.uid, id, course?.contentMdUrl, course?.contentMdText]);

  useEffect(() => {
    if (!user?.uid || !course?.id) return;
    upsertUserProgress(user.uid, course.id, {
      courseId: course.id,
      courseTitle: course.title || "",
      startedAt: new Date().toISOString(),
    }).catch(() => {});
  }, [user?.uid, course?.id]);

  useEffect(() => {
    if (course?.contentMdText) {
      setMdContent(course.contentMdText);
      return;
    }
    if (!course?.contentMdUrl) {
      setMdContent("");
      return;
    }
    fetch(course.contentMdUrl)
      .then((res) => res.text())
      .then((text) => setMdContent(text))
      .catch(() => setMdContent("Failed to load the course content."));
  }, [course]);

  useEffect(() => {
    (async () => {
      try {
        const th = await getCourseThreads(id);
        setThreads(th || []);
      } catch (e) {
        console.error(e);
        setThreads([]);
      }
    })();
  }, [id]);

  if (loading) return <div className="container py-5 text-muted">Loading...</div>;
  if (!course) return <div className="container py-5 text-danger">Course not found.</div>;

  const resolvedArCourseKey = String(course?.arCourseKey || course?.id || id || "").trim();
  const arduinoOnlyApkMode = isArduinoCourse(course);

  return (
    <div className="course-page">
      <header className="course-hero">
        <div className="container">
          <div className="row">
            <div className="col-lg-8">
              <h1 className="course-title">{course.title}</h1>
              <p className="course-subtitle mt-3">{course.description}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="py-5">
        <div className="container">
          <div className="row">
            <div className="col-12">
              <ul className="nav nav-tabs mb-4">
                <li className="nav-item">
                  <button className="nav-link active" data-bs-toggle="tab" data-bs-target="#contentTab" type="button">
                    Content
                  </button>
                </li>

                <li className="nav-item">
                  <button className="nav-link" data-bs-toggle="tab" data-bs-target="#arTab" type="button">
                    AR
                  </button>
                </li>

                <li className="nav-item">
                  <button className="nav-link" data-bs-toggle="tab" data-bs-target="#quizTab" type="button">
                    Quizzes
                  </button>
                </li>

                <li className="nav-item">
                  <button className="nav-link" data-bs-toggle="tab" data-bs-target="#communityTab" type="button">
                    Community
                  </button>
                </li>
              </ul>

              <div className="tab-content">
                <div className="tab-pane fade show active" id="contentTab">
                  <h4 className="fw-bold text-dark">Course Content</h4>

                  {!course.contentMdUrl && !course.contentMdText ? (
                    <div className="text-muted">This course does not have any course content in Firestore yet.</div>
                  ) : (
                    <div
                      className="md-content md-content-fullpage mt-4"
                      onScroll={(e) => {
                        const el = e.currentTarget;
                        const max = el.scrollHeight - el.clientHeight;
                        if (max <= 0) return;

                        const ratio = el.scrollTop / max;
                        const nearTop = el.scrollTop <= 50;

                        if (nearTop && !contentStartSeen) {
                          setContentStartSeen(true);
                          if (user?.uid) {
                            const nowIso = new Date().toISOString();
                            upsertUserProgress(user.uid, id, {
                              contentStartAt: nowIso,
                              quizResetStartAt: nowIso,
                              quizResetCompletedAt: null,
                            }).catch(() => {});
                          }
                        } else if (!nearTop && contentStartSeen && el.scrollTop > 80) {
                          setContentStartSeen(false);
                        }

                        let pct = 0;
                        const reachedEnd = ratio >= 0.95;
                        if (reachedEnd) pct = 25;
                        else if (ratio >= 0.5) pct = 10;

                        if (reachedEnd && !contentEndSeen && user?.uid) {
                          setContentEndSeen(true);
                          const nowIso = new Date().toISOString();
                          upsertUserProgress(user.uid, id, {
                            contentCompletedAt: nowIso,
                            quizResetCompletedAt: nowIso,
                          })
                            .then(async () => {
                              await tryUnlockQuizAttemptsAfterContent(user.uid, id);
                            })
                            .catch(() => {});
                        } else if (!reachedEnd && contentEndSeen && ratio < 0.9) {
                          setContentEndSeen(false);
                        }

                        if (pct > contentPct) {
                          setContentPct(pct);
                          if (user?.uid) {
                            const payload = {
                              contentPct: pct,
                              progressPct: pct,
                            };

                            if (reachedEnd) {
                              const nowIso = new Date().toISOString();
                              payload.contentCompletedAt = nowIso;
                              payload.quizResetCompletedAt = nowIso;
                            }

                            upsertUserProgress(user.uid, id, payload)
                              .then(async () => {
                                if (reachedEnd) {
                                  await tryUnlockQuizAttemptsAfterContent(user.uid, id);
                                }
                              })
                              .catch(() => {});
                          }
                        }
                      }}
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{mdContent}</ReactMarkdown>
                    </div>
                  )}

                  <div className="mt-4">
                    <CourseBookDownloadCard course={course} />
                  </div>
                </div>

                <div className="tab-pane fade" id="arTab">
                  <h4 className="fw-bold mb-3">AR</h4>

                  {arduinoOnlyApkMode ? (
                    <ArduinoApkOnlyCard course={course} apkUrl={course?.arApkUrl || course?.apkUrl || ""} apkLabel={course?.arApkLabel || course?.apkLabel || "Arduino AR APK"} appDeepLink={course?.arDeepLink || defaultArduinoDeepLink(course)} />
                  ) : resolvedArCourseKey ? (
                    <MindARCourse
                      courseId={resolvedArCourseKey}
                      courseTitle={course?.title}
                      apkUrl={course?.arApkUrl || course?.apkUrl || ""}
                      apkLabel={course?.arApkLabel || course?.apkLabel || ""}
                      appDeepLink={course?.arDeepLink || defaultArduinoDeepLink(course)}
                      onArCompleted={() => {
                        if (!user?.uid) return;
                        upsertUserProgress(user.uid, id, {
                          arCompleted: true,
                          progressPct: 75,
                        }).catch(() => {});
                      }}
                    />
                  ) : (
                    <div className="alert alert-light border mb-0">
                      AR is not configured for this course yet. Add an AR course key or use the Firestore course document id, then upload matching <code>targets.mind</code> and <code>model.glb</code> files inside <code>public/ar/courses/&lt;key&gt;/</code>.
                    </div>
                  )}
                </div>

                <div className="tab-pane fade" id="quizTab">
                  <h4 className="fw-bold mb-3">Quizzes</h4>
                  <CourseQuiz courseId={id} />
                </div>

                <div className="tab-pane fade" id="communityTab">
                  <h4 className="fw-bold mb-3">Community</h4>

                  <button
                    className="btn btn-outline-primary btn-sm mb-3"
                    onClick={() => nav(`/community?courseId=${id}`)}
                  >
                    Open full community for this course
                  </button>

                  {threads.length === 0 ? (
                    <div className="text-muted">No community posts were found for this course.</div>
                  ) : (
                    threads.map((t) => (
                      <div key={t.id} className="card p-3 mb-3 shadow-sm">
                        <h6 className="fw-bold mb-1">{t.title}</h6>
                        <p className="text-muted mb-1">{t.desc}</p>
                        <p className="text-muted small mb-0">By: {t.author || "-"}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <aside className="col-12 mt-4 course-info-row">
              <div className="sidebar-box">
                <h6>Level</h6>
                <p>{course.level || "-"}</p>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
