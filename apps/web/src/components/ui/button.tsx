import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A00F48] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[#A00F48] text-white hover:bg-[#09090B]",
        accent: "bg-[#F2186E] text-[#09090B] hover:bg-[#A00F48] hover:text-white",
        accentLarge: "bg-[#F2186E] text-white text-xl font-bold hover:bg-[#A00F48]",
        secondary: "bg-[#09090B] text-white hover:bg-zinc-800",
        outline: "border border-zinc-300 bg-white text-[#09090B] hover:bg-zinc-100",
        ghost: "bg-transparent text-[#09090B] hover:bg-zinc-100",
      },
      size: {
        default: "min-h-[44px] px-4 py-2.5",
        sm: "min-h-[44px] px-3.5 py-2 text-sm",
        lg: "min-h-[48px] px-6 py-3 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
