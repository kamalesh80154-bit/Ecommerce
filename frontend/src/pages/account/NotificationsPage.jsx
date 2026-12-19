import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState, PageLoader } from "../../components/common/UI";
import { useToast } from "../../context/ToastContext";
import { customerApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";
import { formatDateTime } from "../../utils/format";

export function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await customerApi.listNotifications({ limit: 50 });
      setItems(res.data.items);
      setUnread(res.data.unreadCount);
    } catch (err) {
      toast.error("Failed to load notifications", getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <PageLoader />;

  return (
    <div className="d-flex flex-column gap-3 ss-fade-in">
      <div className="d-flex justify-content-between align-items-center">
        <div>
          <h1 className="h4 fw-extrabold font-display mb-0">Notifications</h1>
          <div className="small text-secondary tabular-nums">{unread} unread</div>
        </div>
        {unread > 0 && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
            onClick={async () => {
              await customerApi.markAllNotificationsRead();
              setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
              setUnread(0);
              toast.success("All marked read");
            }}
          >
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState icon={<Bell size={30} />} title="You're all caught up" description="Order updates and alerts will appear here." />
      ) : (
        <div className="ss-card overflow-hidden">
          {items.map((n, idx) => (
            <div
              key={n.id}
              className={`p-3 d-flex justify-content-between align-items-start gap-3 ${idx > 0 ? "border-top" : ""}`}
              style={{ backgroundColor: n.is_read ? "#fff" : "#eff6ff" }}
            >
              <div>
                <div className="small fw-bold">{n.title}</div>
                <div className="small text-secondary">{n.message}</div>
                <div className="text-secondary mt-1" style={{ fontSize: "0.7rem" }}>{formatDateTime(n.created_at)}</div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={async () => {
                    await customerApi.markNotificationRead(n.id);
                    setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, is_read: true } : it)));
                    setUnread((c) => Math.max(0, c - 1));
                  }}
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
