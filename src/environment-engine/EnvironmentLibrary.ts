import type { EnvironmentProfile } from "./types";

export function findEnvironmentByName(environments: EnvironmentProfile[], name: string): EnvironmentProfile | undefined {
  return environments.find((e) => e.name.toLowerCase() === name.toLowerCase());
}

export function upsertEnvironment(environments: EnvironmentProfile[], profile: EnvironmentProfile): EnvironmentProfile[] {
  const idx = environments.findIndex((e) => e.id === profile.id);
  if (idx === -1) return [...environments, profile];
  const next = [...environments];
  next[idx] = profile;
  return next;
}

export function removeEnvironment(environments: EnvironmentProfile[], id: string): EnvironmentProfile[] {
  return environments.filter((e) => e.id !== id);
}
