import { BRAND_NAME, BRAND_PROMISE } from "@lambano/shared";
import type { Metadata } from "next";
import { ObservabilityProvider } from "@/components/observability/observability-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: BRAND_PROMISE,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-white text-zinc-950 antialiased">
        <ObservabilityProvider>{children}</ObservabilityProvider>
      </body>
    </html>
  );
}
