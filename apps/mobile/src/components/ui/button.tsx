import * as Slot from "@rn-primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { Pressable, type PressableProps } from "react-native";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "min-h-[44px] flex-row items-center justify-center rounded-lg px-4 py-2.5",
  {
    variants: {
      variant: {
        default: "bg-[#F2186E] active:bg-[#A00F48]",
        secondary: "bg-[#A00F48] active:bg-zinc-900",
        outline: "border border-zinc-300 bg-white",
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
  ({ className, variant, asChild = false, ...props }, ref) => {
    const Component = asChild ? Slot.Pressable : Pressable;
    return (
      <Component className={cn(buttonVariants({ variant }), className)} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";
