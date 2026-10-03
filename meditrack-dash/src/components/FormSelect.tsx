import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectOption = { value: string; label: string };

type FormSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  /** Sem borda/fundo próprios — para uso dentro de um Field que já desenha a caixa. */
  bare?: boolean;
};

// Radix Select não aceita value="" — string vazia vira "nada selecionado" (placeholder).
export function FormSelect({
  value,
  onChange,
  options,
  placeholder = "Selecione…",
  disabled,
  required,
  id,
  className,
  bare = false,
}: FormSelectProps) {
  return (
    <Select
      value={value === "" ? undefined : value}
      onValueChange={onChange}
      disabled={disabled}
      required={required}
    >
      <SelectTrigger
        id={id}
        className={cn(
          bare
            ? "h-auto w-full border-0 bg-transparent p-0 shadow-none focus:ring-0"
            : "h-auto rounded-xl border-border bg-background px-3.5 py-2.5 shadow-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
