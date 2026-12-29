
import { //imported select components
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

type Option = { value: string; label: string; hint?: string };

type Props = {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  className?: string;
};

export default function Dropdown({
  label,
  value,
  options,
  onChange,
  className = "",
}: Props) {
  const items = options.map((option) => ({
    value: option.value,
    label: (
      <span>
        <span className="block text-label">{option.label}</span>
        {option.hint && (
          <span className="block text-label-sm text-on-surface-muted">
            {option.hint}
          </span>
        )}
      </span>
    ),
  }));

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(nextValue) => {
        if (typeof nextValue === "string") onChange(nextValue);
      }}
    >
      <SelectTrigger
        aria-label={label}
        className={`h-auto min-h-12 w-full whitespace-normal rounded-2xl border-outline bg-surface px-3.5 py-2.5 text-left hover:bg-surface-elevated *:data-[slot=select-value]:line-clamp-none ${className}`}
      >
        <SelectValue />
      </SelectTrigger>

      <SelectContent align="start">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <span>
              <span className="block text-label">{option.label}</span>
              {option.hint && (
                <span className="block text-label-sm text-on-surface-muted">
                  {option.hint}
                </span>
              )}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
