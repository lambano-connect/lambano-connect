import {
  type CartItem,
  CartItemSchema,
  type CatalogProduct,
  type ReceptionMode,
  ReceptionModeSchema,
} from "@lambano/shared";

export const CART_STORAGE_KEY = "lambano_cart_v1";

export interface LocalCartState {
  receptionMode: ReceptionMode;
  items: CartItem[];
  updatedAt: string;
}

export interface QuotedProductOptions {
  receptionMode: ReceptionMode;
  size?: string;
  color?: string;
}

export function createEmptyLocalCart(): LocalCartState {
  return {
    receptionMode: "RELAY_POINT",
    items: [],
    updatedAt: new Date().toISOString(),
  };
}

export function parseStoredCart(rawJson: string | null): LocalCartState {
  if (!rawJson) {
    return createEmptyLocalCart();
  }

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object") {
      return createEmptyLocalCart();
    }
    const candidate = parsed as {
      receptionMode?: unknown;
      items?: unknown[];
      updatedAt?: unknown;
    };

    const modeResult = ReceptionModeSchema.safeParse(candidate.receptionMode);
    const receptionMode = modeResult.success ? modeResult.data : "RELAY_POINT";
    const items: CartItem[] = [];

    if (Array.isArray(candidate.items)) {
      for (const entry of candidate.items) {
        const itemResult = CartItemSchema.safeParse(entry);
        if (itemResult.success) {
          items.push(itemResult.data);
        }
      }
    }

    return {
      receptionMode,
      items,
      updatedAt:
        typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createEmptyLocalCart();
  }
}

export function addOrIncrementCartItem(state: LocalCartState, nextItem: CartItem): LocalCartState {
  const validated = CartItemSchema.parse(nextItem);
  const existingIndex = state.items.findIndex(
    (item) =>
      item.catalogProductId === validated.catalogProductId &&
      (item.size ?? "") === (validated.size ?? "") &&
      (item.color ?? "") === (validated.color ?? ""),
  );

  const items = [...state.items];
  if (existingIndex >= 0) {
    const existing = items[existingIndex];
    if (existing) {
      items[existingIndex] = {
        ...existing,
        quantity: Math.min(50, existing.quantity + validated.quantity),
      };
    }
  } else {
    items.push(validated);
  }

  return {
    ...state,
    items,
    updatedAt: new Date().toISOString(),
  };
}

export function addQuotedProductToCart(
  state: LocalCartState,
  product: CatalogProduct,
  quantity: number,
  options: QuotedProductOptions,
): LocalCartState {
  const size = options.size ?? (product.sizes.length === 1 ? product.sizes[0] : undefined);
  const color = options.color ?? (product.colors.length === 1 ? product.colors[0] : undefined);

  if (product.sizes.length > 1 && !size) {
    throw new Error("Choisis une taille avant d'ajouter l'article au panier.");
  }
  if (product.colors.length > 1 && !color) {
    throw new Error("Choisis une couleur avant d'ajouter l'article au panier.");
  }
  if (size && !product.sizes.includes(size)) {
    throw new Error("La taille sélectionnée n'est pas disponible pour cet article.");
  }
  if (color && !product.colors.includes(color)) {
    throw new Error("La couleur sélectionnée n'est pas disponible pour cet article.");
  }

  return addOrIncrementCartItem(
    { ...state, receptionMode: options.receptionMode },
    {
      id: `${product.id}-${size || "std"}-${color || "std"}`,
      catalogProductId: product.id,
      sourceUrl: product.sourceUrl,
      title: product.title,
      quantity,
      ...(size ? { size } : {}),
      ...(color ? { color } : {}),
      unitPriceEurCents: product.merchantPriceEurCents,
      estimatedWeightGrams: product.estimatedWeightGrams,
    },
  );
}
