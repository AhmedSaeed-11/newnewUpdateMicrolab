import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { createThread, deleteThread, getAllCourses, subscribeToThreads, updateThread, uploadFile } from "../lib/db";

const DISCUSSION_CATEGORIES = [
  "General Discussion",
  "Course Help",
  "Assignments & Projects",
  "Exams & Quizzes",
  "Resources & References",
  "Tips & Best Practices",
  "Career & Learning Path",
];

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function canManageThread(user, thread) {
  if (!user || !thread) return false;
  return (thread.authorUid && thread.authorUid === user.uid) || normalizeEmail(thread.authorEmail) === normalizeEmail(user.email);
}

export default function Community() {
  const nav = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState("all");
  const [q, setQ] = useState("");
  const [selectedCourseName, setSelectedCourseName] = useState("All");
  const [activeCourseId, setActiveCourseId] = useState("");
  const [courses, setCourses] = useState([]);
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState(DISCUSSION_CATEGORIES[0]);
  const [newCourseId, setNewCourseId] = useState("");
  const [newImageFile, setNewImageFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [editingThreadId, setEditingThreadId] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const all = await getAllCourses();
        setCourses(all || []);
      } catch (e) {
        console.error(e);
        setCourses([]);
      }
    })();
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const cid = sp.get("courseId") || "";
    setActiveCourseId(cid);

    if (!cid) {
      setSelectedCourseName("All");
      return;
    }

    const course = courses.find((item) => String(item.id) === String(cid));
    if (course?.title) setSelectedCourseName(course.title);
  }, [location.search, courses]);

  useEffect(() => {
    const unsub = subscribeToThreads((data) => {
      setThreads(data || []);
      setLoading(false);
    });
    return () => unsub?.();
  }, []);

  const courseOptions = useMemo(() => {
    return [{ id: "", title: "Select course" }, ...(courses || []).map((c) => ({ id: c.id, title: c.title }))];
  }, [courses]);

  const courseFilters = useMemo(() => {
    const titles = [
      ...(courses || []).map((course) => course?.title).filter(Boolean),
      ...(threads || []).map((thread) => thread?.courseName).filter(Boolean),
    ];
    return ["All", ...Array.from(new Set(titles))];
  }, [courses, threads]);

  const viewData = useMemo(() => {
    let data = [...threads];

    if (activeCourseId) {
      data = data.filter((t) => String(t.courseId || "") === String(activeCourseId));
    } else if (selectedCourseName !== "All") {
      data = data.filter((t) => (t.courseName || "General") === selectedCourseName);
    }

    if (q.trim()) {
      const s = q.trim().toLowerCase();
      data = data.filter((t) =>
        [t.title, t.desc, t.courseName, t.category].filter(Boolean).some((value) => String(value).toLowerCase().includes(s))
      );
    }

    if (activeTab === "trending") {
      data.sort((a, b) => (b.views || 0) - (a.views || 0));
    } else {
      data.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    }

    return data;
  }, [threads, q, activeTab, activeCourseId, selectedCourseName]);

  const openThread = (id) => {
    if (!id) return;
    nav(`/discussion/${id}`);
  };

  const closeModal = () => {
    const el = document.getElementById("newDiscussionModal");
    if (!el) return;
    const modal = window.bootstrap?.Modal.getInstance(el);
    modal?.hide();
  };

  const resetForm = () => {
    setEditingThreadId("");
    setNewTitle("");
    setNewDesc("");
    setNewCategory(DISCUSSION_CATEGORIES[0]);
    setNewCourseId("");
    setNewImageFile(null);
  };

  const openCreateModal = () => {
    resetForm();
  };

  const startEditingThread = (thread) => {
    setEditingThreadId(thread.id);
    setNewTitle(thread.title || "");
    setNewDesc(thread.desc || "");
    setNewCategory(thread.category || DISCUSSION_CATEGORIES[0]);
    setNewCourseId(thread.courseId || "");
    setNewImageFile(null);
    const el = document.getElementById("newDiscussionModal");
    const modal = window.bootstrap?.Modal.getOrCreateInstance(el);
    modal?.show();
  };

  const onDeleteThread = async (thread) => {
    if (!canManageThread(user, thread)) return;
    if (!window.confirm(`Delete discussion "${thread.title}"?`)) return;

    try {
      await deleteThread(thread.id);
      if (editingThreadId === thread.id) resetForm();
    } catch (e) {
      alert(e?.message || "Failed to delete discussion.");
    }
  };

  const onPost = async () => {
    const title = newTitle.trim();
    const desc = newDesc.trim();
    const selectedCourse = courses.find((course) => String(course.id) === String(newCourseId));

    if (!newCourseId || !selectedCourse) {
      alert("Please choose a course.");
      return;
    }

    if (!title || !desc) {
      alert("Please enter title and description.");
      return;
    }

    if (!user) {
      alert("Please sign in first.");
      nav("/auth", { state: { from: "/community" } });
      return;
    }

    setPosting(true);
    try {
      let imageUrl = "";
      if (newImageFile) {
        imageUrl = await uploadFile(newImageFile, `community/${user.uid}/${Date.now()}-${newImageFile.name}`);
      }

      const authorName = user.displayName || (user.email ? user.email.split("@")[0] : "User");

      if (editingThreadId) {
        const existingThread = threads.find((thread) => thread.id === editingThreadId);
        if (!canManageThread(user, existingThread)) {
          throw new Error("You can only edit your own discussions.");
        }

        await updateThread(editingThreadId, {
          title,
          desc,
          category: newCategory,
          courseId: selectedCourse.id,
          courseName: selectedCourse.title,
          imageUrl: imageUrl || existingThread?.imageUrl || "",
        });
      } else {
        await createThread({
          title,
          desc,
          authorName,
          authorEmail: user.email || "",
          authorUid: user.uid || "",
          category: newCategory,
          courseId: selectedCourse.id,
          courseName: selectedCourse.title,
          imageUrl,
        });
      }

      resetForm();
      closeModal();
    } catch (e) {
      alert(e?.message || (editingThreadId ? "Failed to update discussion." : "Failed to post discussion."));
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="community-page">
      <div className="container my-5">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h3 className="fw-bold m-0">Community Discussions</h3>
            <p className="text-muted m-0">Connect with fellow learners</p>
          </div>

          <button className="btn btn-primary" data-bs-toggle="modal" data-bs-target="#newDiscussionModal" onClick={openCreateModal}>
            + New Discussion
          </button>
        </div>

        <div className="row g-4 align-items-start">
          <div className="col-lg-8 order-2 order-lg-1">
            <input
              type="text"
              className="form-control mb-3"
              placeholder="Search discussions..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />

            <div className="tabs d-flex gap-2 mb-4 flex-wrap">
              <button className={`tab-btn ${activeTab === "all" ? "active" : ""}`} onClick={() => setActiveTab("all")}>All Discussions</button>
              <button className={`tab-btn ${activeTab === "trending" ? "active" : ""}`} onClick={() => setActiveTab("trending")}>Trending</button>
              <button className={`tab-btn ${activeTab === "recent" ? "active" : ""}`} onClick={() => setActiveTab("recent")}>Recent</button>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <div className="text-muted small">
                Course Name: <strong>{activeCourseId ? (courses.find((c) => String(c.id) === String(activeCourseId))?.title || "All") : selectedCourseName}</strong>
                {q.trim() ? <> · Search: <strong>{q.trim()}</strong></> : null}
              </div>

              {(selectedCourseName !== "All" || q.trim() || activeCourseId) ? (
                <button
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    setSelectedCourseName("All");
                    setQ("");
                    setActiveCourseId("");
                    nav("/community", { replace: true });
                  }}
                >
                  Clear Filters
                </button>
              ) : null}
            </div>

            {loading ? (
              <div className="text-muted">Loading...</div>
            ) : viewData.length === 0 ? (
              <div className="text-muted">No discussions found.</div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {viewData.map((d) => {
                  const ownThread = canManageThread(user, d);
                  return (
                    <div className="discussion-card p-4" key={d.id} role="button" onClick={() => openThread(d.id)}>
                      <div className="d-flex flex-column gap-3">
                        <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                          <div>
                            <h5 className="fw-semibold m-0">{d.title}</h5>
                            <div className="text-muted small mt-2">Course Name: <strong>{d.courseName || "General"}</strong></div>
                            <div className="text-muted small mt-1">Category: <strong>{d.category || DISCUSSION_CATEGORIES[0]}</strong></div>
                            <div className="text-muted small mt-1">Author Email: <strong>{d.authorEmail || "Not available"}</strong></div>
                            <div className="text-muted small mt-1">Posted: <strong>{d.date ? new Date(d.date).toLocaleString() : "-"}</strong></div>
                          </div>
                          <div className="d-flex flex-column align-items-end gap-2">
                            <span className="badge bg-light text-dark">{(d.author || "User").toString()}</span>
                            {ownThread ? (
                              <div className="d-flex gap-2" onClick={(e) => e.stopPropagation()}>
                                <button className="btn btn-sm btn-outline-primary" onClick={() => startEditingThread(d)}>Edit</button>
                                <button className="btn btn-sm btn-outline-danger" onClick={() => onDeleteThread(d)}>Delete</button>
                              </div>
                            ) : null}
                          </div>
                        </div>

                        {d.imageUrl ? (
                          <img src={d.imageUrl} alt={d.title} className="w-100 rounded-3 border" style={{ maxHeight: 280, objectFit: "cover" }} />
                        ) : null}

                        <p className="text-muted mb-0">{d.desc}</p>

                        <small className="text-muted">{(d.views || 0)} views · {(d.replies || 0)} replies</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="col-lg-4 order-1 order-lg-2">
            <div className="card p-4 mb-4 shadow-sm border-0">
              <h6 className="fw-bold">Course Name</h6>
              <ul className="list-unstyled mt-3 mb-0 community-cats d-flex flex-column gap-2">
                {courseFilters.map((courseName) => (
                  <li
                    key={courseName}
                    role="button"
                    onClick={() => {
                      setSelectedCourseName(courseName);
                      setActiveCourseId("");
                      nav("/community", { replace: true });
                    }}
                    className={`rounded-3 px-3 py-2 border ${selectedCourseName === courseName && !activeCourseId ? "cat-active bg-primary text-white border-primary" : "bg-white"}`}
                  >
                    {courseName}
                  </li>
                ))}
              </ul>
            </div>

            <div className="card p-4 mb-4 shadow-sm border-0">
              <h6 className="fw-bold">Discussion Categories</h6>
              <div className="d-flex flex-wrap gap-2 mt-3">
                {DISCUSSION_CATEGORIES.map((item) => (
                  <span className="badge text-bg-light border" key={item}>{item}</span>
                ))}
              </div>
            </div>

            <div className="card p-4 shadow-sm border-0">
              <h6 className="fw-bold">Community Stats</h6>
              <p className="mb-1">Total Discussions: <strong>{threads.length}</strong></p>
              <p className="mb-0 text-muted small">Course filters update automatically when the admin adds a new course.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="modal fade" id="newDiscussionModal" tabIndex="-1" aria-hidden="true">
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content p-4">
            <h5 className="mb-3">{editingThreadId ? "Edit Discussion" : "New Discussion"}</h5>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Course Name</label>
                <select className="form-select" value={newCourseId} onChange={(e) => setNewCourseId(e.target.value)}>
                  {courseOptions.map((course) => (
                    <option key={course.id || "empty"} value={course.id}>{course.title}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label">Category</label>
                <select className="form-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {DISCUSSION_CATEGORIES.map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3">
              <label className="form-label">Discussion Title</label>
              <input className="form-control" placeholder="Title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            </div>

            <div className="mt-3">
              <label className="form-label">Discussion Description</label>
              <textarea className="form-control" placeholder="Description" rows={5} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
            </div>

            <div className="mt-3 mb-3">
              <label className="form-label">Image (optional)</label>
              <input type="file" className="form-control" accept="image/*" onChange={(e) => setNewImageFile(e.target.files?.[0] || null)} />
            </div>

            <div className="d-flex gap-2">
              <button className="btn btn-primary flex-grow-1" onClick={onPost} disabled={posting}>
                {posting ? (editingThreadId ? "Saving..." : "Posting...") : (editingThreadId ? "Save Changes" : "Post")}
              </button>
              {editingThreadId ? (
                <button className="btn btn-outline-secondary" onClick={resetForm} disabled={posting}>Cancel</button>
              ) : null}
            </div>

            {!user && <div className="text-muted small mt-2">You must sign in to post a new discussion.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
