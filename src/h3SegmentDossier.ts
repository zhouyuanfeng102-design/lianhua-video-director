import { characterDossierFormForRequest } from './characterDossierPolicy';
import type { readH3DeliveryEnvelope } from './h3IdentityBindings';
import type { Character } from './types';

type H3Delivery = ReturnType<typeof readH3DeliveryEnvelope>;

/** Use established appearance for the explicitly participating visual cast. */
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
  const performanceEntries = [...(performance.characters || [])];
  let changed = false;

  for (const character of characters) {
    if (!visibleIds.has(character.id)) continue;
    const personIndex = performanceEntries.findIndex(({ characterId }) => characterId === character.id);
    const person = performanceEntries[personIndex];
    if (person?.presence === 'offscreen') continue;

    const source = characterDossierFormForRequest({
      race: character.race, gender: character.gender, age: character.apparentAge,
      appearance: character.appearance, outfit: character.outfit,
    }, character.dossier);
    const description = [...new Set([
      source.race, source.gender, source.age, source.appearance, source.outfit,
    ].map((value) => value?.trim().replace(/[。．.]+$/u, '')).filter(Boolean))].join('。') || person?.visualDescription;
    if (description && person?.visualDescription !== description) {
      const entry = {
        ...person, characterId: character.id, name: person?.name || character.name,
        presence: 'visible' as const, visualDescription: description,
      };
      if (person) performanceEntries[personIndex] = entry;
      else performanceEntries.push(entry);
      changed = true;
    }

    if (!identityEntries.some(({ characterId }) => characterId === character.id)) {
      identityEntries.push({ characterId: character.id, name: character.name, referenceAnchor: '' });
      changed = true;
    }
  }

  return changed ? {
    ...delivery,
    identityBindings: {
      ...bindings, characters: identityEntries,
      performance: { ...performance, characters: performanceEntries },
    },
  } : delivery;
};
