"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useRealtimeNotifications } from "@/lib/notifications/use-notifications";
import { toast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { BellIcon } from "lucide-react";

function notificationsPath(role: string): string {
  return `/${role}/notifications`;
}

/**
 * The notification bell with a live unread count. Subscribes only to the
 * signed-in user's private topic; a live arrival raises a toast and the
 * count, while reconnects reload from the database.
 */
export function NotificationBell({ role, userId }: { role: string; userId: string }) {
  const [unread, setUnread] = useState<number | null>(null);
  const pathname = usePathname();
  const target = notificationsPath(role);
  const active = pathname.startsWith(target);

  useRealtimeNotifications({
    userId,
    onUnreadChange: setUnread,
    onIncoming: (payload) => {
      toast({ title: "New notification", description: payload.message });
    },
  });

  return (
    <Button
      variant={active ? "secondary" : "ghost"}
      size="icon"
      asChild
      aria-label={
        unread === null ? "Notifications" : `Notifications, ${unread} unread`
      }
    >
      <Link href={target} className="relative">
        <BellIcon className="size-5" aria-hidden />
        {unread !== null && unread > 0 ? (
          <span
            className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-black"
            aria-hidden
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </Link>
    </Button>
  );
}
