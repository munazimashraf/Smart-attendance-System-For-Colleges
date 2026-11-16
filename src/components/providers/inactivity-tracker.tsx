"use client";

import { useEffect, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import toast from "react-hot-toast";

const INACTIVITY_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes

export function InactivityTracker() {
  const { data: session, status } = useSession();
  const lastActivityRef = useRef<number>(Date.now());
  const hasLoggedOutRef = useRef<boolean>(false);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user) {
      return;
    }

    // If user checked "Remember Me", do not auto-logout after 3 minutes of inactivity
    const isRemembered = typeof window !== "undefined" && localStorage.getItem("remember_me") === "true";
    if (isRemembered) {
      return;
    }

    lastActivityRef.current = Date.now();
    hasLoggedOutRef.current = false;

    // Reset last activity timestamp on any user interaction
    const handleUserActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const events = ["mousedown", "mousemove", "keydown", "touchstart", "scroll", "click"];
    for (const evt of events) {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    }

    // Check every 5 seconds if 3 minutes of inactivity has elapsed
    const checkInterval = window.setInterval(async () => {
      if (hasLoggedOutRef.current) return;

      const idleDuration = Date.now() - lastActivityRef.current;
      if (idleDuration >= INACTIVITY_TIMEOUT_MS) {
        hasLoggedOutRef.current = true;
        window.clearInterval(checkInterval);
        toast.error("Logged out due to 3 minutes of inactivity.", { duration: 5000 });
        await signOut({ callbackUrl: "/login?reason=inactivity" });
      }
    }, 5000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, handleUserActivity);
      }
      window.clearInterval(checkInterval);
    };
  }, [session, status]);

  return null;
}
