import { QueryClientProvider } from "@tanstack/react-query";
import * as React from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RootNavigationGate } from "./app/_layout";
import BoutiqueCategoryScreen from "./app/(client)/boutique/[category]";
import OperatorHomeScreen from "./app/(operator)/index";
import { AUTH_SESSION_QUERY_KEY, AuthSessionProvider } from "./lib/auth-context";
import { createMobileQueryClient } from "./lib/query-client";
import { clearStoredAuthToken, setStoredAuthToken } from "./lib/secure-storage";
import { __setMockRouterState } from "./test/mocks/expo-router";

interface MiniNode {
  nodeType: number;
  tagName?: string;
  nodeName?: string;
  ownerDocument?: unknown;
  parentNode: MiniNode | null;
  childNodes: MiniNode[];
  attrs: Map<string, string>;
  listeners: Map<string, Array<(event: unknown) => void>>;
  style: Record<string, string>;
  nodeValue?: string;
  textContent?: string;
  namespaceURI?: string;
  disabled?: boolean;
  type?: string;
  role?: string;
  value?: string;
  defaultValue?: string;
  setAttribute: (k: string, v: string) => void;
  getAttribute: (k: string) => string | null;
  removeAttribute: (k: string) => void;
  appendChild: (child: MiniNode) => MiniNode;
  insertBefore: (newNode: MiniNode, refNode: MiniNode | null) => MiniNode;
  removeChild: (child: MiniNode) => MiniNode;
  addEventListener: (type: string, fn: (event: unknown) => void) => void;
  removeEventListener: (type: string, fn: (event: unknown) => void) => void;
}

function installMiniDom(): MiniNode {
  const doc: Record<string, unknown> = {
    nodeType: 9,
    defaultView: globalThis,
    activeElement: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    contains: () => true,
  };

  function makeNode(nodeType: number, tagName?: string, text?: string): MiniNode {
    const node: MiniNode = {
      nodeType,
      tagName: tagName?.toUpperCase(),
      nodeName: tagName ? tagName.toUpperCase() : nodeType === 3 ? "#text" : "#comment",
      ownerDocument: doc,
      parentNode: null,
      childNodes: [],
      attrs: new Map(),
      listeners: new Map(),
      style: {},
      nodeValue: text,
      namespaceURI: "http://www.w3.org/1999/xhtml",
      setAttribute(k, v) {
        this.attrs.set(k, String(v));
      },
      getAttribute(k) {
        return this.attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        this.attrs.delete(k);
      },
      appendChild(child) {
        if (child.parentNode) {
          child.parentNode.removeChild(child);
        }
        child.parentNode = this;
        this.childNodes.push(child);
        return child;
      },
      insertBefore(newNode, refNode) {
        if (newNode.parentNode) {
          newNode.parentNode.removeChild(newNode);
        }
        newNode.parentNode = this;
        const idx = refNode ? this.childNodes.indexOf(refNode) : -1;
        if (idx === -1) {
          this.childNodes.push(newNode);
        } else {
          this.childNodes.splice(idx, 0, newNode);
        }
        return newNode;
      },
      removeChild(child) {
        const idx = this.childNodes.indexOf(child);
        if (idx !== -1) {
          this.childNodes.splice(idx, 1);
          child.parentNode = null;
        }
        return child;
      },
      addEventListener(type, fn) {
        const list = this.listeners.get(type) ?? [];
        list.push(fn);
        this.listeners.set(type, list);
      },
      removeEventListener(type, fn) {
        const list = this.listeners.get(type);
        if (!list) return;
        const idx = list.indexOf(fn);
        if (idx !== -1) list.splice(idx, 1);
      },
    };
    Object.defineProperty(node, "textContent", {
      get() {
        if (node.nodeType === 3) return node.nodeValue ?? "";
        return node.childNodes.map((c) => c.textContent ?? "").join("");
      },
      set(val: string) {
        if (node.nodeType === 3) {
          node.nodeValue = String(val);
          return;
        }
        node.childNodes = val ? [makeNode(3, undefined, String(val))] : [];
      },
    });
    return node;
  }

  doc.createElement = (tag: string) => makeNode(1, tag);
  doc.createElementNS = (_ns: string, tag: string) => makeNode(1, tag);
  doc.createTextNode = (text: string) => makeNode(3, undefined, String(text));
  doc.createComment = (text: string) => makeNode(8, undefined, String(text));

  const body = makeNode(1, "body");
  doc.body = body;
  doc.documentElement = body;

  const g = globalThis as Record<string, unknown>;
  g.window = globalThis;
  g.document = doc;
  g.Node = function Node() {};
  g.Element = function Element() {};
  g.HTMLElement = function HTMLElement() {};
  g.HTMLIFrameElement = function HTMLIFrameElement() {};
  g.IS_REACT_ACT_ENVIRONMENT = true;
  if (!g.navigator) {
    g.navigator = { userAgent: "node" };
  }

  return makeNode(1, "div");
}

function getNodeText(node: MiniNode): string {
  if (node.nodeType === 3) {
    return node.nodeValue ?? "";
  }
  return node.childNodes.map(getNodeText).join("");
}

function findButtonsByText(root: MiniNode, text: string): MiniNode[] {
  const matches: MiniNode[] = [];
  function walk(node: MiniNode) {
    if (node.tagName === "BUTTON" && getNodeText(node).includes(text)) {
      matches.push(node);
    }
    for (const child of node.childNodes) {
      walk(child);
    }
  }
  walk(root);
  return matches;
}

function findAlerts(root: MiniNode): MiniNode[] {
  const matches: MiniNode[] = [];
  function walk(node: MiniNode) {
    if (node.getAttribute("role") === "alert") {
      matches.push(node);
    }
    for (const child of node.childNodes) {
      walk(child);
    }
  }
  walk(root);
  return matches;
}

function clickButton(button: MiniNode): void {
  const reactPropsKey = Object.keys(button).find((k) => k.startsWith("__reactProps$"));
  if (reactPropsKey) {
    const props = (button as unknown as Record<string, Record<string, unknown>>)[reactPropsKey];
    if (typeof props?.onClick === "function") {
      (props.onClick as (event: unknown) => void)({
        type: "click",
        target: button,
        currentTarget: button,
        preventDefault() {},
        stopPropagation() {},
      });
    }
  }
  for (const fn of button.listeners.get("click") ?? []) {
    fn({ type: "click", target: button, currentTarget: button });
  }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 25));
}

describe("Parcours interactifs durcis (E2 pagination & O1 sign-out)", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
    vi.restoreAllMocks();
  });

  it("fait disparaître 'Charger plus d'articles' sur la dernière page de BoutiqueCategoryScreen", async () => {
    const container = installMiniDom();
    const root = createRoot(container as unknown as Element);
    cleanups.push(() => {
      React.act(() => {
        root.unmount();
      });
    });

    __setMockRouterState({
      segments: ["(client)", "boutique", "[category]"],
      params: { category: "women-dresses", marketplace: "SHEIN" },
      push: vi.fn(),
      replace: vi.fn(),
    });

    const page1Product = {
      id: "cat_shein_1",
      marketplace: "SHEIN" as const,
      externalId: "1",
      sourceUrl: "https://www.shein.com/p1.html",
      title: "Robe Page 1",
      categorySlug: "women-dresses",
      images: ["https://cdn.lambano.test/1.webp"],
      merchantPriceEurCents: 1500,
      merchantCurrency: "EUR" as const,
      category: "STANDARD" as const,
      sizes: ["S"],
      colors: ["Noir"],
      available: true,
      lastSyncedAt: "2026-12-01T12:00:00.000Z",
    };

    const page2Product = {
      ...page1Product,
      id: "cat_shein_2",
      externalId: "2",
      sourceUrl: "https://www.shein.com/p2.html",
      title: "Robe Page 2",
    };

    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("cursor=page2")) {
        return new Response(
          JSON.stringify({
            marketplace: "SHEIN",
            category: "women-dresses",
            items: [page2Product],
            nextCursor: null,
            hasMore: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          marketplace: "SHEIN",
          category: "women-dresses",
          items: [page1Product],
          nextCursor: "page2",
          hasMore: true,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const queryClient = createMobileQueryClient();

    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <BoutiqueCategoryScreen />
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });
    await React.act(async () => {
      await flushMicrotasks();
    });

    expect(getNodeText(container)).toContain("Robe Page 1");
    const loadMoreButtons = findButtonsByText(container, "Charger plus d'articles");
    expect(loadMoreButtons).toHaveLength(1);

    const loadMoreBtn = loadMoreButtons[0];
    if (!loadMoreBtn) {
      throw new Error("Load more button not found");
    }

    await React.act(async () => {
      clickButton(loadMoreBtn);
      await flushMicrotasks();
    });
    await React.act(async () => {
      await flushMicrotasks();
    });

    const textAfterPage2 = getNodeText(container);
    expect(textAfterPage2).toContain("Robe Page 1");
    expect(textAfterPage2).toContain("Robe Page 2");
    expect(findButtonsByText(container, "Charger plus d'articles")).toHaveLength(0);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(String(fetchSpy.mock.calls[1]?.[0])).toContain("cursor=page2");
  });

  it("n'appelle router.replace qu'une seule fois vers /connexion lors de la déconnexion sur O1", async () => {
    const container = installMiniDom();
    const root = createRoot(container as unknown as Element);
    cleanups.push(() => {
      React.act(() => {
        root.unmount();
      });
    });

    const replaceSpy = vi.fn();
    __setMockRouterState({
      segments: ["(operator)"],
      params: {},
      push: vi.fn(),
      replace: replaceSpy,
    });

    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const queryClient = createMobileQueryClient();
    queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, {
      token: "op_token",
      user: {
        id: "usr_op_1",
        name: "Opérateur France",
        email: "op.fr@lambano.test",
        phone: null,
        role: "operator_fr",
      },
    });
    queryClient.setQueryData(["operator", "parcels", "operator_fr"], {
      ok: true,
      scope: "operator_fr",
      allowedActions: ["weigh_parcel"],
      parcels: [],
    });

    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AuthSessionProvider>
            <RootNavigationGate />
            <OperatorHomeScreen />
          </AuthSessionProvider>
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });

    expect(replaceSpy).not.toHaveBeenCalled();

    const signOutBtn = findButtonsByText(container, "Se déconnecter")[0];
    expect(signOutBtn).toBeDefined();
    if (!signOutBtn) {
      throw new Error("Sign out button not found");
    }

    await React.act(async () => {
      clickButton(signOutBtn);
      await flushMicrotasks();
    });

    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledWith("/connexion");
    expect(replaceSpy).not.toHaveBeenCalledWith("/(client)/(tabs)");
  });

  it("redirige un invité sur /(operator) sans déconnexion en cours mais autorise /connexion", async () => {
    const container = installMiniDom();
    const root = createRoot(container as unknown as Element);
    cleanups.push(() => {
      React.act(() => {
        root.unmount();
      });
    });

    const replaceSpy = vi.fn();
    __setMockRouterState({
      segments: ["(operator)"],
      params: {},
      push: vi.fn(),
      replace: replaceSpy,
    });

    const queryClient = createMobileQueryClient();
    queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null);

    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AuthSessionProvider>
            <RootNavigationGate />
          </AuthSessionProvider>
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });

    expect(replaceSpy).toHaveBeenCalledWith("/(client)/(tabs)");

    replaceSpy.mockClear();
    __setMockRouterState({
      segments: ["connexion"],
      params: {},
      push: vi.fn(),
      replace: replaceSpy,
    });

    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AuthSessionProvider>
            <RootNavigationGate />
          </AuthSessionProvider>
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });

    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("affiche une alerte inline sur erreur loadMore tout en permettant de réessayer dans BoutiqueCategoryScreen", async () => {
    const container = installMiniDom();
    const root = createRoot(container as unknown as Element);
    cleanups.push(() => {
      React.act(() => {
        root.unmount();
      });
    });

    __setMockRouterState({
      segments: ["(client)", "boutique", "[category]"],
      params: { category: "women-dresses", marketplace: "SHEIN" },
      push: vi.fn(),
      replace: vi.fn(),
    });

    const page1Product = {
      id: "cat_shein_1",
      marketplace: "SHEIN" as const,
      externalId: "1",
      sourceUrl: "https://www.shein.com/p1.html",
      title: "Robe Page 1",
      categorySlug: "women-dresses",
      images: ["https://cdn.lambano.test/1.webp"],
      merchantPriceEurCents: 1500,
      merchantCurrency: "EUR" as const,
      category: "STANDARD" as const,
      sizes: ["S"],
      colors: ["Noir"],
      available: true,
      lastSyncedAt: "2026-12-01T12:00:00.000Z",
    };

    const page2Product = {
      ...page1Product,
      id: "cat_shein_2",
      externalId: "2",
      sourceUrl: "https://www.shein.com/p2.html",
      title: "Robe Page 2 Retry",
    };

    let page2Attempts = 0;
    const fetchSpy = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("cursor=page2")) {
        page2Attempts += 1;
        if (page2Attempts === 1) {
          return new Response("Server Error", { status: 500 });
        }
        return new Response(
          JSON.stringify({
            marketplace: "SHEIN",
            category: "women-dresses",
            items: [page2Product],
            nextCursor: null,
            hasMore: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          marketplace: "SHEIN",
          category: "women-dresses",
          items: [page1Product],
          nextCursor: "page2",
          hasMore: true,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const queryClient = createMobileQueryClient();
    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <BoutiqueCategoryScreen />
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });
    await React.act(async () => {
      await flushMicrotasks();
    });

    const loadMoreBtn = findButtonsByText(container, "Charger plus d'articles")[0];
    expect(loadMoreBtn).toBeDefined();
    if (!loadMoreBtn) throw new Error("Load more button not found");

    await React.act(async () => {
      clickButton(loadMoreBtn);
      await flushMicrotasks();
    });

    const alerts = findAlerts(container);
    expect(alerts).toHaveLength(1);
    const alertNode = alerts[0];
    if (!alertNode) throw new Error("Alert node not found");
    expect(getNodeText(alertNode)).toContain("code 500");
    const retryBtn = findButtonsByText(container, "Charger plus d'articles")[0];
    expect(retryBtn).toBeDefined();
    if (!retryBtn) throw new Error("Retry load more button not found");

    await React.act(async () => {
      clickButton(retryBtn);
      await flushMicrotasks();
    });

    expect(findAlerts(container)).toHaveLength(0);
    expect(getNodeText(container)).toContain("Robe Page 2 Retry");
    expect(findButtonsByText(container, "Charger plus d'articles")).toHaveLength(0);
  });

  it("ignore une réponse loadMore obsolète après changement de puce marketplace dans BoutiqueCategoryScreen", async () => {
    const container = installMiniDom();
    const root = createRoot(container as unknown as Element);
    cleanups.push(() => {
      React.act(() => {
        root.unmount();
      });
    });

    __setMockRouterState({
      segments: ["(client)", "boutique", "[category]"],
      params: { category: "women-dresses", marketplace: "SHEIN" },
      push: vi.fn(),
      replace: vi.fn(),
    });

    const baseProduct = {
      id: "cat_shein_1",
      marketplace: "SHEIN" as const,
      externalId: "1",
      sourceUrl: "https://www.shein.com/p1.html",
      title: "Robe Shein 1",
      categorySlug: "women-dresses",
      images: ["https://cdn.lambano.test/1.webp"],
      merchantPriceEurCents: 1500,
      merchantCurrency: "EUR" as const,
      category: "STANDARD" as const,
      sizes: ["S"],
      colors: ["Noir"],
      available: true,
      lastSyncedAt: "2026-12-01T12:00:00.000Z",
    };

    let resolveStaleSheinLoadMore: ((res: Response) => void) | null = null;

    const fetchSpy = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/SHEIN/") && url.includes("cursor=shein_p2")) {
        return new Promise<Response>((resolve) => {
          resolveStaleSheinLoadMore = resolve;
        });
      }
      if (url.includes("/ZARA/")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              marketplace: "ZARA",
              category: "women-dresses",
              items: [
                {
                  ...baseProduct,
                  id: "cat_zara_1",
                  marketplace: "ZARA",
                  title: "Veste Zara 1",
                },
              ],
              nextCursor: "zara_p2",
              hasMore: true,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            marketplace: "SHEIN",
            category: "women-dresses",
            items: [baseProduct],
            nextCursor: "shein_p2",
            hasMore: true,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const queryClient = createMobileQueryClient();
    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <BoutiqueCategoryScreen />
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });
    await React.act(async () => {
      await flushMicrotasks();
    });

    const sheinLoadMoreBtn = findButtonsByText(container, "Charger plus d'articles")[0];
    expect(sheinLoadMoreBtn).toBeDefined();
    if (!sheinLoadMoreBtn) throw new Error("SHEIN load more button not found");

    await React.act(async () => {
      clickButton(sheinLoadMoreBtn);
      await Promise.resolve();
    });

    const zaraChip = findButtonsByText(container, "Zara")[0];
    expect(zaraChip).toBeDefined();
    if (!zaraChip) throw new Error("Zara chip not found");

    await React.act(async () => {
      clickButton(zaraChip);
      await flushMicrotasks();
    });
    await React.act(async () => {
      await flushMicrotasks();
    });

    expect(getNodeText(container)).toContain("Veste Zara 1");
    expect(findButtonsByText(container, "Charger plus d'articles")).toHaveLength(1);

    await React.act(async () => {
      resolveStaleSheinLoadMore?.(
        new Response(
          JSON.stringify({
            marketplace: "SHEIN",
            category: "women-dresses",
            items: [
              { ...baseProduct, id: "cat_shein_2", externalId: "2", title: "Robe Shein Stale" },
            ],
            nextCursor: null,
            hasMore: false,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
      await flushMicrotasks();
    });

    const textAfterStale = getNodeText(container);
    expect(textAfterStale).toContain("Veste Zara 1");
    expect(textAfterStale).not.toContain("Robe Shein Stale");
    expect(findButtonsByText(container, "Charger plus d'articles")).toHaveLength(1);
  });

  it("empêche un double appel signOut lors de deux clics dans le même tick sur OperatorHomeScreen", async () => {
    const container = installMiniDom();
    const root = createRoot(container as unknown as Element);
    cleanups.push(() => {
      React.act(() => {
        root.unmount();
      });
      void clearStoredAuthToken();
    });

    await setStoredAuthToken("op_token");

    const replaceSpy = vi.fn();
    __setMockRouterState({
      segments: ["(operator)"],
      params: {},
      push: vi.fn(),
      replace: replaceSpy,
    });

    let signOutCallCount = 0;
    let resolveSignOut: ((res: Response) => void) | null = null;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/auth/sign-out")) {
        signOutCallCount += 1;
        return new Promise<Response>((resolve) => {
          resolveSignOut = resolve;
        });
      }
      if (url.includes("/api/auth/get-session")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              session: { id: "sess_op_1" },
              user: {
                id: "usr_op_1",
                name: "Opérateur France",
                email: "op.fr@lambano.test",
                phone: null,
                role: "operator_fr",
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            ok: true,
            scope: "operator_fr",
            allowedActions: ["weigh_parcel"],
            parcels: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const queryClient = createMobileQueryClient();
    queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, {
      token: "op_token",
      user: {
        id: "usr_op_1",
        name: "Opérateur France",
        email: "op.fr@lambano.test",
        phone: null,
        role: "operator_fr",
      },
    });
    queryClient.setQueryData(["operator", "parcels", "operator_fr"], {
      ok: true,
      scope: "operator_fr",
      allowedActions: ["weigh_parcel"],
      parcels: [],
    });

    await React.act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <AuthSessionProvider>
            <OperatorHomeScreen />
          </AuthSessionProvider>
        </QueryClientProvider>,
      );
      await flushMicrotasks();
    });

    const signOutBtn = findButtonsByText(container, "Se déconnecter")[0];
    expect(signOutBtn).toBeDefined();
    if (!signOutBtn) throw new Error("Sign out button not found");

    await React.act(async () => {
      clickButton(signOutBtn);
      clickButton(signOutBtn);
      await flushMicrotasks();
    });

    expect(signOutCallCount).toBe(1);

    await React.act(async () => {
      resolveSignOut?.(new Response(JSON.stringify({ ok: true }), { status: 200 }));
      await flushMicrotasks();
    });

    expect(signOutCallCount).toBe(1);
    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledWith("/connexion");
  });
});
