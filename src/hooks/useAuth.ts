import { useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  clearSessionScopedStorage,
  migrateLegacyUnscopedStorage,
  setActiveUserId,
} from "@/lib/builder/userScopedStorage";
import { adoptGuestWork } from "@/lib/builder/guestWork";

function syncAuthStorageState(userId: string | null, isSignedOut = false) {
  if (userId) {
    adoptGuestWork(userId);
    setActiveUserId(userId);
    migrateLegacyUnscopedStorage(userId);
  } else if (isSignedOut) {
    clearSessionScopedStorage();
  } else {
    setActiveUserId(null);
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, sess) => {
      syncAuthStorageState(sess?.user?.id ?? null, event === "SIGNED_OUT");
      setSession(sess);
      setUser(sess?.user ?? null);
    });

    supabase.auth.getSession().then(({ data: { session: sess } }) => {
      syncAuthStorageState(sess?.user?.id ?? null, false);
      setSession(sess);
      setUser(sess?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  return { user, session, loading };
}
