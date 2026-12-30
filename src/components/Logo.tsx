/** ResumeShot mark: a page with one highlighted line. */
export function Logo({ onForest = false }: { onForest?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`flex h-[26px] w-[21px] shrink-0 items-center justify-center rounded-[3px] bg-white ${onForest ? "" : "border-[1.5px] border-[#13211c]"}`}
      >
        <span className="h-[7px] w-[14px] bg-mark" />
      </span>
      <span className="font-display text-xl font-bold leading-none tracking-tight">ResumeShot</span>
    </span>
  );
}
