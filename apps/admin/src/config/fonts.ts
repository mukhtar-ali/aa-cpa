/**
 * List of available font names (visit the url `/user/appearance`).
 * This array is used to generate dynamic font classes (e.g., `font-almarai`, `font-system`).
 * Fonts are self-hosted in `src/assets/fonts` and declared via `@font-face` in `src/styles/theme.css`.
 *
 * How to add a new font (Tailwind v4+):
 * 1. Add the font name here.
 * 2. Place the self-hosted `.woff2` files in `src/assets/fonts` and add `@font-face` rules in `src/styles/theme.css`.
 * 3. Add the new font family variable to `@theme inline` in `src/styles/theme.css`, e.g.:
 *   @theme inline {
 *     --font-almarai: 'Almarai', system-ui, sans-serif;
 *   }
 */
export const fonts = ['almarai', 'system'] as const
