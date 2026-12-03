import * as Slot from "@rn-primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { Pressable, type PressableProps } from "react-native";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "min-h-[44px] flex-row items-center justify-center rounded-lg px-4 py-2.5",
  {
    variants: {
      variant: {
        default: "bg-[#A00F48] active:bg-[#7D0B37]",
        secondary: "bg-[#09090B] active:bg-zinc-800",
        accent: "bg-[#F2186E] text-[#09090B] active:bg-[#A00F48]",
        outline: "border border-zinc-300 bg-white active:bg-zinc-100",
        ghost: "bg-transparent active:bg-zinc-100",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type MobileButtonProps = PressableProps &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    className?: string;
  };

export const Button = React.forwardRef<React.ComponentRef<typeof Pressable>, MobileButtonProps>(
  ({ className, variant, asChild = false, accessibilityRole = "button", ...props }, ref) => {
    const Component = asChild ? Slot.Pressable : Pressable;
    return (
      <Component
        accessibilityRole={accessibilityRole}
        className={cn(buttonVariants({ variant }), props.disabled && "opacity-60", className)}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
