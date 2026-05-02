import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  hideNotification,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToUserNotifications,
} from "../lib/db";
import { useAuth } from "../state/AuthContext";

function formatNotificationDate(value) {
  try {
    if (!value) return "";
    const date = typeof value === "number" ? new Date(value) : new Date(value);
    return date.toLocaleString();
  } catch {
    return "";
  }
}

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const [notifications, setNotifications] = useState([]);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return undefined;
    }

    const unsub = subscribeToUserNotifications(user, (rows) => {
      setNotifications(Array.isArray(rows) ? rows : []);
    });

    return () => unsub?.();
  }, [user]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  if (!user) return null;

  const markVisibleAsRead = () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;

    // Immediate UI update, so the badge disappears without refresh.
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));

    // Save it in Firestore in the background.
    markAllNotificationsRead(user.uid, unread).catch(() => {});
  };

  const handleBellClick = () => {
    markVisibleAsRead();
  };

  const handleOpen = async (item) => {
    if (!item?.id) return;

    // Immediate UI update before navigation.
    setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));

    setBusyId(item.id);
    try {
      await markNotificationRead(user.uid, item.id);
      if (item?.actionPath) navigate(item.actionPath);
    } finally {
      setBusyId("");
    }
  };

  const handleDismiss = async (event, item) => {
    event.preventDefault();
    event.stopPropagation();
    if (!item?.id) return;

    // Immediate remove from the list, no refresh needed.
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));

    setBusyId(item.id);
    try {
      await hideNotification(user.uid, item.id);
    } finally {
      setBusyId("");
    }
  };

  const handleMarkAll = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    markVisibleAsRead();
  };

  return (
    <div className="dropdown notification-bell-wrap" ref={wrapperRef}>
      <button
        className="btn notification-bell-btn position-relative"
        type="button"
        data-bs-toggle="dropdown"
        data-bs-auto-close="outside"
        aria-expanded="false"
        title="Notifications"
        onClick={handleBellClick}
      >
        <i className="bi bi-bell-fill" />
        {unreadCount > 0 ? <span className="notification-badge">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
      </button>

      <div className="dropdown-menu dropdown-menu-end notification-panel shadow-lg">
        <div className="notification-panel-head">
          <div>
            <h6>Notifications</h6>
            <p>{notifications.length > 0 ? `${notifications.length} saved update(s)` : "You're all caught up"}</p>
          </div>
          {notifications.length > 0 ? (
            <button className="btn btn-sm btn-link fw-bold" onClick={handleMarkAll}>
              Mark all read
            </button>
          ) : null}
        </div>

        <div className="notification-list">
          {notifications.length === 0 ? (
            <div className="notification-empty">
              <i className="bi bi-bell-slash" />
              <span>No notifications yet.</span>
            </div>
          ) : (
            notifications.map((item) => (
              <button
                type="button"
                className={`notification-item ${item.read ? "is-read" : ""}`}
                key={item.id}
                onClick={() => handleOpen(item)}
                disabled={busyId === item.id}
              >
                <span className="notification-dot" />
                <span className="notification-content">
                  <span className="notification-title-row">
                    <span className="notification-title">{item.title || "Notification"}</span>
                    <span
                      role="button"
                      tabIndex={0}
                      className="notification-close"
                      onClick={(event) => handleDismiss(event, item)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") handleDismiss(event, item);
                      }}
                      title="Remove notification"
                    >
                      ×
                    </span>
                  </span>
                  <span className="notification-message">{item.message || ""}</span>
                  <span className="notification-time">{formatNotificationDate(item.createdAt || item.createdAtMs)}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
