import { AlertTriangle, Bell, Check, Info, X } from 'lucide-react';
import { AppNotification } from '../types';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export function NotificationsDrawer({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
}: NotificationsDrawerProps) {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notifications-drawer-title"
    >
      <div className="flex h-[100dvh] w-full max-w-md flex-col border-l border-slate-200 bg-white pb-safe shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <h2
              id="notifications-drawer-title"
              className="truncate text-sm font-semibold text-slate-900"
            >
              Notifications & Alerts
            </h2>
            {unreadCount > 0 && (
              <span className="rounded bg-red-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-red-700 tabular-nums shrink-0">
                {unreadCount} new
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[40px] px-2 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
              >
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close notifications"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No notifications right now.
            </div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-4 transition-colors ${
                  notif.read ? 'bg-white' : 'bg-emerald-50/35'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {notif.severity === 'critical' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    ) : notif.severity === 'warning' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500">
                        {notif.category} ·{' '}
                        <span className="font-mono tabular-nums">{notif.timestamp}</span>
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-slate-900">
                        {notif.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {notif.message}
                      </p>
                    </div>
                  </div>
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(notif.id)}
                      className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-emerald-300 hover:text-emerald-700 shrink-0"
                      aria-label={`Mark "${notif.title}" as read`}
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
