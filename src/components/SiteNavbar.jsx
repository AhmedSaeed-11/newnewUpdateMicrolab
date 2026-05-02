import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { canAccessInstructorDashboard, isAdminEmail } from "../lib/adminConfig";
import NotificationBell from "./NotificationBell";

export default function SiteNavbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.displayName || user?.email?.split("@")[0] || "User";
  const email = (user?.email || "").toLowerCase();
  const showInstructorDashboard = canAccessInstructorDashboard(email);
  const showAdminDashboard = isAdminEmail(email);

  return (
    <nav className="navbar navbar-expand-lg navbar-light bg-white shadow-sm">
      <div className="container">
        <Link className="navbar-brand fw-bold" to="/">
          MicroLab
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNav"
          aria-controls="mainNav"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav mx-auto mb-2 mb-lg-0 gap-lg-2">
            <li className="nav-item">
              <NavLink className="nav-link" to="/">
                Home
              </NavLink>
            </li>

            <li className="nav-item dropdown">
              <a className="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown">
                Courses
              </a>
              <ul className="dropdown-menu">
                <li>
                  <button className="dropdown-item" onClick={() => navigate("/personaldevelopment")}>
                    Personal Development
                  </button>
                </li>
              </ul>
            </li>

            <li className="nav-item">
              <NavLink className="nav-link" to="/about">
                About
              </NavLink>
            </li>

            <li className="nav-item">
              <NavLink className="nav-link" to="/community">
                Community
              </NavLink>
            </li>
          </ul>

          {!user ? (
            <button className="btn btn-dark px-4" onClick={() => navigate("/auth")}>
              Sign In
            </button>
          ) : (
            <div className="d-flex align-items-center gap-2">
              <NotificationBell />
              <div className="dropdown">
                <button className="btn btn-dark dropdown-toggle px-4" type="button" data-bs-toggle="dropdown">
                  {displayName}
                </button>

              <ul className="dropdown-menu dropdown-menu-end shadow">
                {showInstructorDashboard ? (
                  <li>
                    <button className="dropdown-item" onClick={() => navigate("/instructor")}>
                      <i className="bi bi-mortarboard me-2"></i>
                      Instr. Dashboard
                    </button>
                  </li>
                ) : null}

                {showAdminDashboard ? (
                  <li>
                    <button className="dropdown-item" onClick={() => navigate("/admin")}>
                      <i className="bi bi-speedometer2 me-2"></i>
                      Admin Dashboard
                    </button>
                  </li>
                ) : null}

                {(showInstructorDashboard || showAdminDashboard) ? <li><hr className="dropdown-divider" /></li> : null}

                <li>
                  <button className="dropdown-item" onClick={() => navigate("/profile")}>
                    <i className="bi bi-person me-2"></i>
                    Profile
                  </button>
                </li>

                <li>
                  <button className="dropdown-item" onClick={() => navigate("/setting")}>
                    <i className="bi bi-gear me-2"></i>
                    Settings
                  </button>
                </li>

                <li><hr className="dropdown-divider" /></li>

                <li>
                  <button
                    className="dropdown-item text-danger"
                    type="button"
                    onClick={async () => {
                      await logout();
                      navigate("/");
                    }}
                  >
                    <i className="bi bi-box-arrow-right me-2"></i>
                    Logout
                  </button>
                </li>
              </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
