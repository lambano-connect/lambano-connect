import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { buildWhatsAppSupportUrl } from "@/lib/env";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export interface WhatsAppButtonProps {
  label?: string;
  message?: string;
  variant?: "default" | "secondary" | "outline";
  className?: string;
  onPress?: () => void;
}

export async function openWhatsAppSupport(
  message?: string,
  linking: Pick<typeof Linking, "canOpenURL" | "openURL"> = Linking,
): Promise<{ ok: boolean; url: string; error: string | null }> {
  const url = buildWhatsAppSupportUrl(message);
  try {
    const canOpen = await linking.canOpenURL(url);
    if (!canOpen) {
      return {
        ok: false,
        url,
        error: "WhatsApp n'est pas disponible sur cet appareil.",
      };
    }
    await linking.openURL(url);
    return { ok: true, url, error: null };
  } catch {
    return {
      ok: false,
      url,
      error: "Impossible d'ouvrir WhatsApp pour le moment.",
    };
  }
}

export function WhatsAppButton({
  label = "Parler à Lambano sur WhatsApp",
  message,
  variant = "outline",
  className,
  onPress,
}: WhatsAppButtonProps) {
  const [openError, setOpenError] = useState<string | null>(null);

  async function handlePress() {
    setOpenError(null);
    onPress?.();
    const result = await openWhatsAppSupport(message);
    if (!result.ok) {
      setOpenError(result.error);
    }
  }

  const isLightButton = variant === "outline";

  return (
    <View className="gap-1.5">
      <Button
        variant={variant}
        onPress={() => {
          void handlePress();
        }}
        accessibilityLabel={label}
        className={cn(
          isLightButton && "border-[#16A34A] bg-[#ECFDF5] active:bg-[#D1FAE5]",
          className,
        )}
      >
        <Text
          className={cn(
            "text-center text-sm font-semibold",
            isLightButton ? "text-[#065F46]" : "text-white",
          )}
        >
          {label}
        </Text>
      </Button>
      {openError ? (
        <Text accessibilityRole="alert" className="text-xs font-medium text-[#991B1B]">
          {openError}
        </Text>
      ) : null}
    </View>
  );
}
