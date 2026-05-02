// src/pages/About.jsx
import { useMemo } from "react";

export default function About() {
  // About story (edit anytime)
  const story = useMemo(
    () => ({
      title: "Our Story",
      text:
        "MicroLab is built to help learners grow through practical, project-based courses. " +
        "We focus on real skills, clear learning paths, and a community that supports you from day one.",
    }),
    []
  );

  // Team list (first two names only + your order)
  const team = useMemo(
    () => [
      { name: "Nada Abdelnasser", role: "Team Member" },
      { name: "Ahmed Yasser", role: "Team Member" },
      { name: "Thomas Ramy", role: "Team Member" },
      { name: "Ahmed Saeed", role: "Team Member" },
      { name: "Alhassan Mahmoud", role: "Team Member" },
      { name: "Adham Ahmed", role: "Team Member" },
      { name: "George Gamal", role: "Team Member" },
      { name: "Ahmed Nasef", role: "Team Member" },
    ],
    []
  );

  // One shared image for all members (you can replace later)
  const sharedImg =
    "https://ui-avatars.com/api/?background=0d2b6b&color=fff&size=400&name=MicroLab";

  return (
    <div className="about-page">
      {/* HERO */}
      <section className="about-hero">
        <span className="about-blob b1" />
        <span className="about-blob b2" />

        <div className="container text-center">
          <h1 className="about-title">{story.title}</h1>
          <p className="about-story">{story.text}</p>

          <div className="row g-3 justify-content-center mt-4">
            <div className="col-md-3 col-10">
              <div className="about-stat">
                <div className="about-stat-value">Practical</div>
                <div className="about-stat-label">Project-based learning</div>
              </div>
            </div>
            <div className="col-md-3 col-10">
              <div className="about-stat">
                <div className="about-stat-value">Clear</div>
                <div className="about-stat-label">Guided learning paths</div>
              </div>
            </div>
            <div className="col-md-3 col-10">
              <div className="about-stat">
                <div className="about-stat-value">Community</div>
                <div className="about-stat-label">Support & discussions</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TEAM */}
      <section className="container py-5">
        <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-3">
          <div>
            <h2 className="about-section-title mb-1">Our Team</h2>
            <p className="text-muted m-0">People behind MicroLab</p>
          </div>
        </div>

        <div className="row g-4">
          {team.map((m) => (
            <div className="col-lg-3 col-md-4 col-6" key={m.name}>
              <div className="about-member">
                <img className="about-member-img" src={sharedImg} alt={m.name} />
                <div className="about-member-body">
                  <div className="about-member-name">{m.name}</div>
                  <div className="about-member-role">{m.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* MISSION */}
      <section className="container pb-5">
        <div className="about-mission">
          <div>
            <h3 className="about-section-title mb-2">Our Mission</h3>
            <p className="text-muted m-0">
              Make learning simple, practical, and motivating — with progress you can actually feel.
            </p>
          </div>

          <div className="d-flex gap-2 flex-wrap justify-content-end">
            <span className="about-pill">Hands-on</span>
            <span className="about-pill">Modern Skills</span>
            <span className="about-pill">Mentorship</span>
            <span className="about-pill">Community</span>
          </div>
        </div>
      </section>
    </div>
  );
}
