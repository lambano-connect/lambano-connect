import type { ReactNode } from "react";
import { ClientShell } from "@/components/layout/client-shell";

export default function ClientGroupLayout({ children }: { children: ReactNode }) {
  return <ClientShell>{children}</ClientShell>;
}
