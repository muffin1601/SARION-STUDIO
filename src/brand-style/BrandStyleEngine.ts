export interface BrandStyleInput {
  studioName: string;
  brandPrimaryColor: string;
  brandAccentColor: string;
  themeAesthetic: string; // e.g. derived from the project's real themeId
}

/**
 * Produces the short brand-style descriptor every compiled prompt should carry automatically —
 * built from the studio's real, already-configured brand settings (`StudioSettings` in
 * `web/lib/engineBridge/settings.ts`), never invented defaults.
 */
export function buildBrandStyleDescriptor(input: BrandStyleInput): string {
  return `${input.studioName} brand style — primary ${input.brandPrimaryColor}, accent ${input.brandAccentColor}, ${input.themeAesthetic}`;
}
