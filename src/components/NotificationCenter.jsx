import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { getPendingUserNotifications, markUserNotificationsSeen } from "../lib/db";

export default function NotificationCenter() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [checkedUid, setCheckedUid] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!user?.uid || checkedUid === user.uid) return;
      setCheckedUid(user.uid);
      const notifications = await getPendingUserNotifications(user.uid, user.email || "").catch((e) => {
        console.error("Notification check failed", e);
        return [];
      });
      if (!alive) return;
      if (notifications.length > 0) {
        setItems(notifications);
        setOpen(true);
      }
    })();
    return () => { alive = false; };
  }, [user?.uid, user?.email, checkedUid]);

  const closeAndMark = async () => {
    if (user?.uid) await markUserNotificationsSeen(user.uid).catch(() => {});
    setOpen(false);
    setItems([]);
  };

  const goToFirst = async () => {
    const first = items[0];
    await closeAndMark();
    if (first?.link) navigate(first.link);
  };

  if (!open || items.length === 0) return null;

  return (
    <div className="notification-backdrop" role="dialog" aria-modal="true">
      <div className="notification-modal">
        <div className="notification-modal-icon"><i className="bi bi-bell-fill" /></div>
        <h4>New updates available</h4>
        <p className="text-muted">There are updates since your last login.</p>

        <div className="notification-list">
          {items.map((item) => (
            <div className="notification-item" key={`${item.type}-${item.id}`}>
              <div className={`notification-dot ${item.type}`} />
              <div>
                <strong>{item.title}</strong>
                <p>{item.message}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="d-flex gap-2 justify-content-end flex-wrap mt-3">
          <button className="btn btn-light fw-bold" onClick={closeAndMark}>OK</button>
          <button className="btn btn-primary fw-bold" onClick={goToFirst}>Go to update</button>
        </div>
      </div>
    </div>
  );
}
