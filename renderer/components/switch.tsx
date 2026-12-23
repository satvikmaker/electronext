interface SwitchProps {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}

export function Switch({ checked, label, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="group inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-quiet/40 px-0.5 transition-colors aria-checked:bg-accent"
    >
      <span className="size-4 rounded-full bg-white shadow-sm transition-transform group-aria-checked:translate-x-4 group-aria-checked:bg-on-accent" />
    </button>
  );
}
