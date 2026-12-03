import * as React from "react";

type AppStateStatus = "active" | "background" | "inactive" | "unknown" | "extension";
type AppStateListener = (state: AppStateStatus) => void;

const appStateListeners = new Set<AppStateListener>();

export const Platform = {
  OS: "ios" as "ios" | "android" | "web",
  select<T>(specifics: { ios?: T; android?: T; web?: T; default?: T }): T | undefined {
    return specifics[Platform.OS] ?? specifics.default;
  },
};

export const AppState = {
  currentState: "active" as AppStateStatus,
  addEventListener(_type: "change", listener: AppStateListener) {
    appStateListeners.add(listener);
    return {
      remove() {
        appStateListeners.delete(listener);
      },
    };
  },
};

export function __emitAppStateChange(nextState: AppStateStatus): void {
  AppState.currentState = nextState;
  for (const listener of appStateListeners) {
    listener(nextState);
  }
}

export const Linking = {
  async canOpenURL(_url: string): Promise<boolean> {
    return true;
  },
  async openURL(_url: string): Promise<void> {},
};

export function View({
  children,
  className,
  accessibilityRole,
  accessibilityLabel,
  ...rest
}: Record<string, unknown> & { children?: React.ReactNode }) {
  return React.createElement(
    "div",
    {
      className: typeof className === "string" ? className : undefined,
      role: typeof accessibilityRole === "string" ? accessibilityRole : undefined,
      "aria-label": typeof accessibilityLabel === "string" ? accessibilityLabel : undefined,
      "data-testid": typeof rest.testID === "string" ? rest.testID : undefined,
    },
    children,
  );
}

export function Text({
  children,
  className,
  accessibilityRole,
}: Record<string, unknown> & { children?: React.ReactNode }) {
  return React.createElement(
    "span",
    {
      className: typeof className === "string" ? className : undefined,
      role: typeof accessibilityRole === "string" ? accessibilityRole : undefined,
    },
    children,
  );
}

export const Pressable = React.forwardRef<
  HTMLButtonElement,
  Record<string, unknown> & { children?: React.ReactNode }
>(function MockPressable(
  { children, className, accessibilityRole, accessibilityLabel, disabled, onPress },
  ref,
) {
  return React.createElement(
    "button",
    {
      ref,
      type: "button",
      className: typeof className === "string" ? className : undefined,
      role: typeof accessibilityRole === "string" ? accessibilityRole : "button",
      "aria-label": typeof accessibilityLabel === "string" ? accessibilityLabel : undefined,
      disabled: Boolean(disabled),
      onClick: typeof onPress === "function" ? (onPress as () => void) : undefined,
    },
    children as React.ReactNode,
  );
});

export const TextInput = React.forwardRef<HTMLInputElement, Record<string, unknown>>(
  function MockTextInput(
    { className, accessibilityLabel, placeholder, value, secureTextEntry },
    ref,
  ) {
    return React.createElement("input", {
      ref,
      type: secureTextEntry ? "password" : "text",
      className: typeof className === "string" ? className : undefined,
      "aria-label": typeof accessibilityLabel === "string" ? accessibilityLabel : undefined,
      placeholder: typeof placeholder === "string" ? placeholder : undefined,
      defaultValue: typeof value === "string" ? value : "",
      readOnly: true,
    });
  },
);

export function ScrollView({
  children,
  contentContainerClassName,
}: Record<string, unknown> & { children?: React.ReactNode }) {
  return React.createElement(
    "div",
    {
      className:
        typeof contentContainerClassName === "string" ? contentContainerClassName : undefined,
    },
    children,
  );
}

export function Image({ source, accessibilityLabel, className }: Record<string, unknown>) {
  const uri =
    source && typeof source === "object" && "uri" in source
      ? String((source as { uri?: string }).uri ?? "")
      : "";
  return React.createElement("img", {
    src: uri,
    alt: typeof accessibilityLabel === "string" ? accessibilityLabel : "",
    className: typeof className === "string" ? className : undefined,
  });
}

export function ActivityIndicator({ color }: { size?: string; color?: string }) {
  return React.createElement("div", {
    role: "progressbar",
    "data-color": color ?? "",
  });
}

export function RefreshControl(_props: Record<string, unknown>) {
  return null;
}

export type PressableProps = Record<string, unknown>;
export type TextInputProps = Record<string, unknown>;
