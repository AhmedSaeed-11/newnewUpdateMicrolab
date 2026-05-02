import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getAllCourses } from "../lib/db";

export default function PersonalDevelopment() {
  const location = useLocation();
  const nav = useNavigate();

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  // ✅ UI state
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("All");
  const [level, setLevel] = useState("All");
  const [sortBy, setSortBy] = useState("Newest");

  useEffect(() => {
    (async () => {
      try {
        const all = await getAllCourses();
        setCourses(all || []);
      } catch (e) {
        console.error("Load courses error:", e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // ✅ Support deep-link filters from footer (ex: /personaldevelopment?level=Beginner)
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const lvl = sp.get("level");
    if (lvl) setLevel(lvl);

    const tp = sp.get("topic");
    if (tp) setTopic(tp);
  }, [location.search]);

  const topics = useMemo(() => {
    const set = new Set();
    for (const c of courses) {
      const t = (c?.topic || c?.topics || "").toString().trim();
      if (!t) continue;
      // allow topics to be string or array
      if (Array.isArray(c?.topics)) c.topics.forEach((x) => x && set.add(String(x)));
      else set.add(t);
    }
    return ["All", ...Array.from(set)];
  }, [courses]);

  const levels = ["All", "Beginner", "Intermediate", "Advanced"];

  const filtered = useMemo(() => {
    let data = [...courses];

    // search by title/provider
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      data = data.filter((c) => {
        const t = (c?.title || "").toLowerCase();
        const p = (c?.provider || "").toLowerCase();
        return t.includes(s) || p.includes(s);
      });
    }

    // topic filter
    if (topic !== "All") {
      data = data.filter((c) => {
        const t = c?.topic;
        const arr = c?.topics;
        if (Array.isArray(arr)) return arr.map(String).includes(String(topic));
        return String(t || "").toLowerCase() === String(topic).toLowerCase();
      });
    }

    // level filter
    if (level !== "All") {
      data = data.filter((c) => String(c?.level || "").toLowerCase() === String(level).toLowerCase());
    }

    // sort
    if (sortBy === "Duration") {
      data.sort((a, b) => (Number(a?.durationMinutes || a?.duration || 0) - Number(b?.durationMinutes || b?.duration || 0)));
    } else if (sortBy === "Popular") {
      data.sort((a, b) => (Number(b?.enrollments || 0) - Number(a?.enrollments || 0)));
    } else {
      // Newest (default)
      data.sort((a, b) => new Date(b?.createdAt || b?.date || 0) - new Date(a?.createdAt || a?.date || 0));
    }

    return data;
  }, [courses, search, topic, level, sortBy]);

  const clearFilters = () => {
    setSearch("");
    setTopic("All");
    setLevel("All");
    setSortBy("Newest");
    // clean url query
    nav("/personaldevelopment", { replace: true });
  };

  const CourseCard = ({ c }) => {
    const img = c?.image && c.image.trim() ? c.image : "";
    return (
      <div className="col-md-4">
        <div className="pd-course-card">
          <Link to={`/course/${c.id}`} className="text-decoration-none text-dark">
            {img ? (
              <img
                src={img}
                alt={c?.title || "Course"}
                className="w-100"
                style={{ height: 160, objectFit: "cover", borderRadius: 12 }}
              />
            ) : (
              <div className="pd-img-placeholder">Image</div>
            )}

            <h5 className="fw-bold mt-2">{c?.title || ""}</h5>
            <p className="text-muted small">{c?.description || ""}</p>
          </Link>

          <div className="d-flex justify-content-between small text-muted mt-3">
            <span>{c?.provider || ""}</span>
            <span>{c?.level || ""}</span>
            <span>{c?.duration || ""}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="pd-page">
      {/* HERO */}
      <section className="pd-hero">
        <h1 className="fw-bold">All Courses</h1>
        <p>Lorem ipsum dolor sit amet, consectetuer adipiscing elit.</p>

        <div className="pd-search">
          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="Search by course name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="btn btn-light" type="button">
              <i className="bi bi-search" />
            </button>
          </div>
        </div>
      </section>

      {/* Filters (visual section) */}
      <div className="container pd-filters">
        <div className="d-flex align-items-center gap-3 flex-wrap">
          <h5 className="fw-semibold me-3 m-0">Filter by</h5>

          <div className="dropdown">
            <button className="btn btn-light dropdown-toggle" data-bs-toggle="dropdown">
              Topics: {topic}
            </button>
            <ul className="dropdown-menu">
              {topics.map((t) => (
                <li key={t}>
                  <button className="dropdown-item" onClick={() => setTopic(t)}>
                    {t}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="dropdown">
            <button className="btn btn-light dropdown-toggle" data-bs-toggle="dropdown">
              Difficulty: {level}
            </button>
            <ul className="dropdown-menu">
              {levels.map((l) => (
                <li key={l}>
                  <button className="dropdown-item" onClick={() => setLevel(l)}>
                    {l}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="dropdown">
            <button className="btn btn-light dropdown-toggle" data-bs-toggle="dropdown">
              Sort: {sortBy}
            </button>
            <ul className="dropdown-menu">
              {["Newest", "Popular", "Duration"].map((s) => (
                <li key={s}>
                  <button className="dropdown-item" onClick={() => setSortBy(s)}>
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {(search.trim() || topic !== "All" || level !== "All" || sortBy !== "Newest") && (
            <button className="btn btn-outline-secondary btn-sm" onClick={clearFilters}>
              Clear
            </button>
          )}
        </div>
      </div>

      {/* LIST */}
      <div className="container pb-5">
        {loading ? (
          <p className="text-muted mt-4">Loading...</p>
        ) : (
          <div className="row g-4">
            {filtered.map((c) => (
              <CourseCard key={c.id} c={c} />
            ))}
          </div>
        )}
      </div>
      </div>
  );
}