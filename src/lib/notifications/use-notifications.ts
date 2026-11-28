"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

/**
 * Private per-user notification topic (see the Agent 1 handoff §7):
 *   channel `user:<id>:notifications`  · event `new_notification`
 *   payload { id, message, link, is_read, created_at }
 *
 * The bell keeps a locally tracked unread count for instant feedback and
 * always reloads from the `notifications` table after a reconnect — the
 * database row is the source of truth (realtime delivery is best-effort:
 * if no WebSocket client has connected that day, the broadcast is skipped
 * and the count refreshes on the next navigation).
 */
export type LiveNotificationPayload = {
  id: number;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

export function useRealtimeNotifications(options: {
  userId: string;
  /** Called with the new unread count after any change. */
  onUnreadChange?: (count: number) => void;
  /** Called for each incoming notification (for a toast, etc.). */
  onIncoming?: (payload: LiveNotificationPayload) => void;
}) {
  const { userId, onUnreadChange, onIncoming } = options;
  const [connected, setConnected] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    const topic = `user:${userId}:notifications`;

    async function refreshUnread() {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_read", false);
      if (!cancelled && onUnreadChange) {
        onUnreadChange(count ?? 0);
      }
    }

    const channel = supabase
      .channel(topic, { config: { private: true } })
      .on("broadcast", { event: "new_notification" }, (payload) => {
        const incoming = payload.payload as LiveNotificationPayload | undefined;
        if (!cancelled && incoming) {
          onIncoming?.(incoming);
          refreshUnread();
        }
      })
      .subscribe((status) => {
        if (cancelled) return;
        // SUBSCRIBED only after a successful join; on failure the count is
        // reloaded from the database so the UI stays correct.
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          refreshUnread();
        }
      });

    channelRef.current = channel;
    refreshUnread();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
    // onUnreadChange/onIncoming are expected to be stable callbacks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return { connected };
}
