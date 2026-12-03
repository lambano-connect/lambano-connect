import * as React from "react";

export const Pressable = React.forwardRef<
  HTMLButtonElement,
  Record<string, unknown> & { children?: React.ReactNode }
>(function MockSlotPressable({ children, ...props }, ref) {
  return React.createElement(
    "button",
    { ref, type: "button", ...props },
    children as React.ReactNode,
  );
});
