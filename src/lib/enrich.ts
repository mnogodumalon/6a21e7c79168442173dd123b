import type { EnrichedMassageTermine, EnrichedMitarbeiterBuchung } from '@/types/enriched';
import type { MassageTermine, MitarbeiterBuchung, UnternehmensStammdaten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface MassageTermineMaps {
  unternehmensStammdatenMap: Map<string, UnternehmensStammdaten>;
}

export function enrichMassageTermine(
  massageTermine: MassageTermine[],
  maps: MassageTermineMaps
): EnrichedMassageTermine[] {
  return massageTermine.map(r => ({
    ...r,
    unternehmenName: resolveDisplay(r.fields.unternehmen, maps.unternehmensStammdatenMap, 'firmenname'),
  }));
}

interface MitarbeiterBuchungMaps {
  massageTermineMap: Map<string, MassageTermine>;
}

export function enrichMitarbeiterBuchung(
  mitarbeiterBuchung: MitarbeiterBuchung[],
  maps: MitarbeiterBuchungMaps
): EnrichedMitarbeiterBuchung[] {
  return mitarbeiterBuchung.map(r => ({
    ...r,
    eventName: resolveDisplay(r.fields.event, maps.massageTermineMap, 'endzeit'),
  }));
}
