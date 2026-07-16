import type { Shot } from "../shot-planner/types";
import type { EnvironmentProfile } from "../environment-engine/types";
import type { PropProfile } from "../prop-engine/types";
import { findPropByName } from "../prop-engine/PropLibrary";

/**
 * Fills in set-dressing when `ShotPlanner` left a shot's `propNames` thin: pulls from the
 * shot's assigned environment's own `features` list (real data, not invented) and cross-checks
 * every named prop against the real Prop Library, dropping anything unrecognized rather than
 * silently trusting free text from the model.
 */
export function dressSet(shot: Shot, environment: EnvironmentProfile | null, propLibrary: PropProfile[]): Shot {
  let propNames = shot.propNames.filter((name) => findPropByName(propLibrary, name) !== undefined);

  if (propNames.length === 0 && environment) {
    propNames = environment.features.slice(0, 2);
  }

  return { ...shot, propNames };
}

export function dressShotList(shots: Shot[], environments: EnvironmentProfile[], propLibrary: PropProfile[]): Shot[] {
  return shots.map((shot) => {
    const env = shot.environmentName ? environments.find((e) => e.name === shot.environmentName) ?? null : null;
    return dressSet(shot, env, propLibrary);
  });
}
