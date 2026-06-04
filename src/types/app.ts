// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface UnternehmensStammdaten {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    firmenname?: string;
    ansprechpartner_vorname?: string;
    ansprechpartner_nachname?: string;
    email?: string;
    telefon?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    stadt?: string;
    abrechnungsmodell?: LookupValue;
  };
}

export interface B2bAnfrage {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    ruhiger_raum?: boolean;
    parkplatz_vorhanden?: boolean;
    abrechnungsart?: LookupValue;
    anmerkungen?: string;
    firmenname?: string;
    ansprechpartner_vorname?: string;
    ansprechpartner_nachname?: string;
    email?: string;
    telefon?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    stadt?: string;
    wunschdatum?: string; // Format: YYYY-MM-DD oder ISO String
    mitarbeiterzahl?: number;
    massage_dauer?: LookupValue;
  };
}

export interface MassageTermine {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    datum_startzeit?: string; // Format: YYYY-MM-DD oder ISO String
    endzeit?: string;
    slot_dauer?: number;
    interne_notizen?: string;
    unternehmen?: string; // applookup -> URL zu 'UnternehmensStammdaten' Record
  };
}

export interface MitarbeiterBuchung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    event?: string; // applookup -> URL zu 'MassageTermine' Record
    mitarbeiter_vorname?: string;
    mitarbeiter_nachname?: string;
    abteilung?: string;
    zeitslot?: string;
    haftungsausschluss?: boolean;
  };
}

export const APP_IDS = {
  UNTERNEHMENS_STAMMDATEN: '6a21e7a2aada58753a2f489c',
  B2B_ANFRAGE: '6a21e7aaaf90ef0c932dd877',
  MASSAGE_TERMINE: '6a21e7ab62b2a033241a98e5',
  MITARBEITER_BUCHUNG: '6a21e7ac07b8b4064ff0aaee',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'unternehmens_stammdaten': {
    abrechnungsmodell: [{ key: "firma_voll", label: "100 % Firma" }, { key: "bezuschusst", label: "Bezuschusst (Firma & Mitarbeiter)" }, { key: "mitarbeiter_voll", label: "100 % Mitarbeiter" }],
  },
  'b2b_anfrage': {
    abrechnungsart: [{ key: "firma_voll", label: "100 % Firma" }, { key: "bezuschusst", label: "Bezuschusst (Firma & Mitarbeiter)" }, { key: "mitarbeiter_voll", label: "100 % Mitarbeiter" }],
    massage_dauer: [{ key: "min_15", label: "15 Minuten" }, { key: "min_20", label: "20 Minuten" }, { key: "min_25", label: "25 Minuten" }, { key: "min_30", label: "30 Minuten" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'unternehmens_stammdaten': {
    'firmenname': 'string/text',
    'ansprechpartner_vorname': 'string/text',
    'ansprechpartner_nachname': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'stadt': 'string/text',
    'abrechnungsmodell': 'lookup/radio',
  },
  'b2b_anfrage': {
    'ruhiger_raum': 'bool',
    'parkplatz_vorhanden': 'bool',
    'abrechnungsart': 'lookup/radio',
    'anmerkungen': 'string/textarea',
    'firmenname': 'string/text',
    'ansprechpartner_vorname': 'string/text',
    'ansprechpartner_nachname': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'stadt': 'string/text',
    'wunschdatum': 'date/date',
    'mitarbeiterzahl': 'number',
    'massage_dauer': 'lookup/radio',
  },
  'massage_termine': {
    'datum_startzeit': 'date/datetimeminute',
    'endzeit': 'string/text',
    'slot_dauer': 'number',
    'interne_notizen': 'string/textarea',
    'unternehmen': 'applookup/select',
  },
  'mitarbeiter_buchung': {
    'event': 'applookup/select',
    'mitarbeiter_vorname': 'string/text',
    'mitarbeiter_nachname': 'string/text',
    'abteilung': 'string/text',
    'zeitslot': 'string/text',
    'haftungsausschluss': 'bool',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateUnternehmensStammdaten = StripLookup<UnternehmensStammdaten['fields']>;
export type CreateB2bAnfrage = StripLookup<B2bAnfrage['fields']>;
export type CreateMassageTermine = StripLookup<MassageTermine['fields']>;
export type CreateMitarbeiterBuchung = StripLookup<MitarbeiterBuchung['fields']>;