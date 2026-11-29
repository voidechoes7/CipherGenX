import { beforeEach, describe, expect, it } from "vitest";
import {
  isValidUiLayout,
  loadSavedUiLayout,
  applyUiLayout,
  UI_LAYOUT_OPTIONS,
} from "../lib/uiLayout";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe("CipherGenX uiLayout", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it("defaults to Base Original (classic) without modifying the base UI", () => {
    expect(loadSavedUiLayout()).toBe("classic");
    expect(UI_LAYOUT_OPTIONS.map((o) => o.id)).toEqual([
      "classic",
      "vault-pro",
      "touch-bento",
      "neo-studio",
    ]);
  });

  it("persists all 4 independent UI layouts", () => {
    for (const id of ["classic", "vault-pro", "touch-bento", "neo-studio"] as const) {
      applyUiLayout(id);
      expect(isValidUiLayout(id)).toBe(true);
      expect(loadSavedUiLayout()).toBe(id);
    }
    expect(isValidUiLayout("unknown")).toBe(false);
  });
});
