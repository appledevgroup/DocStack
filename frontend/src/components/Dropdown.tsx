import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";

type Option = { value: string; label: string; hint?: string };

type Props = { label: string; value: string; options: Option[]; onChange: (value: string) => void; className?: string };

export default function Dropdown({ label, value, options, onChange, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") setOpen(false);
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const items = Array.from(ref.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]'));
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length]?.focus();
    }
  }

  return (
    <div ref={ref} onKeyDown={onKeyDown} className={`relative ${className}`}>
      <button ref={trigger} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`${label}: ${selected.label}`}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 rounded-2xl border border-outline bg-surface px-3.5 py-2.5 text-left hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-secondary">
        <span className="min-w-0">
          <span className="block truncate text-label text-on-surface">{selected.label}</span>
          {selected.hint && <span className="block text-label-sm text-on-surface-muted">{selected.hint}</span>}
        </span>
        {open ? <ChevronUpIcon className="size-[18px] text-on-surface-muted" /> : <ChevronDownIcon className="size-[18px] text-on-surface-muted" />}
      </button>
      {open && (
        <div role="menu" aria-label={label} className="absolute left-0 z-50 mt-1.5 w-max min-w-full rounded-2xl border border-outline bg-surface-elevated p-1.5 shadow-lg">
          {options.map((option) => (
            <button key={option.value} type="button" role="menuitemradio" aria-checked={option.value === value}
              onClick={() => { onChange(option.value); close(); }}
              className="flex w-full items-center justify-between gap-4 rounded-xl px-3 py-2 text-left hover:bg-surface focus-visible:bg-surface focus-visible:outline-none aria-checked:bg-secondary-container aria-checked:text-on-secondary-container">
              <span>
                <span className="block text-label">{option.label}</span>
                {option.hint && <span className="block text-label-sm opacity-70">{option.hint}</span>}
              </span>
              <CheckIcon className={`size-[18px] ${option.value === value ? "" : "invisible"}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}