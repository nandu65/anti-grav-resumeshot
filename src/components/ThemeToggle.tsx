import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  applyThemeMode,
  getSavedThemeMode,
  showThemeMode,
  type ThemeMode,
  useTheme,
} from "@/components/ThemeProvider";

export { applyThemeMode, getSavedThemeMode, type ThemeMode };

export function applyTheme(theme: ThemeMode) {
  return applyThemeMode(theme);
}

export function initTheme() {
  if (typeof window === "undefined") return;
  showThemeMode(getSavedThemeMode());
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const Icon = theme === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;
  const label =
    theme === "system"
      ? `Theme: System (${resolvedTheme})`
      : theme === "dark"
      ? "Theme: Dark"
      : "Theme: Light";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          title={label}
          aria-label={`Select theme (${label})`}
          data-testid="theme-toggle-btn"
          className={`h-9 w-9 p-0 rounded-lg border border-border bg-surface text-foreground hover:bg-surface-hover transition-colors ${className}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36">
        <DropdownMenuItem
          onClick={() => setTheme("light")}
          className={theme === "light" ? "bg-surface-selected font-medium" : ""}
        >
          <Sun className="h-4 w-4 mr-2" />
          <span>Light</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme("dark")}
          className={theme === "dark" ? "bg-surface-selected font-medium" : ""}
        >
          <Moon className="h-4 w-4 mr-2" />
          <span>Dark</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setTheme("system")}
          className={theme === "system" ? "bg-surface-selected font-medium" : ""}
        >
          <Monitor className="h-4 w-4 mr-2" />
          <span>System</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
