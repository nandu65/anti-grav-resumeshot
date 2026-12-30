import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { resetSentMessage, sendPasswordReset } from "@/lib/passwordReset";
import { toast } from "sonner";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  // Supabase sends people here with an error in the address when a link is used or too old.
  const [linkFailed, setLinkFailed] = useState(() => new URLSearchParams(window.location.hash.slice(1)).has("error"));
  const [resendEmail, setResendEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setAccountEmail(session?.user.email ?? "");
        setReady(true);
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setAccountEmail(session.user.email ?? "");
        setReady(true);
      } else {
        setLinkFailed(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("Password must be at least 6 characters");
    if (password !== confirm) return toast.error("Passwords do not match");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      return toast.error(error.message);
    }
    // Whoever knew the old password shouldn't stay signed in elsewhere.
    await supabase.auth.signOut({ scope: "others" });
    const { data: { user } } = await supabase.auth.getUser();
    const { data: adminRole } = user
      ? await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle()
      : { data: null };
    setLoading(false);
    toast.success("Password updated! Redirecting...");
    setTimeout(() => navigate(adminRole ? "/admin" : "/dashboard", { replace: true }), 1000);
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const problem = await sendPasswordReset(resendEmail);
    setLoading(false);
    if (problem) toast.error(problem);
    else toast.success(resetSentMessage(resendEmail), { duration: 10000 });
  };

  const needsNewLink = linkFailed && !ready;

  return (
    <div className="min-h-screen bg-hero flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2 font-display font-bold text-xl mb-8">
          <div className="h-9 w-9 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          ResumeShot <span className="text-primary">AI</span>
        </Link>
        <div className="rounded-2xl border border-border bg-card p-8 shadow-elegant">
          <h1 className="text-2xl font-display font-bold mb-2">Reset your password</h1>
          <p className="text-sm text-muted-foreground mb-6">
            {ready
              ? <>Enter a new password{accountEmail && <> for <span className="font-medium text-foreground break-all">{accountEmail}</span></>}.</>
              : needsNewLink
                ? "This reset link has expired or was already used. Enter your email and we'll send you a new one."
                : "Validating your reset link..."}
          </p>
          {needsNewLink ? (
          <form onSubmit={handleResend} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="resend-email">Email</Label>
              <Input id="resend-email" type="email" required autoComplete="email" value={resendEmail} onChange={(e) => setResendEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-md">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send a new link"}
            </Button>
            <p className="text-xs text-center text-muted-foreground">
              <Link to="/auth" className="hover:text-primary">Back to sign in</Link>
            </p>
          </form>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="np">New password</Label>
              <PasswordInput id="np" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} disabled={!ready} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cp">Confirm password</Label>
              <PasswordInput id="cp" required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} disabled={!ready} />
            </div>
            <Button type="submit" disabled={loading || !ready} className="w-full bg-gradient-primary text-primary-foreground hover:opacity-90 shadow-md">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update password"}
            </Button>
            <p className="text-xs text-center text-muted-foreground">
              <Link to="/auth" className="hover:text-primary">Back to sign in</Link>
            </p>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
