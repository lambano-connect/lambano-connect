import * as React from "react";

export function SafeAreaProvider({ children }: { children?: React.ReactNode }) {
  return React.createElement("div", { "data-safe-area-provider": "true" }, children);
}

export function SafeAreaView({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return React.createElement("div", { className }, children);
}
