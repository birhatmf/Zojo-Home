"use client";

import { useRef } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Sıralama seçilir seçilmez uygulanır; ayrıca "Uygula" gerekmez. */
export function SortSelect({
  name,
  value,
  options,
  className,
}: {
  name: string;
  value: string;
  options: Record<string, string>;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input ref={inputRef} type="hidden" name={name} defaultValue={value} />
      <Select
        defaultValue={value}
        onValueChange={(next) => {
          if (!inputRef.current) return;
          inputRef.current.value = next;
          inputRef.current.form?.requestSubmit();
        }}
      >
        <SelectTrigger aria-label="Sıralama" className={className}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" align="end">
          {Object.entries(options).map(([key, label]) => (
            <SelectItem key={key} value={key} className="min-h-10">
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
