import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { resetTour } from "@/components/OnboardingTour";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NotificationBell } from "@/components/NotificationBell";
import { Logo } from "@/components/Logo";
import { clearSessionScopedStorage } from "@/lib/builder/userScopedStorage";

const TOOLS = [
  { to: "/tools/cover-letter", label: "Cover letter" },
  { to: "/tools/skill-gap", label: "Skill gaps" },
  { to: "/tools/company-brief", label: "Company brief" },
  { to: "/tools/keyword-density", label: "Keyword check" },
  { to: "/tools/ats-compare", label: "Compare resumes" },
  { to: "/tools/diff", label: "Before and after" },
  { to: "/tools/recruiter-view", label: "Recruiter view" },
];

type Item = { to: string; label: string };
const GUEST: Item[] = [
  { to: "/tools/resume-builder", label: "Resume builder" },
  { to: "/pricing", label: "Pricing" },
];
const MEMBER: Item[] = [
  { to: "/dashboard", label: "Home" },
  { to: "/history", label: "Resumes" },
  { to: "/tools/resume-builder", label: "Builder" },
  { to: "/applications", label: "Applications" },
];

interface NavbarProps {
  /** Sits on the green home page header instead of a white bar. */
  onForest?: boolean;
  /** Short text beside the bell, such as "3 of 50 scans used". */
  note?: string;
}

export function Navbar({ onForest = false, note }: NavbarProps) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const items = user ? MEMBER : GUEST;
  const email = user?.email ?? "";
  const initials = (email.replace(/[^a-z]/gi, "").slice(0, 2) || "me").toUpperCase();

  const startTour = () => {
    setOpen(false);
    resetTour();
    window.dispatchEvent(new CustomEvent("tour:start"));
    if (window.location.pathname !== "/") window.location.href = "/";
  };
  const signOut = () => {
    setOpen(false);
    clearSessionScopedStorage(user?.id);
    supabase.auth.signOut({ scope: "local" });
  };
  const warmBuilder = (to: string) => { if (to === "/tools/resume-builder") import("../pages/tools/ResumeBuilder"); };

  const quiet = onForest ? "text-white/85 hover:text-white" : "text-muted-foreground hover:text-foreground";
  const linkClass = (to: string) => {
    const active = pathname === to;
    return `relative flex h-16 items-center whitespace-nowrap text-[15px] font-medium transition-colors ${
      active ? (onForest ? "text-white" : "text-foreground") : quiet
    } ${active ? `after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] ${onForest ? "after:bg-mark" : "after:bg-primary"}` : ""}`;
  };

  return (
    <header className={`sticky top-0 z-50 ${onForest ? "bg-forest text-white" : "border-b border-border bg-card text-foreground"}`}>
      <div className="container flex h-16 items-center gap-4 lg:gap-10">
        <Link to="/" aria-label="ResumeShot home" className="shrink-0">
          <Logo onForest={onForest} />
        </Link>

        <nav aria-label="Main navigation" className={`hidden md:flex items-center gap-5 lg:gap-7 ${user ? "" : "ml-auto"}`}>
          {items.map((i) => (
            <Link key={i.to} to={i.to} className={linkClass(i.to)} aria-current={pathname === i.to ? "page" : undefined} onPointerEnter={() => warmBuilder(i.to)}>
              {i.label}
            </Link>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger className={`flex h-16 items-center gap-1 text-[15px] font-medium transition-colors ${quiet}`}>
              Tools <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              {TOOLS.map((t) => (
                <DropdownMenuItem key={t.to} asChild className="cursor-pointer py-2 text-sm"><Link to={t.to}>{t.label}</Link></DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {!user && <Link to="/auth" className={linkClass("/auth")}>Sign in</Link>}
        </nav>

        <div className={`flex items-center gap-1.5 ${user ? "ml-auto" : "ml-auto md:ml-0"} ${onForest ? "[&_[data-notification-bell]:hover]:bg-white/10 [&_[data-notification-bell]:hover]:text-white" : ""}`}>
          {note && <span className={`mr-2 hidden whitespace-nowrap text-[15px] lg:inline ${onForest ? "text-white/85" : "text-muted-foreground"}`}>{note}</span>}
          <NotificationBell />
          {!onForest && <ThemeToggle className="hidden border-0 bg-transparent md:inline-flex" />}
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Your account"
                className={`ml-1 hidden h-9 w-9 items-center justify-center rounded-full text-sm font-semibold md:flex ${onForest ? "bg-mark text-mark-foreground" : "bg-primary text-primary-foreground"}`}
              >
                {initials}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="truncate font-medium text-muted-foreground">{email || "Your account"}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer py-2"><Link to="/pricing">Plan and pricing</Link></DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer py-2"><Link to="/notifications">Notifications</Link></DropdownMenuItem>
                <DropdownMenuItem onClick={startTour} className="cursor-pointer py-2">Take the tour</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} aria-label="Sign out of your account" className="cursor-pointer py-2">Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild variant={onForest ? "mark" : "default"} className="ml-2 hidden md:inline-flex"><Link to="/auth">Get started</Link></Button>
          )}
          <button
            type="button"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            aria-controls="mobile-nav-panel"
            onClick={() => setOpen((v) => !v)}
            className="flex h-11 w-11 items-center justify-center md:hidden"
          >
            {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav-panel" aria-label="Mobile navigation" className="absolute inset-x-0 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-card text-foreground shadow-elegant md:hidden">
          <div className="container py-2">
            {[...items, ...TOOLS].map((i) => (
              <Link key={i.to} to={i.to} onClick={() => setOpen(false)} className={`flex min-h-12 items-center border-b border-border text-[17px] font-medium ${pathname === i.to ? "text-leaf" : ""}`}>
                {i.label}
              </Link>
            ))}
            {user && <Link to="/pricing" onClick={() => setOpen(false)} className="flex min-h-12 items-center border-b border-border text-[17px] font-medium">Plan and pricing</Link>}
            <button type="button" onClick={startTour} className="flex min-h-12 w-full items-center border-b border-border text-[17px] font-medium">Take the tour</button>
            <div className="flex min-h-14 items-center justify-between text-[17px] font-medium">Light or dark <ThemeToggle /></div>
            <div className="grid grid-cols-2 gap-2 py-3">
              {user ? (
                <Button variant="outline" size="lg" className="col-span-2" aria-label="Sign out of your account" onClick={signOut}>Sign out</Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="lg"><Link to="/auth" onClick={() => setOpen(false)}>Sign in</Link></Button>
                  <Button asChild variant="mark" size="lg"><Link to="/auth" onClick={() => setOpen(false)}>Get started</Link></Button>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
