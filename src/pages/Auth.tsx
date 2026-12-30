import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Sparkles,
  Loader2,
  FileCheck2,
  ShieldCheck,
  FileDown,
  MailCheck,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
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
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row relative overflow-hidden">
      {/* Subtle top-right theme switcher */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <ThemeToggle />
      </div>

      {/* Left Brand Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[44%] flex-col justify-between p-12 border-r border-border bg-surface-inset relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -top-28 -left-28 w-96 h-96 rounded-full bg-primary/10 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-0 w-80 h-80 rounded-full bg-primary/5 blur-3xl pointer-events-none"
        />

        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5 font-display font-bold text-xl">
            <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <span>
              ResumeShot <span className="text-primary">AI</span>
            </span>
          </Link>
        </div>

        <div className="relative z-10 space-y-8 max-w-md">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Evidence-First Career Workspace
            </p>
            <h1 className="font-display text-3xl xl:text-4xl font-bold leading-tight tracking-tight">
              Build tailored, ATS-ready resumes without guesswork.
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Manage master and job-specific resume versions, inspect factual claim verification, and export crisp documents directly to PDF or DOCX.
            </p>
          </div>

          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 mt-0.5">
                <FileCheck2 className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">35 structured templates</p>
                <p className="text-xs text-muted-foreground">
                  Clean single- and two-column layouts that preserve reading order.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">Evidence-first factual verification</p>
                <p className="text-xs text-muted-foreground">
                  Every suggested edit stays grounded in your actual experience.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 mt-0.5">
                <FileDown className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">Searchable PDF &amp; editable DOCX</p>
                <p className="text-xs text-muted-foreground">
                  Download crisp vector PDFs and editable Word documents anytime.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-muted-foreground">
          © {new Date().getFullYear()} ResumeShot · Privacy-first resume storage
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[440px]">
          {/* Mobile logo */}
          <Link
            to="/"
            className="flex lg:hidden items-center justify-center gap-2 font-display font-bold text-xl mb-8"
          >
            <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <span>
              ResumeShot <span className="text-primary">AI</span>
            </span>
          </Link>

          <div className="rounded-2xl border border-border bg-surface p-7 sm:p-8 shadow-sm">
            {confirmationEmail ? (
              <div className="space-y-5 text-center py-2">
                <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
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
                    className="w-full h-10"
                  >
                    {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "I've confirmed my email"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={resendLoading}
                    onClick={() => handleResendConfirmation(confirmationEmail)}
                    className="w-full h-10"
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
                  <h2 className="font-display text-2xl font-bold tracking-tight">
                    {activeTab === "signin" ? "Welcome back" : "Create your account"}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {activeTab === "signin"
                      ? "Sign in to access your resumes and ATS analyses."
                      : "Start building tailored resumes in under a minute."}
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
                  <TabsList className="grid w-full grid-cols-2 mb-6 bg-surface-inset p-1 rounded-xl border border-border">
                    <TabsTrigger
                      value="signin"
                      className="data-[state=active]:bg-surface data-[state=active]:text-foreground data-[state=active]:shadow-sm font-semibold text-xs rounded-lg transition-all"
                    >
                      Sign in
                    </TabsTrigger>
                    <TabsTrigger
                      value="signup"
                      className="data-[state=active]:bg-surface data-[state=active]:text-foreground data-[state=active]:shadow-sm font-semibold text-xs rounded-lg transition-all"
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
                        <Label htmlFor="si-email" className="text-xs font-medium">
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
                          className="h-10 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="si-pw" className="text-xs font-medium">
                            Password
                          </Label>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotEmail(email);
                              setForgotOpen(true);
                            }}
                            className="text-xs text-primary hover:underline font-medium"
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
                          className="h-10 rounded-xl"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={loading}
                        className="w-full h-10 rounded-xl font-semibold mt-1"
                      >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="signup">
                    <form onSubmit={handleSignUp} className="space-y-3.5">
                      <div className="space-y-1.5">
                        <Label htmlFor="su-name" className="text-xs font-medium">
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
                          placeholder="e.g. Harsha Naidu"
                          className="h-10 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-email" className="text-xs font-medium">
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
                          className="h-10 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-pw" className="text-xs font-medium">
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
                          className="h-10 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="su-confirm-pw" className="text-xs font-medium">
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
                          className="h-10 rounded-xl"
                        />
                      </div>
                      <Button
                        type="submit"
                        disabled={loading}
                        className="w-full h-10 rounded-xl font-semibold mt-1"
                      >
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign up"}
                      </Button>
                      <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1.5 pt-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                        Free plan includes 1 resume optimization.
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
