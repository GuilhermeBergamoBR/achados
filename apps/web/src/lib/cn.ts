import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge precisa conhecer os estilos de texto dos tokens (text-h1, text-caption…);
 * senão confunde "text-caption" (tamanho) com "text-text-secondary" (cor) e remove um deles.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["display", "price-large", "price", "h1", "h2", "h3", "body", "body-strong", "label", "caption", "micro"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
