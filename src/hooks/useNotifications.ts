import { createContext, useContext } from "react";

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  severity: string;
  cta_label: string | null;
  cta_url: string | null;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsValue {
  items: AppNotification[];
  /** Unread, not counting one that is still on its way to the bell. */
  unread: number;
  /** Goes up each time a notification lands in the bell. */
  landed: number;
  /** Checks for new notifications. True when one has just arrived. */
  refresh: () => Promise<boolean>;
  /** Saves a checkout that didn't end in a payment. False when it couldn't be saved. */
  recordCheckout: (item: "resume" | "pack" | "max_pack" | "pro" | "max" | "offer", outcome: "failed" | "closed") => Promise<boolean>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export const NotificationsContext = createContext<NotificationsValue>({
  items: [],
  unread: 0,
  landed: 0,
  refresh: async () => false,
  recordCheckout: async () => false,
  markRead: async () => {},
  markAllRead: async () => {},
});

export const useNotifications = () => useContext(NotificationsContext);
