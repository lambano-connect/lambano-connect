import * as React from "react";

const mockRouter = {
  push: (_href: unknown) => {},
  replace: (_href: unknown) => {},
  back: () => {},
  canGoBack: () => true,
};

let mockSegments: string[] = ["(client)", "(tabs)"];
let mockParams: Record<string, string> = {};

export function __setMockRouterState(options: {
  segments?: string[];
  params?: Record<string, string>;
  push?: (href: unknown) => void;
  replace?: (href: unknown) => void;
}) {
  if (options.segments) {
    mockSegments = options.segments;
  }
  if (options.params) {
    mockParams = options.params;
  }
  if (options.push) {
    mockRouter.push = options.push;
  }
  if (options.replace) {
    mockRouter.replace = options.replace;
  }
}

export function useRouter() {
  return mockRouter;
}

export function useSegments() {
  return mockSegments;
}

export function useLocalSearchParams<T extends Record<string, string | undefined>>() {
  return mockParams as T;
}

export function Redirect({ href }: { href: string }) {
  return React.createElement("div", { "data-redirect": href });
}

export function Stack({ children }: { children?: React.ReactNode; screenOptions?: unknown }) {
  return React.createElement("div", { "data-expo-stack": "true" }, children);
}
Stack.Screen = function StackScreen(_props: Record<string, unknown>) {
  return null;
};

export function Tabs({ children }: { children?: React.ReactNode; screenOptions?: unknown }) {
  return React.createElement("div", { "data-expo-tabs": "true" }, children);
}
Tabs.Screen = function TabsScreen(_props: Record<string, unknown>) {
  return null;
};
