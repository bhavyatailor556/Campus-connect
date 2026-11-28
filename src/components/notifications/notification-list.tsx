"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { markAllNotificationsReadAction, setNotificationReadAction } from "@/actions/notifications";
import { EmptyState } from "@/components/shared/data-state";
import { toast } from "@/components/shared/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BellIcon, CheckCheckIcon } from "lucide-react";
import type { Tables } from "@/types/database";

type Notification = Tables<"notifications">["Row"];

/**
 * Notification list with mark-as-read. The realtime push (bell + live list
 * refresh) is layered on top in the notifications hook; the database row is
 * always the source of truth after reconnect.
 */
export function NotificationList({ notifications }: { notifications: Notification[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const unread = notifications.filter((n) => !n.is_read).length;

  function run(action: () => Promise<{ ok: boolean; message?: string }>, description?: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        toast({ title: description ?? "Updated" });
        router.refresh();
      } else {
        toast({
          title: "Action failed",
          description: result.message,
          variant: "destructive",
        });
      }
    });
  }

  function setRead(notification: Notification, isRead: boolean) {
    const fd = new FormData();
    fd.set("notificationId", String(notification.id));
    fd.set("isRead", String(isRead));
    startTransition(async () => {
      const result = await setNotificationReadAction(fd);
      if (result.ok) {
        router.refresh();
      } else {
        toast({ title: "Action failed", description: result.message, variant: "destructive" });
      }
    });
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle className="text-base">
            Notifications{" "}
            {unread > 0 ? <Badge className="ml-1 bg-brand-orange text-black">{unread} new</Badge> : null}
          </CardTitle>
          <CardDescription>Newest first. Rows are the source of truth after reconnects.</CardDescription>
        </div>
        {unread > 0 ? (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => run(markAllNotificationsReadAction, "All marked as read")}
          >
            <CheckCheckIcon className="size-4" aria-hidden />
            Mark all read
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {notifications.length === 0 ? (
          <EmptyState
            icon={<BellIcon className="size-8" aria-hidden />}
            title="No notifications"
            description="Job updates, interview schedules and announcements appear here."
          />
        ) : (
          <ul className="grid gap-2">
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={`flex flex-wrap items-start justify-between gap-2 rounded-md border p-3 ${
                  notification.is_read ? "opacity-70" : "border-primary/40 bg-primary/5"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm">{notification.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(notification.created_at).toLocaleString()}
                    {notification.link ? " · " : null}
                    {notification.link ? (
                      <Link href={notification.link} className="text-primary hover:underline">
                        Open
                      </Link>
                    ) : null}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={notification.is_read ? "outline" : "secondary"}>
                    {notification.is_read ? "Read" : "Unread"}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => setRead(notification, !notification.is_read)}
                  >
                    {notification.is_read ? "Mark unread" : "Mark read"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
