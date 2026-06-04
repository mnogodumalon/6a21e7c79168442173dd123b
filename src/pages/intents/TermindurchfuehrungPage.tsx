import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, parseISO, addMinutes } from 'date-fns';
import { de } from 'date-fns/locale';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  IconCalendarEvent,
  IconPlus,
  IconTrash,
  IconCheck,
  IconUsers,
  IconArrowLeft,
  IconArrowRight,
  IconClockHour4,
  IconBuilding,
  IconRefresh,
  IconSortAscending,
} from '@tabler/icons-react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { MassageTermine, MitarbeiterBuchung } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';

// ─── Types ────────────────────────────────────────────────────────────────────

interface EmployeeRow {
  id: string;
  mitarbeiter_vorname: string;
  mitarbeiter_nachname: string;
  abteilung: string;
  zeitslot: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTerminDate(dateStr: string | undefined): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'EEEE, dd. MMMM yyyy, HH:mm', { locale: de }) + ' Uhr';
  } catch {
    return dateStr;
  }
}

function formatTerminShort(dateStr: string | undefined): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'dd.MM.yyyy HH:mm', { locale: de });
  } catch {
    return dateStr;
  }
}

function generateSlotSuggestions(startzeit: string | undefined, slotDauer: number | undefined, count = 12): string[] {
  if (!startzeit || !slotDauer) return [];
  try {
    const base = parseISO(startzeit);
    return Array.from({ length: count }, (_, i) => {
      const slotStart = addMinutes(base, i * slotDauer);
      const slotEnd = addMinutes(slotStart, slotDauer);
      return `${format(slotStart, 'HH:mm')} – ${format(slotEnd, 'HH:mm')}`;
    });
  } catch {
    return [];
  }
}

function newRow(zeitslot = ''): EmployeeRow {
  return {
    id: Math.random().toString(36).slice(2),
    mitarbeiter_vorname: '',
    mitarbeiter_nachname: '',
    abteilung: '',
    zeitslot,
  };
}

// ─── Toast ────────────────────────────────────────────────────────────────────

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-primary text-primary-foreground px-4 py-3 rounded-xl shadow-lg text-sm font-medium">
      <IconCheck size={16} stroke={2.5} />
      {message}
    </div>
  );
}

// ─── Step 1: Termin auswählen ──────────────────────────────────────────────────

interface Step1Props {
  termine: MassageTermine[];
  unternehmensMap: Map<string, { firmenname?: string }>;
  onSelect: (id: string) => void;
}

function Step1TerminAuswaehlen({ termine, unternehmensMap, onSelect }: Step1Props) {
  const items = termine.map((t) => {
    const unternehmenId = extractRecordId(t.fields.unternehmen);
    const firma = unternehmenId ? (unternehmensMap.get(unternehmenId)?.firmenname ?? 'Unbekanntes Unternehmen') : 'Kein Unternehmen';
    return {
      id: t.record_id,
      title: formatTerminShort(t.fields.datum_startzeit),
      subtitle: firma,
      stats: t.fields.slot_dauer
        ? [{ label: 'Slot-Dauer', value: `${t.fields.slot_dauer} Min` }]
        : [],
      icon: <IconCalendarEvent size={20} className="text-primary" />,
    };
  });

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Welchen Termin möchtest du durchführen?</h2>
        <p className="text-sm text-muted-foreground">Wähle einen Massage-Termin aus, um Mitarbeiter einzutragen.</p>
      </div>
      <EntitySelectStep
        items={items}
        onSelect={onSelect}
        searchPlaceholder="Termin suchen..."
        emptyIcon={<IconCalendarEvent size={40} />}
        emptyText="Keine Massage-Termine gefunden."
      />
    </div>
  );
}

// ─── Step 2: Mitarbeiter erfassen ─────────────────────────────────────────────

interface Step2Props {
  termin: MassageTermine;
  unternehmenName: string;
  existingBuchungen: MitarbeiterBuchung[];
  onSubmit: (rows: EmployeeRow[]) => Promise<void>;
  onNext: () => void;
  onBack: () => void;
  submitting: boolean;
}

function Step2MitarbeiterErfassen({
  termin,
  unternehmenName,
  existingBuchungen,
  onSubmit,
  onNext,
  onBack,
  submitting,
}: Step2Props) {
  const slotSuggestions = useMemo(
    () => generateSlotSuggestions(termin.fields.datum_startzeit, termin.fields.slot_dauer),
    [termin.fields.datum_startzeit, termin.fields.slot_dauer]
  );

  const [rows, setRows] = useState<EmployeeRow[]>(() => [newRow(slotSuggestions[0] ?? '')]);
  const [showSlotPicker, setShowSlotPicker] = useState<string | null>(null);

  const alreadyBooked = existingBuchungen.length;

  function addRow() {
    const lastRow = rows[rows.length - 1];
    const lastSlotIndex = slotSuggestions.indexOf(lastRow?.zeitslot ?? '');
    const nextSlot = slotSuggestions[lastSlotIndex + 1] ?? slotSuggestions[0] ?? '';
    setRows((prev) => [...prev, newRow(nextSlot)]);
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function updateRow(id: string, field: keyof Omit<EmployeeRow, 'id'>, value: string) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  }

  function selectSlot(rowId: string, slot: string) {
    updateRow(rowId, 'zeitslot', slot);
    setShowSlotPicker(null);
  }

  const validRows = rows.filter(
    (r) => r.mitarbeiter_vorname.trim() && r.mitarbeiter_nachname.trim()
  );

  return (
    <div className="space-y-5">
      {/* Termin-Zusammenfassung */}
      <Card className="overflow-hidden border-primary/20 bg-primary/5">
        <CardContent className="py-4 px-5">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <IconCalendarEvent size={15} stroke={2} />
              <span className="font-medium text-foreground">{formatTerminDate(termin.fields.datum_startzeit)}</span>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <IconBuilding size={15} stroke={2} />
              <span className="font-medium text-foreground">{unternehmenName}</span>
            </span>
            {termin.fields.slot_dauer && (
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <IconClockHour4 size={15} stroke={2} />
                <span className="font-medium text-foreground">{termin.fields.slot_dauer} Min/Slot</span>
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Live-Zähler */}
      <div className="flex items-center gap-2 text-sm">
        <div className="flex items-center gap-1.5 bg-secondary rounded-lg px-3 py-2">
          <IconUsers size={15} className="text-muted-foreground" />
          <span className="text-muted-foreground">Bereits gebucht:</span>
          <span className="font-semibold text-foreground">{alreadyBooked} Mitarbeiter</span>
        </div>
      </div>

      {/* Bulk-Eingabe */}
      <div>
        <h2 className="text-base font-semibold mb-3">Mitarbeiter eintragen</h2>
        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div
              key={row.id}
              className="rounded-xl border bg-card p-4 space-y-3 overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Mitarbeiter {idx + 1}</span>
                {rows.length > 1 && (
                  <button
                    onClick={() => removeRow(row.id)}
                    className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
                    aria-label="Zeile entfernen"
                  >
                    <IconTrash size={15} stroke={2} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  placeholder="Vorname *"
                  value={row.mitarbeiter_vorname}
                  onChange={(e) => updateRow(row.id, 'mitarbeiter_vorname', e.target.value)}
                />
                <Input
                  placeholder="Nachname *"
                  value={row.mitarbeiter_nachname}
                  onChange={(e) => updateRow(row.id, 'mitarbeiter_nachname', e.target.value)}
                />
                <Input
                  placeholder="Abteilung"
                  value={row.abteilung}
                  onChange={(e) => updateRow(row.id, 'abteilung', e.target.value)}
                />
                <div className="relative">
                  <Input
                    placeholder="Zeitslot (z. B. 09:00 – 09:20)"
                    value={row.zeitslot}
                    onChange={(e) => updateRow(row.id, 'zeitslot', e.target.value)}
                    onFocus={() => slotSuggestions.length > 0 && setShowSlotPicker(row.id)}
                  />
                  {showSlotPicker === row.id && slotSuggestions.length > 0 && (
                    <div className="absolute z-20 top-full mt-1 left-0 w-full bg-card border rounded-xl shadow-lg max-h-48 overflow-y-auto">
                      {slotSuggestions.map((slot) => (
                        <button
                          key={slot}
                          onMouseDown={() => selectSlot(row.id, slot)}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors ${
                            row.zeitslot === slot ? 'bg-primary/10 text-primary font-medium' : ''
                          }`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Zeile hinzufügen */}
        <Button
          variant="outline"
          onClick={addRow}
          className="w-full mt-3 gap-2"
        >
          <IconPlus size={16} stroke={2} />
          Zeile hinzufügen
        </Button>
      </div>

      {/* Aktions-Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <IconArrowLeft size={16} stroke={2} />
          Zurück
        </Button>
        <Button
          onClick={() => onSubmit(validRows)}
          disabled={validRows.length === 0 || submitting}
          className="flex-1 gap-2"
        >
          {submitting ? (
            <>
              <IconRefresh size={16} stroke={2} className="animate-spin" />
              Wird eingetragen...
            </>
          ) : (
            <>
              <IconCheck size={16} stroke={2.5} />
              {validRows.length > 0
                ? `${validRows.length} Mitarbeiter eintragen`
                : 'Alle eintragen'}
            </>
          )}
        </Button>
        <Button variant="outline" onClick={onNext} className="gap-2">
          Übersicht anzeigen
          <IconArrowRight size={16} stroke={2} />
        </Button>
      </div>
    </div>
  );
}

// ─── Step 3: Übersicht & Abschluss ────────────────────────────────────────────

interface Step3Props {
  termin: MassageTermine;
  unternehmenName: string;
  buchungen: MitarbeiterBuchung[];
  onBack: () => void;
  onReset: () => void;
}

function Step3Uebersicht({ termin, unternehmenName, buchungen, onBack, onReset }: Step3Props) {
  const [sortAsc, setSortAsc] = useState(true);

  const sorted = useMemo(() => {
    return [...buchungen].sort((a, b) => {
      const sa = a.fields.zeitslot ?? '';
      const sb = b.fields.zeitslot ?? '';
      return sortAsc ? sa.localeCompare(sb) : sb.localeCompare(sa);
    });
  }, [buchungen, sortAsc]);

  return (
    <div className="space-y-5">
      {/* Termin-Zusammenfassung */}
      <Card className="overflow-hidden border-primary/20 bg-primary/5">
        <CardContent className="py-4 px-5">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <IconCalendarEvent size={15} stroke={2} />
              <span className="font-medium text-foreground">{formatTerminDate(termin.fields.datum_startzeit)}</span>
            </span>
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <IconBuilding size={15} stroke={2} />
              <span className="font-medium text-foreground">{unternehmenName}</span>
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Zähler */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <IconUsers size={18} className="text-primary" />
          </div>
          <div>
            <p className="text-lg font-bold leading-none">{buchungen.length}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Mitarbeiter gebucht</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSortAsc((v) => !v)}
          className="gap-1.5"
        >
          <IconSortAscending size={15} stroke={2} />
          {sortAsc ? 'Älteste zuerst' : 'Neueste zuerst'}
        </Button>
      </div>

      {/* Tabelle */}
      {buchungen.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground border rounded-xl">
          <IconUsers size={32} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">Noch keine Mitarbeiter eingetragen.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-secondary text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">Name</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Abteilung</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Zeitslot</th>
                <th className="px-4 py-3 font-medium text-muted-foreground text-center">Haftung</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((b, i) => (
                <tr
                  key={b.record_id}
                  className={`border-t transition-colors ${i % 2 === 0 ? 'bg-card' : 'bg-secondary/30'}`}
                >
                  <td className="px-4 py-3 font-medium truncate max-w-[160px]">
                    {[b.fields.mitarbeiter_vorname, b.fields.mitarbeiter_nachname]
                      .filter(Boolean)
                      .join(' ') || '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground truncate max-w-[120px]">
                    {b.fields.abteilung || '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                    {b.fields.zeitslot || '—'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {b.fields.haftungsausschluss ? (
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 text-green-700">
                        <IconCheck size={13} stroke={2.5} />
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Navigation */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <IconArrowLeft size={16} stroke={2} />
          Weitere Mitarbeiter hinzufügen
        </Button>
        <Button onClick={onReset} className="flex-1 gap-2">
          <IconCheck size={16} stroke={2.5} />
          Termin abschließen
        </Button>
      </div>
      <div className="text-center">
        <a href="#/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
          Zurück zum Dashboard
        </a>
      </div>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function TermindurchfuehrungPage() {
  const [searchParams] = useSearchParams();
  const { massageTermine, mitarbeiterBuchung, unternehmensStammdaten, loading, error, fetchAll } =
    useDashboardData();

  // All state hooks BEFORE any early returns
  const initialStep = useMemo(() => {
    const s = parseInt(searchParams.get('step') ?? '', 10);
    return s >= 1 && s <= 3 ? s : 1;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const initialTerminId = searchParams.get('terminId') ?? null;

  const [step, setStep] = useState(() => (initialTerminId ? 2 : initialStep));
  const [selectedTerminId, setSelectedTerminId] = useState<string | null>(initialTerminId);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Build a fast lookup map for Unternehmens data
  const unternehmensMap = useMemo(() => {
    const m = new Map<string, { firmenname?: string }>();
    unternehmensStammdaten.forEach((u) => m.set(u.record_id, { firmenname: u.fields.firmenname }));
    return m;
  }, [unternehmensStammdaten]);

  // Resolve the selected Termin
  const selectedTermin = useMemo(
    () => massageTermine.find((t) => t.record_id === selectedTerminId) ?? null,
    [massageTermine, selectedTerminId]
  );

  // Filter Buchungen for this Termin
  const terminBuchungen = useMemo(() => {
    if (!selectedTerminId) return [];
    return mitarbeiterBuchung.filter((b) => {
      const id = extractRecordId(b.fields.event);
      return id === selectedTerminId;
    });
  }, [mitarbeiterBuchung, selectedTerminId]);

  // Unternehmen name for the selected Termin
  const unternehmenName = useMemo(() => {
    if (!selectedTermin) return '';
    const uid = extractRecordId(selectedTermin.fields.unternehmen);
    return uid ? (unternehmensMap.get(uid)?.firmenname ?? 'Unbekanntes Unternehmen') : 'Kein Unternehmen';
  }, [selectedTermin, unternehmensMap]);

  const handleSelectTermin = useCallback(
    (id: string) => {
      setSelectedTerminId(id);
      setStep(2);
    },
    []
  );

  const handleBulkSubmit = useCallback(
    async (rows: EmployeeRow[]) => {
      if (!selectedTerminId || rows.length === 0) return;
      setSubmitting(true);
      try {
        await Promise.all(
          rows.map((row) =>
            LivingAppsService.createMitarbeiterBuchungEntry({
              event: createRecordUrl(APP_IDS.MASSAGE_TERMINE, selectedTerminId),
              mitarbeiter_vorname: row.mitarbeiter_vorname.trim(),
              mitarbeiter_nachname: row.mitarbeiter_nachname.trim(),
              abteilung: row.abteilung.trim() || undefined,
              zeitslot: row.zeitslot.trim() || undefined,
              haftungsausschluss: false,
            })
          )
        );
        await fetchAll();
        setToast(`${rows.length} Mitarbeiter erfolgreich eingetragen`);
      } finally {
        setSubmitting(false);
      }
    },
    [selectedTerminId, fetchAll]
  );

  const handleReset = useCallback(() => {
    setSelectedTerminId(null);
    setStep(1);
  }, []);

  const STEPS = [
    { label: 'Termin wählen' },
    { label: 'Mitarbeiter' },
    { label: 'Übersicht' },
  ];

  return (
    <>
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
      <IntentWizardShell
        title="Termindurchführung"
        subtitle="Mitarbeiter für einen Massage-Termin erfassen und verwalten"
        steps={STEPS}
        currentStep={step}
        onStepChange={setStep}
        loading={loading}
        error={error}
        onRetry={fetchAll}
      >
        {step === 1 && (
          <Step1TerminAuswaehlen
            termine={massageTermine}
            unternehmensMap={unternehmensMap}
            onSelect={handleSelectTermin}
          />
        )}

        {step === 2 && selectedTermin && (
          <Step2MitarbeiterErfassen
            termin={selectedTermin}
            unternehmenName={unternehmenName}
            existingBuchungen={terminBuchungen}
            onSubmit={handleBulkSubmit}
            onNext={() => setStep(3)}
            onBack={() => setStep(1)}
            submitting={submitting}
          />
        )}

        {step === 2 && !selectedTermin && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">Kein Termin ausgewählt.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setStep(1)}>
              Zurück zur Auswahl
            </Button>
          </div>
        )}

        {step === 3 && selectedTermin && (
          <Step3Uebersicht
            termin={selectedTermin}
            unternehmenName={unternehmenName}
            buchungen={terminBuchungen}
            onBack={() => setStep(2)}
            onReset={handleReset}
          />
        )}

        {step === 3 && !selectedTermin && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="text-sm">Kein Termin ausgewählt.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setStep(1)}>
              Zurück zur Auswahl
            </Button>
          </div>
        )}
      </IntentWizardShell>
    </>
  );
}
