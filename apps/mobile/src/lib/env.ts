const DEFAULT_API_BASE_URL = "http://localhost:4000";
const DEFAULT_WHATSAPP_PHONE = "24100000000";
const DEFAULT_WHATSAPP_MESSAGE = "Bonjour Lambano Connect, j'ai besoin d'aide pour ma commande.";

export function getApiBaseUrl(
  rawUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL,
): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return DEFAULT_API_BASE_URL;
  }
  return trimmed.replace(/\/+$/, "");
}

export const API_BASE_URL = getApiBaseUrl();

export function buildWhatsAppSupportUrl(
  customMessage?: string,
  envOverrides?: {
    whatsappUrl?: string;
    whatsappPhone?: string;
  },
): string {
  const configuredUrl = (envOverrides?.whatsappUrl ?? process.env.EXPO_PUBLIC_WHATSAPP_URL)?.trim();
  if (configuredUrl && /^https?:\/\/|^whatsapp:\/\//i.test(configuredUrl)) {
    if (!customMessage) {
      return configuredUrl;
    }
    try {
      const parsed = new URL(configuredUrl);
      parsed.searchParams.set("text", customMessage);
      return parsed.toString();
    } catch {
      return configuredUrl;
    }
  }

  const rawPhone = (envOverrides?.whatsappPhone ?? process.env.EXPO_PUBLIC_WHATSAPP_PHONE)?.trim();
  const sanitizedPhone = rawPhone ? rawPhone.replace(/[^\d]/g, "") : "";
  const phone = sanitizedPhone.length >= 8 ? sanitizedPhone : DEFAULT_WHATSAPP_PHONE;
  const message = customMessage?.trim() || DEFAULT_WHATSAPP_MESSAGE;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export const WHATSAPP_SUPPORT_URL = buildWhatsAppSupportUrl();
