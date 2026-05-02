import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Vite feature: import markdown file as a raw string
import arduinoBook from "../content/arduino.md?raw";

export default function Content() {
  // You can change this later to support multiple books
  const [md] = useState(arduinoBook);

  // Optional: build a quick table of contents (simple version)
  const headings = useMemo(() => {
    return md
      .split("\n")
      .filter((line) => line.startsWith("#"))
      .map((line) => line.replace(/^#+\s*/, ""));
  }, [md]);

  return (
    <div className="container py-4">
      {/* Page title */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3 className="m-0">Arduino Book</h3>
        <small className="text-muted">Content</small>
      </div>

      <div className="row g-3">
        {/* Left: Table of contents */}
        <div className="col-md-3">
          <div className="card p-3">
            <h6 className="fw-bold">Table of Contents</h6>
            <ul className="small m-0 ps-3">
              {headings.slice(0, 12).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
            <hr />
            <p className="small text-muted m-0">
              Later we can make this clickable.
            </p>
          </div>
        </div>

        {/* Right: Markdown content */}
        <div className="col-md-9">
          <div className="card p-4">
            {/* Markdown renderer */}
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}