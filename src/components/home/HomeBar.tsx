import { useEffect, useRef } from "react";
import type { User } from "@supabase/supabase-js";
import { AccountMenu, useAccountActions } from "@/components/AccountMenu";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/NotificationBell";
import { useTheme } from "@/components/ThemeProvider";

const GUEST = [
  ["/tools/resume-builder", "Builder"],
  ["#templates", "Templates"],
  ["#tools", "Tools"],
  ["#price", "Pricing"],
  ["/auth", "Sign in"],
];
const MEMBER = [
  ["/dashboard", "Home"],
  ["/history", "Resumes"],
  ["/tools/resume-builder", "Builder"],
  ["/applications", "Applications"],
];
const MEMBER_MENU = [...MEMBER, ["/pricing", "Plan and pricing"], ["/notifications", "Notifications"]];

const links = (list: string[][]) => list.map(([to, label]) => <a key={to} href={to}>{label}</a>);

/** The floating bar on the home page. */
export function HomeBar({ user }: { user: User | null }) {
  const { resolvedTheme, setTheme } = useTheme();
  const { startTour, signOut } = useAccountActions();
  const menu = useRef<HTMLDetailsElement>(null);
  const dark = resolvedTheme === "dark";
  const flip = () => setTheme(dark ? "light" : "dark");
  const close = () => { if (menu.current) menu.current.open = false; };

  useEffect(() => {
    const outside = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) close(); };
    window.addEventListener("pointerdown", outside);
    return () => window.removeEventListener("pointerdown", outside);
  }, []);

  return (
    <header className={user ? "top member" : "top"}>
      <div>
        <a className="lg" href="#a" aria-label="ResumeShot, back to the top"><Logo className="logo" /></a>
        {links(user ? MEMBER : GUEST)}
        <NotificationBell />
        <button className="mode" type="button" onClick={flip} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
          {dark ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M5 19l1.7-1.7M17.3 6.7 19 5" /></svg>
          ) : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" /></svg>
          )}
        </button>
        {user && <AccountMenu className="hidden min-[820px]:flex" />}
        <a className="btn" href="/auth" data-check="" aria-label="Check my resume"><b>Check <span>my </span>resume</b></a>
        <details className="menu" ref={menu}>
          <summary aria-label="Menu"><svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16" /></svg></summary>
          <nav aria-label="Menu" onClick={close}>
            {links(user ? MEMBER_MENU : GUEST)}
            <button className="sw2" type="button" onClick={flip}>{dark ? "Light mode" : "Dark mode"}</button>
            <button type="button" onClick={startTour}>Take the tour</button>
            {user && <button type="button" onClick={signOut} aria-label="Sign out of your account">Sign out</button>}
          </nav>
        </details>
      </div>
    </header>
  );
}
