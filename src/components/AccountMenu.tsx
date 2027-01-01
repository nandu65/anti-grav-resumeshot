import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { supportLink } from "@/components/Support";
import { supabase } from "@/integrations/supabase/client";
import { resetTour } from "@/components/OnboardingTour";
import { clearSessionScopedStorage } from "@/lib/builder/userScopedStorage";

export function useAccountActions() {
  const { user } = useAuth();
  const startTour = () => {
    resetTour();
    window.dispatchEvent(new CustomEvent("tour:start"));
    if (window.location.pathname !== "/") window.location.href = "/";
  };
  const signOut = () => {
    clearSessionScopedStorage(user?.id);
    supabase.auth.signOut({ scope: "local" });
  };
  return { startTour, signOut };
}

/** The round button with the person's initials, and what opens from it. */
export function AccountMenu({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const { startTour, signOut } = useAccountActions();
  const email = user?.email ?? "";
  const initials = (email.replace(/[^a-z]/gi, "").slice(0, 2) || "me").toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Your account"
        className={`h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground ${className}`}
      >
        {initials}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="truncate font-medium text-muted-foreground">{email || "Your account"}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer py-2"><Link to="/pricing">Plan and pricing</Link></DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer py-2"><Link to="/notifications">Notifications</Link></DropdownMenuItem>
        <DropdownMenuItem onClick={startTour} className="cursor-pointer py-2">Take the tour</DropdownMenuItem>
        <DropdownMenuItem asChild className="cursor-pointer py-2"><a {...supportLink()}>Ask a query</a></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} aria-label="Sign out of your account" className="cursor-pointer py-2">Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
