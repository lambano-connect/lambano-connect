import {
  type AiUiCardPayload,
  type CatalogProduct,
  eurCentsToFcfa,
  formatEurCents,
  formatFcfa,
  RECEPTION_MODE_LABELS,
} from "@lambano/shared";
import { Text, View } from "react-native";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/ui/product-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { WhatsAppButton } from "@/components/ui/whatsapp-button";

export interface MobileAiUiCardsProps {
  cards: AiUiCardPayload[];
  onOpenProduct: (product: CatalogProduct) => void;
  onOpenOrders?: () => void;
}

function QuoteRow({
  label,
  amountEurCents,
  amountFcfa,
  highlight = false,
}: {
  label: string;
  amountEurCents: number;
  amountFcfa?: number;
  highlight?: boolean;
}) {
  const fcfa = amountFcfa ?? eurCentsToFcfa(amountEurCents);
  return (
    <View
      className={
        highlight
          ? "flex-row items-baseline justify-between gap-2 border-t border-[#09090B] pt-2.5"
          : "flex-row items-baseline justify-between gap-2 border-b border-[#E4E4E7] py-2"
      }
    >
      <Text
        className={
          highlight
            ? "flex-1 text-sm font-bold text-[#09090B]"
            : "flex-1 text-xs font-medium text-[#09090B]"
        }
      >
        {label}
      </Text>
      <View className="items-end">
        <Text
          className={
            highlight ? "text-lg font-bold text-[#A00F48]" : "text-sm font-semibold text-[#09090B]"
          }
        >
          {formatFcfa(fcfa)}
        </Text>
        <Text className="text-xs text-[#52525B]">{formatEurCents(amountEurCents)}</Text>
      </View>
    </View>
  );
}

export function AiUiCards({ cards, onOpenProduct, onOpenOrders }: MobileAiUiCardsProps) {
  if (cards.length === 0) {
    return null;
  }

  return (
    <View className="gap-3">
      {cards.map((card, index) => {
        if (card.cardType === "provisional_quote_card") {
          return (
            <View
              key={`quote-${index}`}
              className="gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-4"
            >
              <View className="gap-1">
                <Text className="text-xs font-semibold uppercase tracking-wider text-[#A00F48]">
                  Pré-devis provisoire · Moteur tarifaire A6
                </Text>
                <Text className="text-base font-bold text-[#09090B]">
                  Estimation tout compris ({RECEPTION_MODE_LABELS[card.receptionMode]})
                </Text>
              </View>

              <View className="gap-1">
                <QuoteRow
                  label="Article(s) marchand(s)"
                  amountEurCents={card.merchandiseTotalEurCents}
                />
                <QuoteRow
                  label="Commission d'achat Lambano"
                  amountEurCents={card.serviceCommissionEurCents}
                />
                <QuoteRow
                  label="Transport France → Gabon"
                  amountEurCents={card.transportFeeEurCents}
                />
                <QuoteRow
                  label="Emballage & traitement"
                  amountEurCents={card.handlingFeeEurCents}
                />
                <QuoteRow label="Livraison Gabon" amountEurCents={card.deliveryFeeEurCents} />
                <QuoteRow
                  label="Total estimé"
                  amountEurCents={card.totalEurCents}
                  amountFcfa={card.totalFcfa}
                  highlight
                />
              </View>

              <Text className="text-xs leading-5 text-[#52525B]">
                {card.disclaimerFr} Le transport est aux risques et périls du client.
              </Text>

              <WhatsAppButton
                label="Valider ce pré-devis sur WhatsApp"
                message={`Bonjour Lambano Connect, je souhaite valider un pré-devis estimé à ${formatFcfa(card.totalFcfa)} (${RECEPTION_MODE_LABELS[card.receptionMode]}).`}
              />
            </View>
          );
        }

        if (card.cardType === "order_tracking_card") {
          return (
            <View
              key={`tracking-${card.orderNumber}-${index}`}
              className="gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-4"
            >
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="text-base font-bold text-[#09090B]">{card.orderNumber}</Text>
                <StatusBadge status={card.currentStatus} />
              </View>
              <Text className="text-sm font-medium text-[#52525B]">
                Progression : étape {card.stepIndex} sur 10
              </Text>
              {onOpenOrders ? (
                <Button variant="outline" onPress={onOpenOrders}>
                  <Text className="text-sm font-semibold text-[#09090B]">
                    Voir toutes mes commandes
                  </Text>
                </Button>
              ) : null}
            </View>
          );
        }

        if (card.cardType === "weight_anomaly_alert_card") {
          return (
            <View
              key={`anomaly-${card.orderNumber}-${index}`}
              accessibilityRole="alert"
              className="gap-2 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4"
            >
              <Text className="text-sm font-bold text-[#78350F]">
                Contrôle de poids · {card.orderNumber}
              </Text>
              <Text className="text-xs font-medium text-[#78350F]">
                Déclaré : {card.declaredWeightGrams} g · Plage attendue :{" "}
                {card.expectedMinWeightGrams}–{card.expectedMaxWeightGrams} g
              </Text>
              <Text className="text-sm leading-5 text-[#78350F]">{card.recommendationFr}</Text>
            </View>
          );
        }

        return (
          <ProductCard
            key={`product-${card.product.id}-${index}`}
            product={card.product}
            onPress={() => onOpenProduct(card.product)}
          />
        );
      })}
    </View>
  );
}
