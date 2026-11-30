export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dim = size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-xl";
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`${dim} rounded-xl bg-gradient-to-br from-primary to-info flex items-center justify-center shadow-sm shadow-primary/20`}
      >
        <span
          className="material-symbols-outlined icon-fill text-primary-foreground"
          style={{ fontSize: 22 }}
        >
          pill
        </span>
      </div>
      <span className={`${text} font-bold tracking-tight text-foreground`}>MediTrack</span>
    </div>
  );
}
