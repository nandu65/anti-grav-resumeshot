import React, { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { clearSessionScopedStorage } from "@/lib/builder/userScopedStorage";
import { claimUpdateReload, isMissingPageFile } from "@/lib/updateRecovery";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  updating: boolean;
  confirmResetOpen: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    updating: false,
    confirmResetOpen: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught runtime error:", error, errorInfo);
    if (claimUpdateReload(error)) {
      this.setState({ updating: true });
      window.location.reload();
    }
  }

  private handleReset = () => {
    try {
      clearSessionScopedStorage();
    } catch {
      /* ignore storage errors */
    }
    window.location.reload();
  };

  public render() {
    if (this.state.updating) {
      return (
        <div role="status" className="min-h-screen bg-background text-muted-foreground flex items-center justify-center p-4 text-sm">
          Loading the latest version…
        </div>
      );
    }

    if (this.state.hasError) {
      const missingFile = isMissingPageFile(this.state.error);
      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
          <div className="max-w-md w-full text-center space-y-6 bg-card border border-border p-8 rounded-3xl shadow-xl">
            <div className="h-16 w-16 mx-auto rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold font-display">Something went wrong</h2>
              <p className="text-sm text-muted-foreground">
                {missingFile
                  ? "This page couldn't be loaded. Check your connection, then reload to get the latest version."
                  : "We encountered an unexpected error while loading this page. Your saved resumes are preserved on reload."}
              </p>
              {this.state.error?.message && !missingFile && (
                <div className="p-3 mt-2 rounded-xl bg-muted/60 text-xs text-muted-foreground font-mono text-left break-words max-h-32 overflow-y-auto">
                  {this.state.error.message}
                </div>
              )}
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                variant="default"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto gap-2 bg-primary text-primary-foreground font-semibold"
              >
                <RefreshCw className="h-4 w-4" /> Reload Page
              </Button>
              <Button
                variant="outline"
                onClick={() => { window.location.href = "/"; }}
                className="w-full sm:w-auto gap-2"
              >
                <Home className="h-4 w-4" /> Go Home
              </Button>
            </div>
            {!this.state.confirmResetOpen ? (
              <button
                type="button"
                onClick={() => this.setState({ confirmResetOpen: true })}
                className="text-xs text-muted-foreground hover:text-foreground underline decoration-dotted pt-2 block mx-auto"
              >
                Clear temporary guest/session draft &amp; reload
              </button>
            ) : (
              <div
                role="alertdialog"
                aria-label="Confirm temporary draft reset"
                className="rounded-xl border border-border bg-surface-inset p-3 text-left space-y-2.5"
              >
                <p className="text-xs text-foreground font-medium">
                  Clear temporary guest/session draft?
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  This only removes the active guest draft and session cache in this browser. Signed-in account resumes and other users&apos; stored versions are preserved.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => this.setState({ confirmResetOpen: false })}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={this.handleReset}
                  >
                    Confirm Clear &amp; Reload
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
