import { useMemo, useState } from "react";

// NOTE:
// This is a lightweight in-page AR-style explainer (not a live camera AR scene).
// - It displays a PIC concept diagram.
// - The learner enters code.
// - The UI shows a guided explanation, line-by-line highlights, and the expected output.

const SAMPLE_CODE = `; PIC16F877A - LED Blink (conceptual)
    ORG 0x0000
    BSF STATUS, RP0      ; Bank1
    CLRF TRISB           ; PORTB output
    BCF STATUS, RP0      ; Bank0

LOOP:
    BSF PORTB, 0         ; LED ON  (RB0=1)
    CALL DELAY
    BCF PORTB, 0         ; LED OFF (RB0=0)
    CALL DELAY
    GOTO LOOP
`;

export default function ARPicExperience({ onComplete }) {
  const [code, setCode] = useState("");
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(-1);

  const normalized = (s) =>
    (s || "")
      .replace(/\r/g, "")
      .trim()
      .replace(/[ \t]+/g, " ")
      .toLowerCase();

  const isCorrect = useMemo(() => {
    // Update this rule if you want to validate a different PIC code pattern.
    // The current rule accepts code that includes LOOP + BSF PORTB,0 + BCF PORTB,0.
    const s = normalized(code);
    return s.includes("loop") && s.includes("bsf portb, 0") && s.includes("bcf portb, 0");
  }, [code]);

  const lines = useMemo(() => code.replace(/\r/g, "").split("\n"), [code]);

  const steps = useMemo(
    () => [
      {
        title: "Reset Vector (0x0000)",
        desc: "After reset, the PIC starts at address 0x0000. ORG 0x0000 makes the program entry point explicit.",
      },
      {
        title: "Switch to Bank1",
        desc: "BSF STATUS,RP0 switches to Bank1 so the TRIS registers can be configured.",
      },
      {
        title: "Configure PORTB output",
        desc: "CLRF TRISB makes all PORTB pins outputs (0 = output), so RB0 can drive the LED.",
      },
      {
        title: "Back to Bank0",
        desc: "BCF STATUS,RP0 returns to Bank0 so the PORT registers themselves can be written.",
      },
      {
        title: "Main loop",
        desc: "The LOOP turns the LED on (RB0=1), waits, turns it off (RB0=0), waits again, and repeats forever.",
      },
      {
        title: "Output",
        desc: "Final output: the LED connected to RB0 keeps blinking on and off repeatedly.",
      },
    ],
    []
  );

  const run = () => {
    setStarted(true);
    if (!isCorrect) return;
    setStep(0);
  };

  const next = () => {
    setStep((s) => {
      const n = s + 1;
      if (n >= steps.length) {
        // finished
        if (typeof onComplete === "function") onComplete();
        return steps.length - 1;
      }
      if (n === steps.length - 1) {
        // reaching last step counts as complete
        if (typeof onComplete === "function") onComplete();
      }
      return n;
    });
  };

  const prev = () => {
    setStep((s) => {
      const n = s - 1;
      if (n < 0) return 0;
      return n;
    });
  };

  const reset = () => {
    setStarted(false);
    setStep(-1);
  };

  return (
    <div className="card p-4 shadow-sm">
      <p className="text-muted">
        Enter the PIC code below. When you press <b>Run</b>, MicroLab will visualize the flow inside the PIC and
        show the output.
      </p>

      <div className="row g-3">
        {/* Left: diagram */}
        <div className="col-lg-5">
          <div className="border rounded-3 p-3" style={{ background: "#fafafa" }}>
            <div className="fw-bold mb-2">PIC16F877A (concept diagram)</div>
            <svg viewBox="0 0 420 260" width="100%" height="260">
              <rect x="40" y="30" width="340" height="200" rx="16" fill="#fff" stroke="#c9d2e3" />
              <text x="210" y="70" textAnchor="middle" fontSize="16" fill="#0d2b6b" fontWeight="700">
                PIC16F877A
              </text>
              <rect x="85" y="92" width="250" height="42" rx="10" fill="#f4f6fb" stroke="#c9d2e3" />
              <text x="210" y="118" textAnchor="middle" fontSize="13" fill="#333">
                CPU (RISC) + Control Unit
              </text>
              <rect x="85" y="146" width="120" height="58" rx="10" fill="#f4f6fb" stroke="#c9d2e3" />
              <text x="145" y="176" textAnchor="middle" fontSize="13" fill="#333">
                Program
              </text>
              <text x="145" y="195" textAnchor="middle" fontSize="13" fill="#333">
                Memory
              </text>
              <rect x="215" y="146" width="120" height="58" rx="10" fill="#f4f6fb" stroke="#c9d2e3" />
              <text x="275" y="176" textAnchor="middle" fontSize="13" fill="#333">
                Data
              </text>
              <text x="275" y="195" textAnchor="middle" fontSize="13" fill="#333">
                Memory
              </text>
              <text x="210" y="236" textAnchor="middle" fontSize="12" fill="#666">
                I/O: PORTB (RB0 -> LED)
              </text>
            </svg>
          </div>

          <div className="mt-3">
            <div className="small text-muted mb-2">Hint code (you can paste and edit):</div>
            <button
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setCode(SAMPLE_CODE)}
            >
              Paste sample code
            </button>
          </div>
        </div>

        {/* Right: code + steps */}
        <div className="col-lg-7">
          <textarea
            className="form-control"
            rows={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste your PIC code here..."
          />

          <div className="d-flex gap-2 flex-wrap mt-3">
            <button className="btn btn-primary" onClick={run}>
              Run
            </button>
            <button className="btn btn-outline-secondary" onClick={reset}>
              Reset
            </button>

            {started && isCorrect ? (
              <>
                <button className="btn btn-outline-primary ms-auto" onClick={prev} disabled={step <= 0}>
                  ◀ Prev
                </button>
                <button className="btn btn-outline-primary" onClick={next} disabled={step >= steps.length - 1}>
                  Next ▶
                </button>
              </>
            ) : null}
          </div>

          {started && !isCorrect ? (
            <div className="alert alert-warning mt-3">
              The code does not match the expected PIC blink example.
              <br />
              Use <b>Paste sample code</b> and then press Run.
            </div>
          ) : null}

          {started && isCorrect ? (
            <div className="mt-3">
              <div className="card p-3">
                <div className="d-flex justify-content-between align-items-center">
                  <div className="fw-bold">Step {step + 1} / {steps.length}: {steps[step]?.title}</div>
                  <span className="badge bg-success">PIC AR</span>
                </div>
                <p className="text-muted mb-0 mt-2">{steps[step]?.desc}</p>
              </div>

              <div className="card p-3 mt-3">
                <div className="fw-bold mb-2">Code (highlight view)</div>
                <pre className="m-0" style={{ whiteSpace: "pre-wrap" }}>
                  {lines.map((ln, i) => {
                    // Highlight idea:
                    // - steps 0..3 => init lines (0..6)
                    // - step 4 => loop lines (7..end)
                    // - step 5 => no highlight
                    const highlight =
                      (step >= 0 && step <= 3 && i <= 6) ||
                      (step === 4 && i >= 7);
                    return (
                      <div
                        key={i}
                        style={{
                          padding: "2px 6px",
                          borderRadius: 6,
                          background: highlight ? "#fff3cd" : "transparent",
                        }}
                      >
                        {ln}
                      </div>
                    );
                  })}
                </pre>
              </div>

              <div className="card p-3 mt-3">
                <div className="fw-bold mb-2">Output</div>
                <div className="d-flex align-items-center gap-2">
                  <span className="badge bg-dark">RB0</span>
                  <span className="text-muted">LED Blink (ON/OFF 반복)</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
