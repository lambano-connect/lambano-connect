import { COLORS } from "@lambano/shared";
import * as React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { WhatsAppButton } from "./whatsapp-button";

export function LoadingState({
  label = "Chargement en cours...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      className={cn(
        "items-center justify-center gap-3 rounded-2xl border border-[#E4E4E7] bg-white px-5 py-8",
        className,
      )}
    >
      <ActivityIndicator size="large" color={COLORS.primaryDark} />
      <Text className="text-center text-sm font-medium text-[#52525B]">{label}</Text>
    </View>
  );
}

export function ErrorState({
  title = "Connexion interrompue",
  message = "Impossible de charger les données pour le moment. Vérifie ta connexion et réessaie.",
  onRetry,
  retryLabel = "Réessayer",
  showWhatsApp = true,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  showWhatsApp?: boolean;
  className?: string;
}) {
  return (
    <View
      accessibilityRole="alert"
      className={cn("gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-5", className)}
    >
      <View className="gap-1">
        <Text className="text-base font-bold text-[#991B1B]">{title}</Text>
        <Text className="text-sm text-[#7F1D1D]">{message}</Text>
      </View>

      {onRetry ? (
        <Button onPress={onRetry} accessibilityLabel={retryLabel}>
          <Text className="text-sm font-semibold text-white">{retryLabel}</Text>
        </Button>
      ) : null}

      {showWhatsApp ? <WhatsAppButton /> : null}
    </View>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  secondaryAction,
  className,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={cn("gap-3 rounded-2xl border border-[#E4E4E7] bg-[#F4F4F5] p-5", className)}>
      <View className="gap-1">
        <Text className="text-base font-bold text-[#09090B]">{title}</Text>
        <Text className="text-sm leading-5 text-[#52525B]">{message}</Text>
      </View>

      {actionLabel && onAction ? (
        <Button onPress={onAction} accessibilityLabel={actionLabel}>
          <Text className="text-sm font-semibold text-white">{actionLabel}</Text>
        </Button>
      ) : null}

      {secondaryAction}
    </View>
  );
}

export function SlowConnectionBanner({
  visible,
  message = "Connexion lente détectée — tes informations saisies sont conservées.",
  children,
}: {
  visible: boolean;
  message?: string;
  children?: React.ReactNode;
}) {
  return (
    <>
      {visible ? (
        <View
          accessibilityLiveRegion="polite"
          className="mb-3 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2.5"
        >
          <Text className="text-xs font-medium text-[#78350F]">{message}</Text>
        </View>
      ) : null}
      {children}
    </>
  );
}
