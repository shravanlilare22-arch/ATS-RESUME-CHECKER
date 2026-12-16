
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import logo from "../assets/logo.png";
import "../intro.css";

const SCAN_MS = 2000;
const HOLD_MS = 300;
const WIPE_EASE = [0.7, 0, 0.2, 1];

// Radar chips
const CHIPS = [
  { label: "React", angle: 25, ok: true },
  { label: "Python", angle: 95, ok: true },
  { label: "FastAPI", angle: 165, ok: true },
  { label: "Docker", angle: 235, ok: false },
  { label: "MongoDB", angle: 305, ok: true },
];

const TICKS = Array.from({ length: 48 }, (_, i) => i);
const ARC_R = 86;
const ARC_LEN = 2 * Math.PI * ARC_R;

const easeInOut = (t) =>
  t < 0.5
    ? 2 * t * t
    : 1 - Math.pow(-2 * t + 2, 2) / 2;

// Har page load aur refresh par intro show hoga
function shouldShowIntro() {
  if (typeof window === "undefined") return false;

  // Sirf home page par
  if (window.location.pathname !== "/") return false;

  // Reduced motion users ke liye disable
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }

  return true;
}

function IntroSplash() {
  const [show, setShow] = useState(shouldShowIntro);
  const [progress, setProgress] = useState(0);
  const [canSkip, setCanSkip] = useState(false);

  const finishedRef = useRef(false);

  // Finish intro
  const finish = useCallback(() => {
    if (finishedRef.current) return;

    finishedRef.current = true;
    setShow(false);
  }, []);

  // Intro ke dauran page scrolling disable
  useEffect(() => {
    if (!show) return undefined;

    document.documentElement.classList.add("intro-lock");

    return () => {
      document.documentElement.classList.remove("intro-lock");
    };
  }, [show]);

  // Radar scan animation
  useEffect(() => {
    if (!show) return undefined;

    let raf = 0;
    let holdTimer = 0;
    let last = -1;

    const startedAt = performance.now();

    const skipTimer = window.setTimeout(() => {
      setCanSkip(true);
    }, 400);

    const tick = (now) => {
      const t = Math.min(
        1,
        (now - startedAt) / SCAN_MS
      );

      if (t - last > 0.006 || t === 1) {
        last = t;
        setProgress(t);
      }

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        holdTimer = window.setTimeout(finish, HOLD_MS);
      }
    };

    raf = requestAnimationFrame(tick);

    // Escape key se skip
    const onKey = (e) => {
      if (e.key === "Escape") {
        finish();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(holdTimer);
      window.clearTimeout(skipTimer);
      window.removeEventListener("keydown", onKey);
    };
  }, [show, finish]);

  const eased = easeInOut(progress);
  const sweep = eased * 360;
  const percent = Math.round(eased * 100);
  const done = progress >= 1;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="intro"
          className="ix"
          role="dialog"
          aria-modal="true"
          aria-label="Loading ATS Resume Checker"
          exit={{ pointerEvents: "none" }}
        >
          <motion.div
            className="ix-screen"
            initial={{
              clipPath: "inset(0% 0% 0% 0%)",
            }}
            animate={{
              clipPath: "inset(0% 0% 0% 0%)",
            }}
            exit={{
              clipPath: "inset(100% 0% 0% 0%)",
              transition: {
                duration: 0.65,
                ease: WIPE_EASE,
              },
            }}
            onClick={canSkip ? finish : undefined}
          >
            <div className="ix-stage">
              <div className="ix-orbit">

                {/* Radar SVG */}
                <svg
                  className="ix-ring"
                  viewBox="0 0 200 200"
                  aria-hidden="true"
                >
                  {TICKS.map((i) => {
                    const a =
                      (i / TICKS.length) * Math.PI * 2;

                    const major = i % 4 === 0;
                    const r1 = major ? 93 : 95.5;
                    const r2 = 99;

                    return (
                      <line
                        key={i}
                        x1={100 + r1 * Math.cos(a)}
                        y1={100 + r1 * Math.sin(a)}
                        x2={100 + r2 * Math.cos(a)}
                        y2={100 + r2 * Math.sin(a)}
                        className={`ix-tick ${
                          major ? "major" : ""
                        }`}
                      />
                    );
                  })}

                  <circle
                    cx="100"
                    cy="100"
                    r={ARC_R}
                    className="ix-track"
                  />

                  <circle
                    cx="100"
                    cy="100"
                    r={ARC_R}
                    className={`ix-arc ${
                      done ? "done" : ""
                    }`}
                    strokeDasharray={ARC_LEN}
                    strokeDashoffset={
                      ARC_LEN * (1 - eased)
                    }
                  />
                </svg>

                {/* Radar sweep */}
                <div
                  className="ix-sweep"
                  style={{
                    transform: `rotate(${sweep}deg)`,
                  }}
                  aria-hidden="true"
                />

                {/* Center logo */}
                <div
                  className={`ix-logo ${
                    done ? "done" : ""
                  }`}
                >
                  <img src={logo} alt="" />
                </div>

                {/* Technology chips */}
                {CHIPS.map((chip) => (
                  <span
                    key={chip.label}
                    className={`ix-chip ${
                      sweep >= chip.angle
                        ? `on ${chip.ok ? "ok" : "miss"}`
                        : ""
                    }`}
                    style={{
                      "--a": `${chip.angle}deg`,
                    }}
                    aria-hidden="true"
                  >
                    {sweep >= chip.angle &&
                      (chip.ok ? "✓ " : "✕ ")}

                    {chip.label}
                  </span>
                ))}
              </div>

              {/* Brand name */}
              <div className="ix-brand">
                <strong>
                  ATS Resume <em>Checker</em>
                </strong>

                <span>
                  Know before you apply.
                </span>
              </div>

              {/* Scan status */}
              <p
                className={`ix-status ${
                  done ? "done" : ""
                }`}
                aria-hidden="true"
              >
                {done ? "Scan complete" : "Scanning"}{" "}
                <b>{percent}%</b>
              </p>
            </div>

            {/* Skip button */}
            <button
              type="button"
              className={`ix-skip ${
                canSkip ? "show" : ""
              }`}
              onClick={finish}
              aria-label="Skip intro"
              tabIndex={canSkip ? 0 : -1}
            >
              Skip
            </button>
          </motion.div>

          {/* Bottom-to-top reveal wipe line */}
          <motion.div
            className="ix-wipe"
            aria-hidden="true"
            initial={{ top: "-6px" }}
            exit={{
              top: "100%",
              transition: {
                duration: 0.65,
                ease: WIPE_EASE,
              },
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default IntroSplash;
