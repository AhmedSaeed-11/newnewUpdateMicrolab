import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";

export default function SiteFooter() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const goTo = (path) => {
    if (user) navigate(path);
    else navigate("/auth", { state: { from: path } });
  };

  return (
    <footer className="site-footer py-4">
      <div className="container d-flex flex-wrap gap-2 justify-content-between align-items-start">
        
        {/* EXPLORE */}
        <div>
          <h6 className="fw-bold footer-heading">EXPLORE</h6>
          <ul className="list-unstyled m-0">
            <li>
              <Link className="footer-link text-decoration-none" to="/">Home</Link>
            </li>
            <li>
              <button className="footer-link" onClick={() => goTo("/personaldevelopment")}>
                Courses
              </button>
            </li>
            <li>
              <button className="footer-link" onClick={() => goTo("/blog")}>
                Blog
              </button>
            </li>
            <li>
              <button className="footer-link" onClick={() => goTo("/community")}>
                Community
              </button>
            </li>
          </ul>
        </div>

        {/* COURSES */}
        <div>
          <h6 className="fw-bold footer-heading">Courses</h6>
          <ul className="list-unstyled m-0">
            <li>
              <button className="footer-link" onClick={() => goTo("/personaldevelopment?level=Beginner") }>
                Beginner
              </button>
            </li>
            <li>
              <button className="footer-link" onClick={() => goTo("/personaldevelopment?level=Intermediate") }>
                Intermediate
              </button>
            </li>
            <li>
              <button className="footer-link" onClick={() => goTo("/personaldevelopment?level=Advanced") }>
                Advanced
              </button>
            </li>
          </ul>
        </div>

        {/* COMMUNITY */}
        <div>
          <h6 className="fw-bold footer-heading">Join Our Community</h6>
          <button className="footer-link" onClick={() => goTo("/community")}>
            MicroLab 🔗
          </button>
        </div>

        {/* POLICIES */}
        <div>
          <h6 className="fw-bold footer-heading">Policies</h6>
          <button className="footer-link" onClick={() => goTo("/privacy")}>
            PRIVACY POLICY
          </button>
          <button className="footer-link d-block" onClick={() => goTo("/terms")}>
            TERMS & CONDITIONS
          </button>
        </div>

      </div>

      <div className="container pt-3">
        <div className="footer-line" />
        <small className="d-block text-center mt-3">
          © {new Date().getFullYear()} MicroLab. All rights reserved
        </small>
      </div>

      <style>{`
        .footer-link {
          background: none;
          border: none;
          padding: 0;
          color: inherit;
          cursor: pointer;
          text-align: left;
          font-size: 14px;
        }
        .footer-link {
  background: none;
  border: none;
  padding: 0;
  color: inherit;
  cursor: pointer;
  text-align: left;
  font-size: 14px;
  text-decoration: none;
}

.footer-link:hover {
  color: #0d2b6b;
  text-decoration: none;
}

      `}</style>
    </footer>
  );
}