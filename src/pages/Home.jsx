import { useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { useEffect, useState } from "react";
import { getRecentThreads } from "../lib/db";

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const goExplore = () => {
    if (user) navigate("/personaldevelopment");
    else navigate("/auth");
  };

const [recentThreads, setRecentThreads] = useState([]);
const [loadingThreads, setLoadingThreads] = useState(true);

// Fetch recent threads once when Home loads
useEffect(() => {
  (async () => {
    try {
      const data = await getRecentThreads(3);
      setRecentThreads(data);
    } catch (e) {
      console.error("Failed to load recent threads:", e);
    } finally {
      setLoadingThreads(false);
    }
  })();
}, []);


  return (
    <>
      {/* HERO / SLIDER */}
      <section className="hero" aria-label="AR Microcontroller Virtual Lab Educational Platform">
        <div className="hero-banner-frame">
          <img
            className="hero-banner-img hero-banner-base"
            src="/assets/home-hero-ar-microcontroller.png"
            alt="AR Microcontroller Virtual Lab Educational Platform"
          />
          <img
            className="hero-banner-img hero-banner-anim hero-banner-textfx"
            src="/assets/home-hero-ar-microcontroller.png"
            alt=""
            aria-hidden="true"
          />
          <img
            className="hero-banner-img hero-banner-anim hero-banner-chipfx"
            src="/assets/home-hero-ar-microcontroller.png"
            alt=""
            aria-hidden="true"
          />
          <div className="hero-vignette" aria-hidden="true" />
          <div className="hero-light-sweep" aria-hidden="true" />
        </div>
      </section>

      {/* WHAT WE PROVIDE */}
      <section className="provide py-5">
        <div className="container">
          <h2 className="text-center provide-title mb-4">What we provide for you</h2>

          <div className="row g-4 justify-content-center">
            <div className="col-md-4">
              <div className="provide-card provide-card-blue text-center">
                <div className="icon-circle">
                  <i className="bi bi-collection fs-5" />
                </div>
                <h5 className="mt-3">+1000 Courses</h5>
                <p className="m-0">Explore a wide range of courses in all fields</p>
              </div>
            </div>

            <div className="col-md-4">
              <div className="provide-card provide-card-orange text-center">
                <div className="icon-circle">
                  <i className="bi bi-people fs-5" />
                </div>
                <h5 className="mt-3">Industry Experts</h5>
                <p className="m-0">Professional content introduced by top experts</p>
              </div>
            </div>

            <div className="col-md-4">
              <div className="provide-card provide-card-blue text-center">
                <div className="icon-circle">
                  <i className="bi bi-lightning fs-5" />
                </div>
                <h5 className="mt-3">Unlimited Access</h5>
                <p className="m-0">Access all courses with one click</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PERSONAL DEVELOPMENT */}
      <section className="personal py-5">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-6">
              <h3 className="personal-title">Personal Development</h3>
              <p className="personal-desc">
                Learn Microcontrollers Using Augmented Reality
                Explore basic concepts and practical applications through an interactive experience that helps you understand faster and more easily.
              </p>
              <button className="btn btn-primary px-4" onClick={goExplore}>
                Explore
              </button>
            </div>

            <div className="col-lg-6 text-center position-relative">
              <img className="boy-img" src="/assets/BoyW.png" alt="Boy" />
              <img className="ellipse-img" src="/assets/Ellipse%208.png" alt="Ellipse" />
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="faq py-5">
        <div className="container">
          <h2 className="text-center mb-4 faq-title">Frequently Asked Questions</h2>

          <div className="accordion" id="faqAcc">
            {[
              {
                id: "q1",
                question: "1. What is augmented reality in microcontroller learning?",
                answer:
                  "Augmented reality helps students visualize electronic components, circuits, and connections in an interactive way, making learning easier and more engaging.",
                defaultOpen: true,
              },
              {
                id: "q2",
                question: "2. Is this platform suitable for beginners?",
                answer:
                  "Yes, the platform is designed for beginners and provides simple explanations, practical examples, and interactive learning experiences.",
              },
              {
                id: "q3",
                question: "3. What will I learn on this platform?",
                answer:
                  "You will learn the basics of microcontrollers, electronic components, circuit connections, and how to apply them in real projects using augmented reality.",
              },
              {
                id: "q4",
                question: "4. Do I need prior programming experience?",
                answer:
                  "No, prior programming experience is not required. The lessons are structured step by step to help learners start from the basics.",
              },
              {
                id: "q5",
                question: "5. What devices do I need to use the AR features?",
                answer:
                  "You only need a smartphone, tablet, or computer that supports augmented reality features and internet access.",
              },
              {
                id: "q6",
                question: "6. Can I practice with real projects?",
                answer:
                  "Yes, the platform includes practical activities and project-based examples to help you apply what you learn.",
              },
              {
                id: "q7",
                question: "7. Which microcontrollers are covered?",
                answer:
                  "The platform can introduce popular microcontrollers such as Arduino, PIC, and AVR depending on the course content.",
              },
              {
                id: "q8",
                question: "8. How does AR improve learning?",
                answer:
                  "AR makes abstract concepts easier to understand by turning them into interactive visual experiences that students can explore in real time.",
              },
            ].map((item) => (
              <div className="accordion-item" key={item.id}>
                <h2 className="accordion-header">
                  <button
                    className={`accordion-button ${item.defaultOpen ? "" : "collapsed"}`}
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target={`#${item.id}`}
                    aria-expanded={item.defaultOpen ? "true" : "false"}
                    aria-controls={item.id}
                  >
                    {item.question}
                  </button>
                </h2>
                <div id={item.id} className={`accordion-collapse collapse ${item.defaultOpen ? "show" : ""}`}>
                  <div className="accordion-body">{item.answer}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>




{/* ==============================
    Recent Discussions Section
   ============================== */}
<section className="container my-4">
  <div className="d-flex justify-content-between align-items-center mb-2">
    <h5 className="fw-bold m-0">Recent Discussions</h5>

    {/* Go to Community page */}
    <button
  type="button" // ✅ IMPORTANT (prevents form submit)
  className="btn btn-link fw-semibold"
  onClick={() => navigate("/community")}
>
  View All
</button>
  </div>

  {loadingThreads ? (
    <div className="text-muted">Loading...</div>
  ) : recentThreads.length === 0 ? (
    <div className="text-muted">No discussions yet.</div>
  ) : (
    <div className="row g-3">
      {recentThreads.map((t) => (
        <div key={t.id} className="col-md-4">
          <div className="card h-100 shadow-sm border-0">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <h6 className="fw-bold mb-1">{t.title || "Untitled"}</h6>
                <span className="badge bg-light text-dark">New</span>
              </div>

              <p className="text-muted small mb-3">
                {(t.desc || "").slice(0, 80)}
                {(t.desc || "").length > 80 ? "..." : ""}
              </p>

              {/* Open discussion details */}
<div className="d-flex justify-content-end">
  <button
    type="button"
    className="btn btn-outline-primary btn-sm"
    onClick={() => navigate(`/discussion/${t.id}`)}
  >
    Open
  </button>
</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )}
</section>

    </>
  );
}