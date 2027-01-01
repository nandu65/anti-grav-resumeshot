import { Logo } from "@/components/Logo";
import { SampleResume } from "@/components/SampleResume";
import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Loader2, MailCheck, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import { resetTour } from "@/components/OnboardingTour";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { resetSentMessage, sendPasswordReset } from "@/lib/passwordReset";
import { useEmailConfirmation } from "@/hooks/useEmailConfirmation";
import { toast } from "sonner";

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || "/";
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [needsConfirmOnSignIn, setNeedsConfirmOnSignIn] = useState(false);

  // Sign in / shared fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Sign up fields
  const [fullName, setFullName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Forgot password modal
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    if (user) navigate(redirectTo, { replace: true });
  }, [user, navigate, redirectTo]);

  // Once the emailed link is used on any device, this one signs in and moves on.
  const { checking, checkNow } = useEmailConfirmation(confirmationEmail, password, () => {
    resetTour();
    toast.success("Email confirmed! Welcome to ResumeShot.");
    navigate(redirectTo, { replace: true });
  });

  const handleConfirmedClick = async () => {
    const result = await checkNow();
    if (result === "waiting") {
      toast.info("Not confirmed yet. Open the link in the email we sent you.");
    } else if (result === "rejected") {
      toast.error("That didn't work. If you already have an account, go back and sign in or reset your password.");
    } else if (result === "failed") {
      toast.error("We couldn't check just now. Please try again in a moment.");
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    const problem = await sendPasswordReset(forgotEmail);
    setForgotLoading(false);
    if (problem) toast.error(problem);
    else {
      toast.success(resetSentMessage(forgotEmail), { duration: 10000 });
      setForgotOpen(false);
      setForgotEmail("");
    }
  };

  const handleResendConfirmation = async (targetEmail: string) => {
    if (!targetEmail.trim()) return;
    setResendLoading(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: targetEmail.trim(),
      options: { emailRedirectTo: `${window.location.origin}${redirectTo}` },
    });
    setResendLoading(false);
    if (error) toast.error(error.message);
    else toast.success("Confirmation email sent! Check your inbox and spam folder.");
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${redirectTo}`,
        data: {
          full_name: trimmedName,
          name: trimmedName,
        },
      },
    });
    setLoading(false);

    if (error) {
      setFormError(error.message);
      toast.error(error.message);
      return;
    }

    // If email confirmation is disabled, Supabase returns a session immediately.
    if (data.session) {
      resetTour();
      toast.success(`Welcome, ${trimmedName}! Starting your tour...`);
      navigate("/", { replace: true });
      return;
    }

    // Otherwise, email confirmation is required before signing in.
    setConfirmationEmail(trimmedEmail);
    toast.info("Please confirm your email address to activate your account.");
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNeedsConfirmOnSignIn(false);

    const trimmedEmail = email.trim();
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });
    setLoading(false);

    // Log attempt via server-side rate-limited RPC
    supabase
      .rpc("record_login_attempt" as any, {
        p_email: trimmedEmail,
        p_success: !error,
        p_user_agent: navigator.userAgent,
        p_error: error?.message ?? null,
      })
      .then(() => {});

    if (error) {
      const msg = error.message || "Unable to sign in.";
      if (/email not confirmed/i.test(msg)) {
        setNeedsConfirmOnSignIn(true);
        setFormError(
          "Your email is not confirmed yet. Open the confirmation link sent to your inbox, or resend it below."
        );
      } else {
        setFormError(msg);
      }
      toast.error(msg);
      return;
    }

    if (data.session) {
      toast.success("Signed in! Redirecting...");
      navigate(redirectTo, { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground relative flex flex-col lg:flex-row">
      {/* Subtle top-right theme switcher */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <ThemeToggle />
      </div>

      {/* Left Brand Panel (Desktop) */}
      <div className="sticky top-0 hidden h-screen overflow-hidden bg-forest px-12 pt-12 text-white lg:block lg:w-[46%] xl:w-[44%]">
        <Link to="/" aria-label="ResumeShot home" className="inline-block"><Logo onForest /></Link>
        <div className="mt-12">
          <p className="max-w-[11em] font-display text-[clamp(2.2rem,3.6vw,3.4rem)] font-bold leading-[1.06]">Be the one they pull from the pile.</p>
          <div className="mt-10 max-w-[420px]"><SampleResume /></div>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[440px]">
          {/* Mobile logo */}
          <Link
            to="/"
            aria-label="ResumeShot home"
            className="mb-8 flex justify-center lg:hidden"
          >
            <Logo />
          </Link>

          <div className="rounded-lg border border-border bg-card p-6 sm:p-8">
            {confirmationEmail ? (
              <div className="space-y-5 text-center py-2">
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <MailCheck className="h-6 w-6" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight">
                    Confirm your email
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    We sent a verification link to{" "}
                    <span className="font-semibold text-foreground">{confirmationEmail}</span>.
                    Open the link on any device. This page will continue by itself.
                  </p>
                </div>
                <div className="space-y-2.5 pt-2">
                  <Button
                    type="button"
                    disabled={checking}
                    onClick={handleConfirmedClick}
                    className="h-11 w-full"
                  >
                    {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "I've confirmed my email"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={resendLoading}
                    onClick={() => handleResendConfirmation(confirmationEmail)}
                    className="h-11 w-full"
                  >
                    {resendLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Resend confirmation email"
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setConfirmationEmail(null);
                      setActiveTab("signin");
                      setFormError(null);
                    }}
                    className="w-full h-10 gap-2"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Sign in
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <h1 className="font-display text-3xl font-bold">
                    {activeTab === "signin" ? "Welcome back" : "Create your account"}
                  </h1>
                  <p className="text-sm text-muted-foreground mt-1">
                    {activeTab === "signin"
                      ? "Sign in to your resumes and reports."
                      : "Free to start. No card needed."}
                  </p>
                </div>

                <Tabs
                  value={activeTab}
                  onValueChange={(v) => {
                    setActiveTab(v as "signin" | "signup");
                    setFormError(null);
                    setNeedsConfirmOnSignIn(false);
                  }}
                >
                  <TabsList className="mb-6 grid h-auto w-full grid-cols-2 rounded-none border-b border-border bg-transparent p-0">
                    <TabsTrigger
                      value="signin"
                      className="-mb-px h-11 rounded-none border-b-[3px] border-transparent text-base font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                    >
                      Sign in
                    </TabsTrigger>
                    <TabsTrigger
                      value="signup"
                      className="-mb-px h-11 rounded-none border-b-[3px] border-transparent text-base font-semibold data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                    >
                      Sign up
                    </TabsTrigger>
                  </TabsList>

                  {formError && (
                    <div
                      role="alert"
                      className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive space-y-2"
                    >
                      <p>{formError}</p>
                      {needsConfirmOnSignIn && email.trim() && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={resendLoading}
                          onClick={() => handleResendConfirmation(email)}
                          className="h-7 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
                        >
                          {resendLoading ? "Sending..." : "Resend confirmation email"}
                        </Button>
                      )}
                    </div>
                  )}

                  <TabsContent value="signin">
                    <form onSubmit={handleSignIn} className="space-y-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="si-email" className="text-sm font-medium">
                          Email
                        </Label>
                        <Input
                          id="si-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="h-12 rounded-[8px] text-base"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="si-pw" className="text-sm font-medium">
                            Password
                          </Label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotEmail(email);
                              setForgotOpen(true);
                            }}
                            className="text-sm font-medium text-leaf hover:underline"
                          >
                            Forgot password?
                          </button>
                        </div>
                        <PasswordInput
                          id="si-pw"
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="h-12 rounded-[8px] text-base"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 rounded-[8px] text-base font-semibold mt-1"
                      >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="signup">
                    <form onSubmit={handleSignUp} className="space-y-3.5">
                      <div className="space-y-1.5">
                        <Label htmlFor="su-name" className="text-sm font-medium">
                          Full Name
                        </Label>
                        <Input
                          id="su-name"
                          type="text"
                          autoComplete="name"
                          required
                          minLength={2}
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Ananya Varma"
                          className="h-12 rounded-[8px] text-base"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-email" className="text-sm font-medium">
                          Email
                        </Label>
                        <Input
                          id="su-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="h-12 rounded-[8px] text-base"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-pw" className="text-sm font-medium">
                          Password
                        </Label>
                        <PasswordInput
                          id="su-pw"
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          className="h-12 rounded-[8px] text-base"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-confirm-pw" className="text-sm font-medium">
                          Confirm Password
                        </Label>
                        <PasswordInput
                          id="su-confirm-pw"
                          autoComplete="new-password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your password"
                          className="h-12 rounded-[8px] text-base"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 rounded-[8px] text-base font-semibold mt-1"
                      >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign up"}
                      </Button>
                      <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1.5 pt-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                        Free includes PDF downloads and 1 resume check a month.
                      </p>
                    </form>
                  </TabsContent>
                </Tabs>
              </>
            )}
          </div>

          <p className="text-center text-xs text-muted-foreground mt-6">
            By continuing, you agree to our{" "}
            <Link to="/terms" className="underline hover:text-foreground">
              Terms
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="underline hover:text-foreground">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset your password</DialogTitle>
            <DialogDescription>
              Enter your account email and we'll send you a link to reset your password.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleForgot} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fp-email">Email</Label>
              <Input
                id="fp-email"
                type="email"
                required
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <Button type="submit" disabled={forgotLoading} className="w-full">
              {forgotLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send reset link"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
