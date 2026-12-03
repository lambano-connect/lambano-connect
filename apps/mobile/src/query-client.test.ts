import { focusManager } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createMobileQueryClient, setupAppStateFocusListener } from "./lib/query-client";
import { __emitAppStateChange } from "./test/mocks/react-native";

describe("query-client AppState focusManager", () => {
  it("configure refetchOnWindowFocus et réagit aux transitions AppState vers active", () => {
    const client = createMobileQueryClient();
    const defaults = client.getDefaultOptions().queries;
    expect(defaults?.refetchOnWindowFocus).toBe(true);
    expect(defaults?.retry).toBe(1);

    const unsubscribe = setupAppStateFocusListener();
    let focusChanges = 0;
    const unsubFocus = focusManager.subscribe(() => {
      focusChanges += 1;
    });

    __emitAppStateChange("background");
    expect(focusManager.isFocused()).toBe(false);

    __emitAppStateChange("active");
    expect(focusManager.isFocused()).toBe(true);
    expect(focusChanges).toBeGreaterThanOrEqual(2);

    unsubFocus();
    unsubscribe();
  });
});
