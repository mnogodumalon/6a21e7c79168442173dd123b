import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import type { B2bAnfrage } from '@/types/app';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  IconBuildingSkyscraper,
  IconCalendarEvent,
  IconCheck,
  IconArrowRight,
  IconArrowLeft,
  IconUsers,
  IconClock,
  IconStar,
  IconRefresh,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Anfrage' },
  { label: 'Unternehmen' },
  { label: 'Termin' },
  { label: 'Fertig' },
];

const ABRECHNUNGSMODELL_OPTIONS =
  LOOKUP_OPTIONS['unternehmens_stammdaten']?.abrechnungsmodell ?? [];

const SLOT_PRESETS = [15, 20, 25, 30];

interface CompanyFormState {
  firmenname: string;
  ansprechpartner_vorname: string;
  ansprechpartner_nachname: string;
  email: string;
  telefon: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  stadt: string;
  abrechnungsmodell: string;
}

interface TerminFormState {
  datum_startzeit: string;
  slot_dauer: number;
  interne_notizen: string;
}

function buildCompanyFormFromAnfrage(anfrage: B2bAnfrage): CompanyFormState {
  const abrechnungsartKey = anfrage.fields.abrechnungsart?.key ?? '';
  // The keys match between b2b_anfrage.abrechnungsart and unternehmens_stammdaten.abrechnungsmodell
  const matchedOption = ABRECHNUNGSMODELL_OPTIONS.find(o => o.key === abrechnungsartKey);
  return {
    firmenname: anfrage.fields.firmenname ?? '',
    ansprechpartner_vorname: anfrage.fields.ansprechpartner_vorname ?? '',
    ansprechpartner_nachname: anfrage.fields.ansprechpartner_nachname ?? '',
    email: anfrage.fields.email ?? '',
    telefon: anfrage.fields.telefon ?? '',
    strasse: anfrage.fields.strasse ?? '',
    hausnummer: anfrage.fields.hausnummer ?? '',
    plz: anfrage.fields.plz ?? '',
    stadt: anfrage.fields.stadt ?? '',
    abrechnungsmodell: matchedOption?.key ?? (ABRECHNUNGSMODELL_OPTIONS[0]?.key ?? ''),
  };
}

export default function B2bOnboardingPage() {
  const [searchParams] = useSearchParams();
  const { b2bAnfrage, loading, error, fetchAll } = useDashboardData();

  // Wizard step — initialize from URL
  const urlStep = parseInt(searchParams.get('step') ?? '1', 10);
  const [currentStep, setCurrentStep] = useState(
    urlStep >= 1 && urlStep <= 4 ? urlStep : 1
  );

  // Step 1: selected Anfrage
  const [selectedAnfrage, setSelectedAnfrage] = useState<B2bAnfrage | null>(null);

  // Step 2: company form
  const [companyForm, setCompanyForm] = useState<CompanyFormState>({
    firmenname: '',
    ansprechpartner_vorname: '',
    ansprechpartner_nachname: '',
    email: '',
    telefon: '',
    strasse: '',
    hausnummer: '',
    plz: '',
    stadt: '',
    abrechnungsmodell: ABRECHNUNGSMODELL_OPTIONS[0]?.key ?? '',
  });
  const [companySubmitting, setCompanySubmitting] = useState(false);
  const [companyError, setCompanyError] = useState<string | null>(null);
  const [newCompanyId, setNewCompanyId] = useState<string | null>(null);

  // Step 3: termin form
  const [terminForm, setTerminForm] = useState<TerminFormState>({
    datum_startzeit: '',
    slot_dauer: 20,
    interne_notizen: '',
  });
  const [terminSubmitting, setTerminSubmitting] = useState(false);
  const [terminError, setTerminError] = useState<string | null>(null);
  const [newTermin, setNewTermin] = useState<{ datum_startzeit: string; slot_dauer: number } | null>(null);

  // Deep-link: if ?anfrageId=xxx is set, pre-select that Anfrage and jump to step 2
  useEffect(() => {
    const anfrageId = searchParams.get('anfrageId');
    if (!anfrageId || loading || b2bAnfrage.length === 0) return;
    const found = b2bAnfrage.find(a => a.record_id === anfrageId);
    if (found && !selectedAnfrage) {
      setSelectedAnfrage(found);
      setCompanyForm(buildCompanyFormFromAnfrage(found));
      setCurrentStep(s => (s === 1 ? 2 : s));
    }
  }, [searchParams, b2bAnfrage, loading, selectedAnfrage]);

  const handleSelectAnfrage = useCallback((id: string) => {
    const anfrage = b2bAnfrage.find(a => a.record_id === id);
    if (!anfrage) return;
    setSelectedAnfrage(anfrage);
    setCompanyForm(buildCompanyFormFromAnfrage(anfrage));
    setCurrentStep(2);
  }, [b2bAnfrage]);

  const handleCompanySubmit = useCallback(async () => {
    if (!companyForm.firmenname.trim()) {
      setCompanyError('Firmenname ist erforderlich.');
      return;
    }
    setCompanySubmitting(true);
    setCompanyError(null);
    try {
      const result = await LivingAppsService.createUnternehmensStammdatenEntry({
        firmenname: companyForm.firmenname,
        ansprechpartner_vorname: companyForm.ansprechpartner_vorname || undefined,
        ansprechpartner_nachname: companyForm.ansprechpartner_nachname || undefined,
        email: companyForm.email || undefined,
        telefon: companyForm.telefon || undefined,
        strasse: companyForm.strasse || undefined,
        hausnummer: companyForm.hausnummer || undefined,
        plz: companyForm.plz || undefined,
        stadt: companyForm.stadt || undefined,
        abrechnungsmodell: companyForm.abrechnungsmodell || undefined,
      });
      // API returns object keyed by record_id
      const entries = Object.entries(result as Record<string, unknown>);
      const recordId = entries[0]?.[0] ?? null;
      setNewCompanyId(recordId);
      await fetchAll();
      setCurrentStep(3);
    } catch (err) {
      setCompanyError(err instanceof Error ? err.message : 'Fehler beim Anlegen des Unternehmens.');
    } finally {
      setCompanySubmitting(false);
    }
  }, [companyForm, fetchAll]);

  const handleTerminSubmit = useCallback(async () => {
    if (!terminForm.datum_startzeit) {
      setTerminError('Bitte wähle einen Starttermin.');
      return;
    }
    if (!newCompanyId) {
      setTerminError('Kein Unternehmen gefunden. Bitte gehe zurück zu Schritt 2.');
      return;
    }
    setTerminSubmitting(true);
    setTerminError(null);
    try {
      await LivingAppsService.createMassageTermineEntry({
        datum_startzeit: terminForm.datum_startzeit.slice(0, 16),
        slot_dauer: terminForm.slot_dauer,
        interne_notizen: terminForm.interne_notizen || undefined,
        unternehmen: createRecordUrl(APP_IDS.UNTERNEHMENS_STAMMDATEN, newCompanyId),
      });
      setNewTermin({ datum_startzeit: terminForm.datum_startzeit, slot_dauer: terminForm.slot_dauer });
      await fetchAll();
      setCurrentStep(4);
    } catch (err) {
      setTerminError(err instanceof Error ? err.message : 'Fehler beim Anlegen des Termins.');
    } finally {
      setTerminSubmitting(false);
    }
  }, [terminForm, newCompanyId, fetchAll]);

  const handleReset = useCallback(() => {
    setSelectedAnfrage(null);
    setCompanyForm({
      firmenname: '',
      ansprechpartner_vorname: '',
      ansprechpartner_nachname: '',
      email: '',
      telefon: '',
      strasse: '',
      hausnummer: '',
      plz: '',
      stadt: '',
      abrechnungsmodell: ABRECHNUNGSMODELL_OPTIONS[0]?.key ?? '',
    });
    setCompanyError(null);
    setNewCompanyId(null);
    setTerminForm({ datum_startzeit: '', slot_dauer: 20, interne_notizen: '' });
    setTerminError(null);
    setNewTermin(null);
    setCurrentStep(1);
  }, []);

  // Compute slot estimate for step 3 live summary
  // Assume 8h working day = 480 min total available if no specific total given
  const massageDauerMinutes = (() => {
    if (!selectedAnfrage?.fields.massage_dauer?.key) return null;
    const key = selectedAnfrage.fields.massage_dauer.key;
    const match = key.match(/min_(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  })();

  const estimatedSlots = massageDauerMinutes && terminForm.slot_dauer > 0
    ? Math.floor(massageDauerMinutes * (selectedAnfrage?.fields.mitarbeiterzahl ?? 1) / terminForm.slot_dauer)
    : null;

  const formatDatetime = (val: string) => {
    if (!val) return '–';
    try {
      const d = new Date(val);
      return d.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
    } catch {
      return val;
    }
  };

  return (
    <IntentWizardShell
      title="B2B-Onboarding"
      subtitle="Von der Anfrage zum ersten Massage-Termin in einem Schritt"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ============================================================
          STEP 1 — Anfrage auswählen
      ============================================================ */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-5 overflow-hidden">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <IconBuildingSkyscraper size={18} className="text-primary" stroke={2} />
              </div>
              <div>
                <h2 className="font-semibold text-sm">Anfrage auswählen</h2>
                <p className="text-xs text-muted-foreground">Wähle die B2B-Anfrage, die du jetzt bearbeitest.</p>
              </div>
            </div>
            <EntitySelectStep
              items={b2bAnfrage.map(a => ({
                id: a.record_id,
                title: a.fields.firmenname ?? '(Kein Firmenname)',
                subtitle: [
                  [a.fields.ansprechpartner_vorname, a.fields.ansprechpartner_nachname].filter(Boolean).join(' '),
                  a.fields.email,
                ].filter(Boolean).join(' · '),
                stats: [
                  ...(a.fields.mitarbeiterzahl != null ? [{ label: 'Mitarbeiter', value: a.fields.mitarbeiterzahl }] : []),
                  ...(a.fields.massage_dauer?.label ? [{ label: 'Massage', value: a.fields.massage_dauer.label }] : []),
                ],
                icon: <IconBuildingSkyscraper size={18} className="text-primary" stroke={2} />,
              }))}
              onSelect={handleSelectAnfrage}
              searchPlaceholder="Firma oder Ansprechpartner suchen..."
              emptyIcon={<IconBuildingSkyscraper size={32} />}
              emptyText="Keine offenen B2B-Anfragen gefunden."
            />
          </div>
        </div>
      )}

      {/* ============================================================
          STEP 2 — Unternehmen anlegen
      ============================================================ */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Form */}
            <div className="lg:col-span-2 rounded-2xl border bg-card p-5 overflow-hidden space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <IconBuildingSkyscraper size={18} className="text-primary" stroke={2} />
                </div>
                <div>
                  <h2 className="font-semibold text-sm">Unternehmensdaten prüfen &amp; bestätigen</h2>
                  <p className="text-xs text-muted-foreground">Aus der Anfrage vorausgefüllt — bitte prüfen und ggf. anpassen.</p>
                </div>
              </div>

              {/* Firmenname */}
              <div className="space-y-1.5">
                <Label htmlFor="firmenname" className="text-xs font-medium">
                  Firmenname <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="firmenname"
                  value={companyForm.firmenname}
                  onChange={e => setCompanyForm(f => ({ ...f, firmenname: e.target.value }))}
                  placeholder="z. B. Muster GmbH"
                  className="w-full"
                />
              </div>

              {/* Ansprechpartner */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ap_vorname" className="text-xs font-medium">Vorname Ansprechpartner</Label>
                  <Input
                    id="ap_vorname"
                    value={companyForm.ansprechpartner_vorname}
                    onChange={e => setCompanyForm(f => ({ ...f, ansprechpartner_vorname: e.target.value }))}
                    placeholder="Vorname"
                    className="w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ap_nachname" className="text-xs font-medium">Nachname Ansprechpartner</Label>
                  <Input
                    id="ap_nachname"
                    value={companyForm.ansprechpartner_nachname}
                    onChange={e => setCompanyForm(f => ({ ...f, ansprechpartner_nachname: e.target.value }))}
                    placeholder="Nachname"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Kontakt */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-medium">E-Mail</Label>
                  <Input
                    id="email"
                    type="email"
                    value={companyForm.email}
                    onChange={e => setCompanyForm(f => ({ ...f, email: e.target.value }))}
                    placeholder="kontakt@firma.de"
                    className="w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="telefon" className="text-xs font-medium">Telefon</Label>
                  <Input
                    id="telefon"
                    type="tel"
                    value={companyForm.telefon}
                    onChange={e => setCompanyForm(f => ({ ...f, telefon: e.target.value }))}
                    placeholder="+49 ..."
                    className="w-full"
                  />
                </div>
              </div>

              {/* Adresse */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="strasse" className="text-xs font-medium">Straße</Label>
                  <Input
                    id="strasse"
                    value={companyForm.strasse}
                    onChange={e => setCompanyForm(f => ({ ...f, strasse: e.target.value }))}
                    placeholder="Musterstraße"
                    className="w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="hausnummer" className="text-xs font-medium">Nr.</Label>
                  <Input
                    id="hausnummer"
                    value={companyForm.hausnummer}
                    onChange={e => setCompanyForm(f => ({ ...f, hausnummer: e.target.value }))}
                    placeholder="12a"
                    className="w-full"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="plz" className="text-xs font-medium">PLZ</Label>
                  <Input
                    id="plz"
                    value={companyForm.plz}
                    onChange={e => setCompanyForm(f => ({ ...f, plz: e.target.value }))}
                    placeholder="12345"
                    className="w-full"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="stadt" className="text-xs font-medium">Stadt</Label>
                  <Input
                    id="stadt"
                    value={companyForm.stadt}
                    onChange={e => setCompanyForm(f => ({ ...f, stadt: e.target.value }))}
                    placeholder="Berlin"
                    className="w-full"
                  />
                </div>
              </div>

              {/* Abrechnungsmodell */}
              <div className="space-y-2">
                <Label className="text-xs font-medium">Abrechnungsmodell</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ABRECHNUNGSMODELL_OPTIONS.map(opt => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setCompanyForm(f => ({ ...f, abrechnungsmodell: opt.key }))}
                      className={`p-3 rounded-xl border text-left transition-colors text-sm ${
                        companyForm.abrechnungsmodell === opt.key
                          ? 'border-primary bg-primary/5 text-primary font-medium'
                          : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          companyForm.abrechnungsmodell === opt.key
                            ? 'border-primary bg-primary'
                            : 'border-muted-foreground'
                        }`}>
                          {companyForm.abrechnungsmodell === opt.key && (
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <span className="leading-tight">{opt.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {companyError && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{companyError}</p>
              )}
            </div>

            {/* Live Summary */}
            <div className="rounded-2xl border bg-card p-5 overflow-hidden space-y-4 h-fit">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <IconCheck size={16} className="text-green-600" stroke={2.5} />
                Vorschau
              </h3>
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Wird angelegt</p>
                <p className="font-semibold text-base truncate">
                  {companyForm.firmenname || <span className="text-muted-foreground italic">Firmenname fehlt</span>}
                </p>
                {(companyForm.ansprechpartner_vorname || companyForm.ansprechpartner_nachname) && (
                  <p className="text-sm text-muted-foreground truncate">
                    {[companyForm.ansprechpartner_vorname, companyForm.ansprechpartner_nachname].filter(Boolean).join(' ')}
                  </p>
                )}
                {companyForm.email && (
                  <p className="text-sm text-muted-foreground truncate">{companyForm.email}</p>
                )}
                {(companyForm.strasse || companyForm.stadt) && (
                  <p className="text-sm text-muted-foreground truncate">
                    {[
                      [companyForm.strasse, companyForm.hausnummer].filter(Boolean).join(' '),
                      [companyForm.plz, companyForm.stadt].filter(Boolean).join(' '),
                    ].filter(Boolean).join(', ')}
                  </p>
                )}
                {companyForm.abrechnungsmodell && (
                  <div className="pt-1">
                    <StatusBadge
                      statusKey="aktiv"
                      label={ABRECHNUNGSMODELL_OPTIONS.find(o => o.key === companyForm.abrechnungsmodell)?.label ?? companyForm.abrechnungsmodell}
                    />
                  </div>
                )}
              </div>
              {selectedAnfrage?.fields.mitarbeiterzahl != null && (
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-xs text-muted-foreground">Mitarbeiteranzahl laut Anfrage</p>
                  <p className="font-bold text-lg">{selectedAnfrage.fields.mitarbeiterzahl}</p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(1)}
              className="gap-2"
            >
              <IconArrowLeft size={16} stroke={2} />
              Zurück
            </Button>
            <Button
              onClick={handleCompanySubmit}
              disabled={companySubmitting || !companyForm.firmenname.trim()}
              className="gap-2 flex-1 sm:flex-none"
            >
              {companySubmitting ? 'Wird angelegt...' : 'Unternehmen anlegen'}
              {!companySubmitting && <IconArrowRight size={16} stroke={2} />}
            </Button>
          </div>
        </div>
      )}

      {/* ============================================================
          STEP 3 — Termin einplanen
      ============================================================ */}
      {currentStep === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Form */}
            <div className="lg:col-span-2 rounded-2xl border bg-card p-5 overflow-hidden space-y-5">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <IconCalendarEvent size={18} className="text-primary" stroke={2} />
                </div>
                <div>
                  <h2 className="font-semibold text-sm">Massage-Termin einplanen</h2>
                  <p className="text-xs text-muted-foreground">Wann soll der erste Termin bei {companyForm.firmenname} stattfinden?</p>
                </div>
              </div>

              {/* Datum & Startzeit */}
              <div className="space-y-1.5">
                <Label htmlFor="datum_startzeit" className="text-xs font-medium">
                  Datum &amp; Startzeit <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="datum_startzeit"
                  type="datetime-local"
                  value={terminForm.datum_startzeit}
                  onChange={e => setTerminForm(f => ({ ...f, datum_startzeit: e.target.value }))}
                  className="w-full"
                />
              </div>

              {/* Slot-Dauer */}
              <div className="space-y-2">
                <Label className="text-xs font-medium">Minuten pro Slot</Label>
                <div className="flex gap-2 flex-wrap">
                  {SLOT_PRESETS.map(min => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setTerminForm(f => ({ ...f, slot_dauer: min }))}
                      className={`px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${
                        terminForm.slot_dauer === min
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent'
                      }`}
                    >
                      {min} min
                    </button>
                  ))}
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={5}
                      max={120}
                      step={5}
                      value={terminForm.slot_dauer}
                      onChange={e => setTerminForm(f => ({ ...f, slot_dauer: parseInt(e.target.value, 10) || 20 }))}
                      className="w-20"
                      placeholder="min"
                    />
                    <span className="text-xs text-muted-foreground">eigener Wert</span>
                  </div>
                </div>
              </div>

              {/* Interne Notizen */}
              <div className="space-y-1.5">
                <Label htmlFor="notizen" className="text-xs font-medium">Interne Notizen</Label>
                <textarea
                  id="notizen"
                  value={terminForm.interne_notizen}
                  onChange={e => setTerminForm(f => ({ ...f, interne_notizen: e.target.value }))}
                  placeholder="z. B. Anfahrtshinweise, Raumkonfiguration, besondere Wünsche..."
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
                />
              </div>

              {terminError && (
                <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{terminError}</p>
              )}
            </div>

            {/* Live Summary */}
            <div className="rounded-2xl border bg-card p-5 overflow-hidden space-y-4 h-fit">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <IconCalendarEvent size={16} className="text-primary" stroke={2} />
                Zusammenfassung
              </h3>
              <div className="rounded-xl bg-green-50 border border-green-200 p-3 space-y-1">
                <p className="text-xs text-green-700 font-medium">Unternehmen angelegt</p>
                <p className="font-semibold text-sm truncate">{companyForm.firmenname}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <IconClock size={14} className="text-muted-foreground shrink-0" stroke={2} />
                  <span className="text-xs text-muted-foreground">Slot-Dauer</span>
                  <span className="text-xs font-semibold ml-auto">{terminForm.slot_dauer} min</span>
                </div>
                {terminForm.datum_startzeit && (
                  <div className="flex items-center gap-2">
                    <IconCalendarEvent size={14} className="text-muted-foreground shrink-0" stroke={2} />
                    <span className="text-xs text-muted-foreground">Start</span>
                    <span className="text-xs font-semibold ml-auto">{formatDatetime(terminForm.datum_startzeit)}</span>
                  </div>
                )}
              </div>

              {estimatedSlots != null && (
                <div className="rounded-xl bg-secondary p-3 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <IconUsers size={14} className="text-muted-foreground" stroke={2} />
                    <p className="text-xs text-muted-foreground">Schätzung</p>
                  </div>
                  <p className="font-bold text-lg">~{estimatedSlots}</p>
                  <p className="text-xs text-muted-foreground">Mitarbeiter können gebucht werden</p>
                </div>
              )}

              {selectedAnfrage?.fields.massage_dauer && (
                <div className="text-xs text-muted-foreground">
                  Gewünschte Massage-Dauer laut Anfrage:{' '}
                  <span className="font-medium text-foreground">{selectedAnfrage.fields.massage_dauer.label}</span>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(2)}
              className="gap-2"
            >
              <IconArrowLeft size={16} stroke={2} />
              Zurück
            </Button>
            <Button
              onClick={handleTerminSubmit}
              disabled={terminSubmitting || !terminForm.datum_startzeit}
              className="gap-2 flex-1 sm:flex-none"
            >
              {terminSubmitting ? 'Wird angelegt...' : 'Termin anlegen'}
              {!terminSubmitting && <IconArrowRight size={16} stroke={2} />}
            </Button>
          </div>
        </div>
      )}

      {/* ============================================================
          STEP 4 — Zusammenfassung
      ============================================================ */}
      {currentStep === 4 && (
        <div className="space-y-4">
          {/* Success Header */}
          <div className="rounded-2xl border bg-card p-6 overflow-hidden text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center mx-auto">
              <IconCheck size={28} className="text-green-600" stroke={2.5} />
            </div>
            <h2 className="font-bold text-lg">Onboarding abgeschlossen!</h2>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Das Unternehmen wurde angelegt und der erste Massage-Termin ist eingetragen.
            </p>
          </div>

          {/* Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Company */}
            <div className="rounded-2xl border bg-card p-5 overflow-hidden space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
                  <IconBuildingSkyscraper size={16} className="text-green-600" stroke={2} />
                </div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Unternehmen angelegt</p>
              </div>
              <p className="font-semibold text-base truncate">{companyForm.firmenname}</p>
              {(companyForm.ansprechpartner_vorname || companyForm.ansprechpartner_nachname) && (
                <p className="text-sm text-muted-foreground truncate">
                  {[companyForm.ansprechpartner_vorname, companyForm.ansprechpartner_nachname].filter(Boolean).join(' ')}
                </p>
              )}
              {companyForm.email && (
                <p className="text-sm text-muted-foreground truncate">{companyForm.email}</p>
              )}
              {(companyForm.strasse || companyForm.stadt) && (
                <p className="text-sm text-muted-foreground">
                  {[
                    [companyForm.strasse, companyForm.hausnummer].filter(Boolean).join(' '),
                    [companyForm.plz, companyForm.stadt].filter(Boolean).join(' '),
                  ].filter(Boolean).join(', ')}
                </p>
              )}
              {companyForm.abrechnungsmodell && (
                <StatusBadge
                  statusKey="aktiv"
                  label={ABRECHNUNGSMODELL_OPTIONS.find(o => o.key === companyForm.abrechnungsmodell)?.label ?? companyForm.abrechnungsmodell}
                />
              )}
            </div>

            {/* Termin */}
            <div className="rounded-2xl border bg-card p-5 overflow-hidden space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
                  <IconCalendarEvent size={16} className="text-blue-600" stroke={2} />
                </div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Termin eingetragen</p>
              </div>
              {newTermin && (
                <>
                  <p className="font-semibold text-base">{formatDatetime(newTermin.datum_startzeit)}</p>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <IconClock size={14} stroke={2} />
                    <span>{newTermin.slot_dauer} Minuten pro Slot</span>
                  </div>
                  {estimatedSlots != null && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <IconUsers size={14} stroke={2} />
                      <span>~{estimatedSlots} Mitarbeiter möglich</span>
                    </div>
                  )}
                </>
              )}
              <StatusBadge statusKey="angefragt" label="Neu eingetragen" />
            </div>
          </div>

          {/* Actions */}
          <div className="rounded-2xl border bg-card p-5 overflow-hidden">
            <div className="flex items-center gap-2 mb-4">
              <IconStar size={16} className="text-primary" stroke={2} />
              <h3 className="font-semibold text-sm">Wie möchtest du weitermachen?</h3>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleReset}
                variant="outline"
                className="gap-2 flex-1"
              >
                <IconRefresh size={16} stroke={2} />
                Neue Anfrage bearbeiten
              </Button>
              <a href="#/" className="flex-1">
                <Button variant="default" className="w-full gap-2">
                  <IconCheck size={16} stroke={2} />
                  Zurück zum Dashboard
                </Button>
              </a>
            </div>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
