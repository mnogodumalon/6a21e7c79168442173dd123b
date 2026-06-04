import type { MassageTermine, MitarbeiterBuchung } from './app';

export type EnrichedMassageTermine = MassageTermine & {
  unternehmenName: string;
};

export type EnrichedMitarbeiterBuchung = MitarbeiterBuchung & {
  eventName: string;
};
