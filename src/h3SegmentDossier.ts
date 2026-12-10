import type { readH3DeliveryEnvelope } from './h3IdentityBindings';
import type { Character } from './types';

type H3Delivery = ReturnType<typeof readH3DeliveryEnvelope>;

/** Keep a missing identity binding. Do not replace the writer's visual description with the dossier costume. */
export const restoreH3SegmentVisualIdentities = (
  delivery: H3Delivery,
  characters: readonly Character[],
): H3Delivery => {
  const bindings = delivery.identityBindings;
  const performance = bindings?.performance;
  if (!bindings || !performance) return delivery;

  const visibleIds = new Set(delivery.characterParticipation?.characters
    .filter(({ presence }) => presence === 'visible').map(({ characterId }) => characterId));
  for (const person of performance.characters || []) {
    if (person.presence === 'visible') visibleIds.add(person.characterId);
  }

  const identityEntries = [...bindings.characters];
  let changed = false;

  for (const character of characters) {
    if (!visibleIds.has(character.id)) continue;
    const person = (performance.characters || []).find(({ characterId }) => characterId === character.id);
    if (person?.presence === 'offscreen') continue;
    if (!identityEntries.some(({ characterId }) => characterId === character.id)) {
      identityEntries.push({ characterId: character.id, name: character.name, referenceAnchor: '' });
      changed = true;
    }
  }

  return changed ? {
    ...delivery,
    identityBindings: { ...bindings, characters: identityEntries },
  } : delivery;
};
