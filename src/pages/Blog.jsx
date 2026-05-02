import { useEffect, useMemo, useState } from "react";
import { getAllCourses, getPosts } from "../lib/db";

function formatDate(value) {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toLocaleString();
}

export default function Blog() {
  const [loading, setLoading] = useState(true);
  const [posts, setPosts] = useState([]);
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCourse, setSelectedCourse] = useState("All");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [postsData, coursesData] = await Promise.all([getPosts(), getAllCourses()]);
        setPosts(postsData || []);
        setCourses(coursesData || []);
      } catch (error) {
        console.error(error);
        setPosts([]);
        setCourses([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const courseFilters = useMemo(() => {
    const fromCourses = (courses || []).map((course) => course?.title).filter(Boolean);
    const fromPosts = (posts || []).map((post) => post?.courseName).filter(Boolean);
    return ["All", ...Array.from(new Set([...fromCourses, ...fromPosts]))];
  }, [courses, posts]);

  const filteredPosts = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return [...posts].filter((post) => {
      const matchesCourse = selectedCourse === "All" || (post.courseName || "General") === selectedCourse;
      const matchesSearch = !keyword || [post.title, post.content, post.courseName, post.authorName]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword));
      return matchesCourse && matchesSearch;
    });
  }, [posts, search, selectedCourse]);

  return (
    <div className="container py-5">
      <div className="mb-4">
        <h2 className="fw-bold mb-1">Blog</h2>
        <p className="text-muted mb-0">Read course updates, notes, and learning posts published by the admin.</p>
      </div>

      <div className="row g-4 align-items-start">
        <div className="col-lg-8 order-2 order-lg-1">
          <input
            type="text"
            className="form-control mb-4"
            placeholder="Search blog posts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {loading ? (
            <div className="text-muted">Loading...</div>
          ) : filteredPosts.length === 0 ? (
            <div className="text-muted">No blog posts found.</div>
          ) : (
            <div className="d-flex flex-column gap-4">
              {filteredPosts.map((post) => (
                <article className="card shadow-sm border-0" key={post.id}>
                  <div className="row g-0">
                    {post.coverUrl ? (
                      <div className="col-md-4">
                        <img
                          src={post.coverUrl}
                          alt={post.title}
                          className="w-100 h-100"
                          style={{ objectFit: "cover", minHeight: 220 }}
                        />
                      </div>
                    ) : null}

                    <div className={post.coverUrl ? "col-md-8" : "col-12"}>
                      <div className="card-body p-4 text-start">
                        <div className="d-flex flex-wrap gap-2 mb-3">
                          <span className="badge text-bg-primary-subtle text-primary-emphasis border border-primary-subtle">
                            Course Name: {post.courseName || "General"}
                          </span>
                          {post.date ? (
                            <span className="badge text-bg-light border">{formatDate(post.date)}</span>
                          ) : null}
                        </div>

                        <h4 className="fw-bold mb-2">{post.title}</h4>
                        <div className="text-muted small mb-3">By {post.authorName || "Admin"}</div>
                        <p className="text-muted mb-0" style={{ whiteSpace: "pre-wrap" }}>{post.content}</p>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="col-lg-4 order-1 order-lg-2">
          <div className="card shadow-sm border-0 sticky-lg-top" style={{ top: 100 }}>
            <div className="card-body p-4">
              <h5 className="fw-bold mb-3">Course Name</h5>
              <div className="d-flex flex-column gap-2">
                {courseFilters.map((courseName) => {
                  const isActive = selectedCourse === courseName;
                  return (
                    <button
                      key={courseName}
                      className={`btn text-start ${isActive ? "btn-primary" : "btn-outline-secondary"}`}
                      onClick={() => setSelectedCourse(courseName)}
                    >
                      {courseName}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
