import {
  Select,
  SelectContent,
  SelectGroup,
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
  /** Layout only, such as a width. */
  className?: string;
};

export default function Dropdown({
  label,
  value,
  options,
  onChange,
  className = "w-full",
}: Props) {
  const items = options.map((option) => ({
    value: option.value,
    label: (
      <>
        {/* The menu items never shrink, so a long label needs a limit to leave room for the hint. */}
        <span className={option.hint ? "max-w-36 truncate" : "truncate"}>
          {option.label}
        </span>
        {option.hint && (
          <span className="text-muted-foreground">{option.hint}</span>
        )}
      </>
    ),
  }));

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(nextValue) => {
        if (nextValue !== null) onChange(nextValue);
      }}
    >
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
