import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { registerUser, loginUser, googleLogin, resetPassword } from "../lib/auth.js";

export default function Auth() {
  const nav = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/";

  const [tab, setTab] = useState(() => {
    return location.state?.from ? "login" : (sessionStorage.getItem("microlab-auth-tab") || "create");
  });
  const [createData, setCreateData] = useState({ fullname: "", email: "", password: "", confirmPassword: "" });
  const [loginData, setLoginData] = useState(() => ({
    email: sessionStorage.getItem("microlab-login-email") || "",
    password: sessionStorage.getItem("microlab-login-password") || "",
  }));
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    sessionStorage.setItem("microlab-auth-tab", tab);
  }, [tab]);

  useEffect(() => {
    sessionStorage.setItem("microlab-login-email", loginData.email || "");
    sessionStorage.setItem("microlab-login-password", loginData.password || "");
  }, [loginData.email, loginData.password]);

  const switchTab = (nextTab) => {
    setTab(nextTab);
    sessionStorage.setItem("microlab-auth-tab", nextTab);
  };

  async function handleForgotPassword() {
    const email = loginData.email?.trim();

    if (!email) {
      alert("Please enter your email first.");
      switchTab("login");
      return;
    }

    const res = await resetPassword(email);

    if (res.success) alert("Password reset email has been sent successfully.");
    else alert(res.error);
  }

  async function onCreateSubmit(e) {
    e.preventDefault();
    setAuthLoading(true);

    try {
      if (createData.password.length < 8) {
        alert("Password must be at least 8 characters.");
        return;
      }

      if (createData.password !== createData.confirmPassword) {
        alert("Password and Confirm Password do not match.");
        return;
      }

      const res = await registerUser(createData.email, createData.password, createData.fullname);
      if (res.success) nav(redirectTo, { replace: true });
      else alert(res.error);
    } finally {
      setAuthLoading(false);
    }
  }

  async function onLoginSubmit(e) {
    e.preventDefault();
    setAuthLoading(true);
    sessionStorage.setItem("microlab-auth-tab", "login");

    try {
      const email = loginData.email.trim();
      const password = loginData.password;

      const res = await loginUser(email, password);
      if (res.success) {
        sessionStorage.setItem("microlab-auth-tab", "login");
        sessionStorage.removeItem("microlab-login-password");

        // Give Firebase AuthContext a moment to receive the signed-in user
        // before navigating to a protected route. This prevents the first-login bounce.
        await new Promise((resolve) => setTimeout(resolve, 450));

        nav(redirectTo, { replace: true });
        return;
      }

      switchTab("login");
      setLoginData({ email, password });
      alert(res.error);
    } finally {
      setAuthLoading(false);
    }
  }

  async function onGoogle() {
    const res = await googleLogin();
    if (res.success) nav(redirectTo, { replace: true });
    else alert(res.error);
  }

  return (
    <div className="auth-layout">
      <aside className="left-aside">
        <div className="logo">MicroLab</div>
        <h1 className="left-title">
          Start<br />Learning<br />Now
        </h1>
        <svg className="left-shape" viewBox="0 0 800 800" preserveAspectRatio="xMidYMid meet">
          <circle cx="400" cy="400" r="400" fill="#0b3b6d" opacity="0.14" />
        </svg>
      </aside>

      <main className="right-panel">
        <ul className="custom-tabs">
          <li className={`tab ${tab === "create" ? "active" : ""}`} onClick={() => !authLoading && switchTab("create")}>
            Create Account
          </li>
          <li className={`tab ${tab === "login" ? "active" : ""}`} onClick={() => !authLoading && switchTab("login")}>
            Log in
          </li>
        </ul>

        {tab === "create" && (
          <section className="auth-card">
            <div className="card-body fade-slide show">
              <h2 className="fw-bold mb-1">Welcome to MicroLab</h2>
              <p className="muted mb-4">Start learning and create your account</p>

              <form onSubmit={onCreateSubmit} noValidate>
                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Full name"
                    value={createData.fullname}
                    onChange={(e) => setCreateData({ ...createData, fullname: e.target.value })}
                    required
                  />
                </div>

                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Email"
                    type="email"
                    value={createData.email}
                    onChange={(e) => setCreateData({ ...createData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Password"
                    type="password"
                    value={createData.password}
                    onChange={(e) => setCreateData({ ...createData, password: e.target.value })}
                    minLength={8}
                    required
                  />
                </div>

                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Confirm Password"
                    type="password"
                    value={createData.confirmPassword}
                    onChange={(e) => setCreateData({ ...createData, confirmPassword: e.target.value })}
                    minLength={8}
                    required
                  />
                  {createData.confirmPassword && createData.password !== createData.confirmPassword ? (
                    <div className="form-text text-danger fw-semibold">
                      Passwords do not match.
                    </div>
                  ) : null}
                </div>

                <div className="d-grid mb-3">
                  <button className="btn main-btn" type="submit" disabled={authLoading}>
                    {authLoading ? "Please wait..." : "Create Account"}
                  </button>
                </div>

                <div className="text-center muted mb-3">Or Sign up with</div>

                <button
                  type="button"
                  className="google-btn w-100 d-flex align-items-center justify-content-center"
                  onClick={onGoogle}
                >
                  <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" width="22" alt="g" />
                  <span className="ms-2">Sign up with Google</span>
                </button>
              </form>
            </div>
          </section>
        )}

        {tab === "login" && (
          <section className="auth-card">
            <div className="card-body fade-slide show">
              <h2 className="fw-bold mb-1">Welcome Back</h2>
              <p className="muted mb-4">Login to continue learning</p>

              <form onSubmit={onLoginSubmit} noValidate>
                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Email"
                    type="email"
                    value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    required
                  />
                </div>

                <div className="mb-3">
                  <input
                    className="form-control"
                    placeholder="Password"
                    type="password"
                    value={loginData.password}
                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    required
                  />
                </div>

                <div className="text-end mb-3">
                  <button type="button" className="btn btn-link p-0" onClick={handleForgotPassword}>
                    Forgot Password?
                  </button>
                </div>

                <div className="d-grid mb-3">
                  <button className="btn main-btn" type="submit" disabled={authLoading}>
                    {authLoading ? "Signing in..." : "Sign In"}
                  </button>
                </div>

                <div className="text-center muted mb-3">Or Sign in with</div>

                <button
                  type="button"
                  className="google-btn w-100 d-flex align-items-center justify-content-center"
                  onClick={onGoogle}
                >
                  <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" width="22" alt="g" />
                  <span className="ms-2">Sign in with Google</span>
                </button>
              </form>
            </div>
          </section>
        )}
      </main>

      <style>{`
        :root{--primary:#063f86;--muted:#9aa3b2}
        *{box-sizing:border-box}
        body{font-family:Inter,system-ui,Arial;background:#fff;margin:0}
        .auth-layout{display:flex;min-height:100vh}
        .left-aside{width:34%;background:linear-gradient(180deg,var(--primary),#0a2e66);padding:72px 48px;color:#fff;position:relative;overflow:hidden}
        .left-aside .logo{font-weight:700;margin-bottom:18px;font-size:26px}
        .left-title{font-size:64px;font-weight:800;line-height:0.95;margin-top:40px}
        .left-shape{position:absolute;left:-120px;bottom:-120px;opacity:0.08;width:520px;height:520px}
        .right-panel{width:66%;padding:72px}
        .custom-tabs{display:flex;gap:28px;border-bottom:0;margin-bottom:18px;list-style:none;padding:0}
        .custom-tabs .tab{color:var(--muted);padding:8px 4px;cursor:pointer;position:relative}
        .custom-tabs .tab.active{color:var(--primary);font-weight:600}
        .custom-tabs .tab.active::after{content:"";position:absolute;left:0;right:0;height:3px;background:var(--primary);bottom:-12px;border-radius:2px}
        .auth-card .card-body{padding:0;max-width:600px}
        .muted{color:var(--muted)}
        .form-control{border-radius:12px;border:1px solid #e1e6ee;padding:14px 18px}
        .main-btn{background:var(--primary);color:#fff;border-radius:12px;padding:12px 16px;border:0}
        .google-btn{border:1px solid #e1e6ee;border-radius:12px;padding:12px 14px;background:#fff;cursor:pointer}
        .fade-slide{opacity:0;transform:translateY(8px);transition:all .36s}
        .fade-slide.show{opacity:1;transform:none}
        @media (max-width:991px){.left-aside{display:none}.right-panel{width:100%;padding:32px}}
      `}</style>
    </div>
  );
}