import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, helperText, error, className, containerClassName, required, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const helperId = helperText ? `${inputId}-helper` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined;

    return (
      <div className={cn("flex flex-col gap-1.5", containerClassName)}>
        <label htmlFor={inputId} className="text-sm font-medium text-[#09090B]">
          {label}
          {required ? (
            <span className="ml-1 text-[#A00F48]" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        <input
          id={inputId}
          ref={ref}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "min-h-[44px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-base text-[#09090B] placeholder:text-zinc-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#A00F48] disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500",
            error ? "border-red-700" : "border-zinc-300 hover:border-zinc-500",
            className,
          )}
          {...props}
        />
        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-red-800">
            {error}
          </p>
        ) : null}
        {helperText ? (
          <p id={helperId} className="text-xs text-[#52525B]">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  },
);
Input.displayName = "Input";
