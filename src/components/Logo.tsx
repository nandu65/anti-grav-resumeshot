import darkLogo from "@/assets/brand/logo-dark.webp";
import lightLogo from "@/assets/brand/logo-light.webp";

/** The ResumeShot logo. `onForest` is for places that are dark in light mode too. */
export function Logo({ onForest = false, className = "h-8" }: { onForest?: boolean; className?: string }) {
  const size = `w-auto max-w-none shrink-0 ${className}`;
  if (onForest) return <img src={darkLogo} alt="ResumeShot" className={`block ${size}`} />;
  return (
    <>
      <img src={lightLogo} alt="ResumeShot" className={`block dark:hidden ${size}`} />
      <img src={darkLogo} alt="ResumeShot" className={`hidden dark:block ${size}`} />
    </>
  );
}
