/**
 * Independent Structural UI Layout Modes for CipherGenX (Synced with CipherOne v1.6.0).
 * - "classic": Original Base UI untouched.
 * - "vault-pro": Bitwarden Generator style — crisp hero box with big side-by-side Copy & Regenerate buttons.
 * - "touch-bento": Oversized 54px+ ergonomic touch buttons, 2x3 Bento quick preset tiles & thicker 26px sliders.
 * - "neo-studio": Modern sleek studio cards with rounded-full pill controls & refined shadows.
 */
export type UiLayoutId = "classic" | "vault-pro" | "touch-bento" | "neo-studio";

export interface UiLayoutOption {
  id: UiLayoutId;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  highlights: string[];
}

export const UI_LAYOUT_STORAGE_KEY = "ciphergen_ui_layout_v1";

export const UI_LAYOUT_OPTIONS: UiLayoutOption[] = [
  {
    id: "classic",
    name: "Base Original (Liquid Glass)",
    shortName: "Base",
    badge: "BASE UI",
    description:
      "Conserva la interfaz original de CipherGenX intacta con todos sus temas y controles clásicos.",
    highlights: ["Diseño original", "Sin cambios", "Todos los temas"],
  },
  {
    id: "vault-pro",
    name: "Bitwarden Pro",
    shortName: "Bitwarden Pro",
    badge: "CLARO & PRÁCTICO",
    description:
      "Panel limpio estilo Bitwarden: tarjeta principal clara con botones grandes lado a lado de Copiar y Regenerar.",
    highlights: ["Estilo Bitwarden", "Copiar/Regenerar", "Alta legibilidad"],
  },
  {
    id: "touch-bento",
    name: "Touch Pro (Bento XL)",
    shortName: "Touch XL",
    badge: "BOTONES GRANDES",
    description:
      "Botones táctiles XL de 54px+, grilla Bento 2x3 de perfiles rápidos y sliders gruesos ideales para una mano.",
    highlights: ["Botones XL 54px+", "Grilla Bento", "Sliders gruesos"],
  },
  {
    id: "neo-studio",
    name: "Neo Studio",
    shortName: "Neo Studio",
    badge: "MODERNO & STYLISH",
    description:
      "Superficies modernas elevadas estilo Apple / Linear con controles tipo cápsula y estética limpia.",
    highlights: ["Botones pill", "Look moderno", "Superficies clean"],
  },
];

export function isValidUiLayout(value: unknown): value is UiLayoutId {
  return (
    value === "classic" ||
    value === "vault-pro" ||
    value === "touch-bento" ||
    value === "neo-studio"
  );
}

export function loadSavedUiLayout(): UiLayoutId {
  try {
    const raw = localStorage.getItem(UI_LAYOUT_STORAGE_KEY);
    if (isValidUiLayout(raw)) return raw;
  } catch {
    // ignore
  }
  return "classic";
}

export function applyUiLayout(layout: UiLayoutId): void {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-genx-layout", layout);
  }
  try {
    localStorage.setItem(UI_LAYOUT_STORAGE_KEY, layout);
  } catch {
    // ignore
  }
}
