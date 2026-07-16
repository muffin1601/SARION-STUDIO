import type { DirectorModeId } from "../director/types";
import type { LightingStyle } from "../director-ai/LightingDirector";

export type CinematicPresetId =
  | "apple_product_launch"
  | "luxury_saas"
  | "startup_documentary"
  | "corporate_training"
  | "hollywood_trailer"
  | "technology_review"
  | "minimal_product_showcase"
  | "futuristic_ai";

export interface CinematicPreset {
  id: CinematicPresetId;
  name: string;
  directorModeId: DirectorModeId;
  lighting: LightingStyle;
  transitionStyle: "fade" | "swipe" | "push" | "zoom" | "blur" | "flash" | "glitch" | "morph" | "whip" | "cross_dissolve";
  typography: "bold_minimal" | "editorial" | "corporate_clean" | "cinematic_serif" | "tech_mono";
  motionIntensity: "subtle" | "standard" | "bold";
  audioMood: "ambient" | "corporate" | "epic" | "upbeat_tech" | "cinematic_score";
}

export const CINEMATIC_PRESETS: Record<CinematicPresetId, CinematicPreset> = {
  apple_product_launch: {
    id: "apple_product_launch", name: "Apple Product Launch", directorModeId: "apple",
    lighting: "studio", transitionStyle: "cross_dissolve", typography: "bold_minimal",
    motionIntensity: "subtle", audioMood: "ambient",
  },
  luxury_saas: {
    id: "luxury_saas", name: "Luxury SaaS", directorModeId: "luxury",
    lighting: "luxury_apple", transitionStyle: "fade", typography: "editorial",
    motionIntensity: "subtle", audioMood: "corporate",
  },
  startup_documentary: {
    id: "startup_documentary", name: "Startup Documentary", directorModeId: "sarion",
    lighting: "documentary", transitionStyle: "cross_dissolve", typography: "editorial",
    motionIntensity: "standard", audioMood: "ambient",
  },
  corporate_training: {
    id: "corporate_training", name: "Corporate Training", directorModeId: "business",
    lighting: "corporate", transitionStyle: "fade", typography: "corporate_clean",
    motionIntensity: "subtle", audioMood: "corporate",
  },
  hollywood_trailer: {
    id: "hollywood_trailer", name: "Hollywood Trailer", directorModeId: "sarion",
    lighting: "noir", transitionStyle: "flash", typography: "cinematic_serif",
    motionIntensity: "bold", audioMood: "epic",
  },
  technology_review: {
    id: "technology_review", name: "Technology Review", directorModeId: "futurepedia",
    lighting: "moody", transitionStyle: "whip", typography: "tech_mono",
    motionIntensity: "standard", audioMood: "upbeat_tech",
  },
  minimal_product_showcase: {
    id: "minimal_product_showcase", name: "Minimal Product Showcase", directorModeId: "minimal",
    lighting: "soft_window", transitionStyle: "cross_dissolve", typography: "bold_minimal",
    motionIntensity: "subtle", audioMood: "ambient",
  },
  futuristic_ai: {
    id: "futuristic_ai", name: "Futuristic AI", directorModeId: "mrwhosetheboss",
    lighting: "cyberpunk", transitionStyle: "glitch", typography: "tech_mono",
    motionIntensity: "bold", audioMood: "upbeat_tech",
  },
};

export function getCinematicPreset(id: CinematicPresetId): CinematicPreset {
  return CINEMATIC_PRESETS[id] ?? CINEMATIC_PRESETS.startup_documentary;
}

export function listCinematicPresets(): CinematicPreset[] {
  return Object.values(CINEMATIC_PRESETS);
}
