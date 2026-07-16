import type { Capability, ProviderDeclaration } from "./types";
import { hasCapability } from "./CapabilityMatrix";

export function registerProvider(registry: ProviderDeclaration[], provider: ProviderDeclaration): ProviderDeclaration[] {
  if (registry.some((p) => p.id === provider.id)) {
    throw new Error(`Provider "${provider.id}" is already registered`);
  }
  return [...registry, provider];
}

export function findProvider(registry: ProviderDeclaration[], id: string): ProviderDeclaration | undefined {
  return registry.find((p) => p.id === id);
}

export function listProviders(registry: ProviderDeclaration[]): ProviderDeclaration[] {
  return registry;
}

export function findByCapability(registry: ProviderDeclaration[], capability: Capability): ProviderDeclaration[] {
  return registry.filter((p) => hasCapability(p, capability));
}

export function updateProviderHealth(registry: ProviderDeclaration[], id: string, health: ProviderDeclaration["health"]): ProviderDeclaration[] {
  return registry.map((p) => (p.id === id ? { ...p, health } : p));
}
