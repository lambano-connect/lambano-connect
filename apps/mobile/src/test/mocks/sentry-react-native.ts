import type * as React from "react";

export const __mockSentryCalls = {
  init: [] as Array<Record<string, unknown>>,
  users: [] as Array<{ id: string } | null>,
  exceptions: [] as Array<unknown>,
};

export function __resetMockSentry() {
  __mockSentryCalls.init.length = 0;
  __mockSentryCalls.users.length = 0;
  __mockSentryCalls.exceptions.length = 0;
}

export function init(options: Record<string, unknown>) {
  __mockSentryCalls.init.push(options);
}

export function setUser(user: { id: string } | null) {
  __mockSentryCalls.users.push(user);
}

export function withScope(
  callback: (scope: {
    setUser: (user: { id: string } | null) => void;
    setExtras: (extras: Record<string, unknown>) => void;
  }) => void,
) {
  callback({
    setUser,
    setExtras: () => {},
  });
}

export function captureException(error: unknown) {
  __mockSentryCalls.exceptions.push(error);
}

export function wrap<T extends React.ComponentType<unknown>>(component: T): T {
  return component;
}
