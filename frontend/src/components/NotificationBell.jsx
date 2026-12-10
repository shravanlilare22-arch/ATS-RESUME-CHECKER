import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { UPDATES } from "../data/updates";

const SEEN_KEY = "seenUpdateIds";

const loadSeen = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const saveSeen = (ids) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids));
  } catch (error) {
    console.error("Failed to save seen updates:", error);
  }
};

function NotificationBell() {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(loadSeen);

  // Panel kholte waqt jo items unread the, unpar chhota dot dikhane ke liye
  const [freshIds, setFreshIds] = useState([]);

  const unreadCount = UPDATES.filter(
    (item) => item.type === "new" && !seen.includes(item.id)
  ).length;

  // Bahar click karne ya Escape dabane par band ho jaye
  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open) {
      setFreshIds(
        UPDATES.filter((item) => !seen.includes(item.id)).map((item) => item.id)
      );

      const allIds = UPDATES.map((item) => item.id);
      setSeen(allIds);
      saveSeen(allIds);
    }

    setOpen((prev) => !prev);
  };

  const renderItem = (item) => {
    const isFresh = freshIds.includes(item.id);

    return (
      <div
        key={item.id}
        className={`nb-item ${isFresh ? "nb-item-fresh" : ""}`}
      >
        <span
          className={`nb-icon ${
            item.type === "new" ? "nb-icon-new" : "nb-icon-soon"
          }`}
          aria-hidden="true"
        >
          {item.icon}
        </span>

        <div className="nb-item-body">
          <div className="nb-item-title">
            {item.title}
            {isFresh && <span className="nb-dot" aria-label="New" />}
          </div>

          <p>{item.text}</p>

          {item.path && (
            <button
              type="button"
              className="nb-try"
              onClick={() => {
                setOpen(false);
                navigate(item.path);
              }}
            >
              {item.cta || "Open"} →
            </button>
          )}
        </div>
      </div>
    );
  };

  const newItems = UPDATES.filter((item) => item.type === "new");
  const soonItems = UPDATES.filter((item) => item.type === "soon");

  return (
    <div className="nb-wrapper" ref={wrapperRef}>
      <button
        type="button"
        className="nb-bell"
        onClick={handleToggle}
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} new`
            : "Notifications"
        }
        aria-expanded={open}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {unreadCount > 0 && (
          <span className="nb-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="nb-panel"
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.18 }}
          >
            <div className="nb-panel-header">
              <strong>Updates</strong>
              <span>What's new and what's coming</span>
            </div>

            <div className="nb-scroll">
              {newItems.length > 0 && (
                <>
                  <div className="nb-section-title">New</div>
                  {newItems.map(renderItem)}
                </>
              )}

              {soonItems.length > 0 && (
                <>
                  <div className="nb-section-title">Coming soon</div>
                  {soonItems.map(renderItem)}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default NotificationBell;