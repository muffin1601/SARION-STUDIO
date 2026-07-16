// Real preset lists — read directly from the engines' own preset JSON files
// (Phases 1/3/5), never a hand-copied duplicate. Adding a theme/motion pack/
// director mode to the engines makes it show up here automatically.
import themes from "@engine/presets/themes.json";
import motionPacks from "@engine/presets/motionPacks.json";
import captionStyles from "@engine/presets/captionStyles.json";
import directorModes from "@engine/director/presets/directorModes.json";

export function listPresets() {
  return {
    themes: (themes as Array<{ id: string; name: string }>).map((t) => ({ id: t.id, name: t.name })),
    motionPacks: (motionPacks as Array<{ id: string; name: string; description: string }>).map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
    })),
    captionStyles: (captionStyles as Array<{ id: string; name: string }>).map((c) => ({ id: c.id, name: c.name })),
    directorModes: (directorModes as Array<{ id: string; name: string }>).map((d) => ({ id: d.id, name: d.name })),
  };
}
