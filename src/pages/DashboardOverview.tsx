import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichMassageTermine } from '@/lib/enrich';
import type { EnrichedMassageTermine } from '@/types/enriched';
import type { MitarbeiterBuchung, MassageTermine } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MassageTermineDialog } from '@/components/dialogs/MassageTermineDialog';
import { MitarbeiterBuchungDialog } from '@/components/dialogs/MitarbeiterBuchungDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconCalendar, IconClock,
  IconUsers, IconBuilding, IconChevronLeft, IconChevronRight,
  IconUser, IconX, IconBriefcase, IconRun,
} from '@tabler/icons-react';
import { format, parseISO, startOfWeek, addDays, addWeeks, subWeeks, isSameDay, isToday } from 'date-fns';
import { de } from 'date-fns/locale';

const APPGROUP_ID = '6a21e7c79168442173dd123b';
const REPAIR_ENDPOINT = '/claude/build/repair';

// Stunden-Grid: 08:00–19:00
const HOUR_START = 8;
const HOUR_END = 19;
const TOTAL_HOURS = HOUR_END - HOUR_START;
const SLOT_HEIGHT = 56; // px pro Stunde

function parseMinutes(timeStr: string | undefined): number | null {
  if (!timeStr) return null;
  // Handle "YYYY-MM-DDTHH:MM" and plain "HH:MM"
  const tPart = timeStr.includes('T') ? timeStr.split('T')[1] : timeStr;
  const parts = tPart.split(':');
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

export default function DashboardOverview() {
  const {
    unternehmensStammdaten, b2bAnfrage, massageTermine, mitarbeiterBuchung,
    unternehmensStammdatenMap, massageTermineMap,
    loading, error, fetchAll,
  } = useDashboardData();

  // ---- Hooks BEFORE early returns ----
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedTermin, setSelectedTermin] = useState<EnrichedMassageTermine | null>(null);
  const [terminDialogOpen, setTerminDialogOpen] = useState(false);
  const [editingTermin, setEditingTermin] = useState<MassageTermine | null>(null);
  const [deleteTerminTarget, setDeleteTerminTarget] = useState<string | null>(null);
  const [buchungDialogOpen, setBuchungDialogOpen] = useState(false);
  const [editingBuchung, setEditingBuchung] = useState<MitarbeiterBuchung | null>(null);
  const [deleteBuchungTarget, setDeleteBuchungTarget] = useState<string | null>(null);
  const [prefillTerminId, setPrefillTerminId] = useState<string | null>(null);

  const enrichedMassageTermine = useMemo(
    () => enrichMassageTermine(massageTermine, { unternehmensStammdatenMap }),
    [massageTermine, unternehmensStammdatenMap]
  );

  const weekStart = useMemo(() => {
    const base = startOfWeek(new Date(), { weekStartsOn: 1 });
    return addWeeks(base, weekOffset);
  }, [weekOffset]);

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  // Termine pro Tag gruppiert
  const termineByDay = useMemo(() => {
    const map = new Map<string, EnrichedMassageTermine[]>();
    for (const t of enrichedMassageTermine) {
      if (!t.fields.datum_startzeit) continue;
      const dateKey = t.fields.datum_startzeit.slice(0, 10);
      const arr = map.get(dateKey) ?? [];
      arr.push(t);
      map.set(dateKey, arr);
    }
    return map;
  }, [enrichedMassageTermine]);

  // Buchungen pro Termin
  const buchungenByTermin = useMemo(() => {
    const map = new Map<string, MitarbeiterBuchung[]>();
    for (const b of mitarbeiterBuchung) {
      const id = extractRecordId(b.fields.event);
      if (!id) continue;
      const arr = map.get(id) ?? [];
      arr.push(b);
      map.set(id, arr);
    }
    return map;
  }, [mitarbeiterBuchung]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const offeneAnfragen = b2bAnfrage.length;
  const terminHeute = enrichedMassageTermine.filter(t => {
    if (!t.fields.datum_startzeit) return false;
    try { return isToday(parseISO(t.fields.datum_startzeit)); } catch { return false; }
  }).length;
  const gesamtBuchungen = mitarbeiterBuchung.length;

  const handleCreateTermin = async (fields: MassageTermine['fields']) => {
    await LivingAppsService.createMassageTermineEntry(fields);
    fetchAll();
  };

  const handleEditTermin = async (fields: MassageTermine['fields']) => {
    if (!editingTermin) return;
    await LivingAppsService.updateMassageTermineEntry(editingTermin.record_id, fields);
    fetchAll();
  };

  const handleDeleteTermin = async () => {
    if (!deleteTerminTarget) return;
    await LivingAppsService.deleteMassageTermineEntry(deleteTerminTarget);
    // Falls gelöschter Termin ausgewählt war, deselektieren
    if (selectedTermin?.record_id === deleteTerminTarget) setSelectedTermin(null);
    setDeleteTerminTarget(null);
    fetchAll();
  };

  const handleCreateBuchung = async (fields: MitarbeiterBuchung['fields']) => {
    await LivingAppsService.createMitarbeiterBuchungEntry(fields);
    fetchAll();
  };

  const handleEditBuchung = async (fields: MitarbeiterBuchung['fields']) => {
    if (!editingBuchung) return;
    await LivingAppsService.updateMitarbeiterBuchungEntry(editingBuchung.record_id, fields);
    fetchAll();
  };

  const handleDeleteBuchung = async () => {
    if (!deleteBuchungTarget) return;
    await LivingAppsService.deleteMitarbeiterBuchungEntry(deleteBuchungTarget);
    setDeleteBuchungTarget(null);
    fetchAll();
  };

  const openNewTermin = (day?: Date) => {
    setEditingTermin(null);
    // Pre-fill datum if day is provided
    if (day) {
      const dateStr = format(day, 'yyyy-MM-dd');
      setEditingTermin({ record_id: '', createdat: '', updatedat: null, fields: { datum_startzeit: `${dateStr}T09:00` } } as unknown as MassageTermine);
    }
    setTerminDialogOpen(true);
  };

  const openEditTermin = (termin: MassageTermine) => {
    setEditingTermin(termin);
    setTerminDialogOpen(true);
  };

  const openNewBuchung = (terminId?: string) => {
    setEditingBuchung(null);
    setPrefillTerminId(terminId ?? null);
    setBuchungDialogOpen(true);
  };

  const openEditBuchung = (buchung: MitarbeiterBuchung) => {
    setEditingBuchung(buchung);
    setPrefillTerminId(null);
    setBuchungDialogOpen(true);
  };

  const selectedBuchungen = selectedTermin
    ? (buchungenByTermin.get(selectedTermin.record_id) ?? [])
    : [];

  return (
    <div className="space-y-6">
      {/* Intent-Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/b2b-onboarding" className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <IconBriefcase size={20} className="text-primary" stroke={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground text-sm truncate">B2B-Onboarding</p>
            <p className="text-xs text-muted-foreground truncate">Anfrage annehmen · Unternehmen anlegen · Termin einplanen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
        <a href="#/intents/termindurchfuehrung" className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <IconRun size={20} className="text-primary" stroke={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground text-sm truncate">Termindurchführung</p>
            <p className="text-xs text-muted-foreground truncate">Mitarbeiter erfassen · Zeitslots verwalten · Termin abschließen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Wellnessmassagen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Termine planen · Buchungen verwalten</p>
        </div>
        <Button onClick={() => openNewTermin()} className="shrink-0 w-full sm:w-auto">
          <IconPlus size={16} className="mr-1.5 shrink-0" />
          Neuer Termin
        </Button>
      </div>

      {/* KPI-Karten */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Termine heute"
          value={String(terminHeute)}
          description="Geplante Massagen"
          icon={<IconCalendar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Buchungen gesamt"
          value={String(gesamtBuchungen)}
          description="Mitarbeiter angemeldet"
          icon={<IconUsers size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="B2B-Anfragen"
          value={String(offeneAnfragen)}
          description="Eingegangene Anfragen"
          icon={<IconBuilding size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Unternehmen"
          value={String(unternehmensStammdaten.length)}
          description="Kunden im System"
          icon={<IconUser size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Wochenkalender + Detail-Panel */}
      <div className="flex flex-col xl:flex-row gap-4">
        {/* Kalender */}
        <div className="flex-1 min-w-0 bg-card border border-border rounded-2xl overflow-hidden">
          {/* Kalender-Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setWeekOffset(w => w - 1)}>
                <IconChevronLeft size={16} />
              </Button>
              <span className="text-sm font-semibold text-foreground min-w-[160px] text-center">
                {format(weekStart, "'KW' w · MMMM yyyy", { locale: de })}
              </span>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setWeekOffset(w => w + 1)}>
                <IconChevronRight size={16} />
              </Button>
            </div>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => setWeekOffset(0)}>
              Heute
            </Button>
          </div>

          {/* Tages-Header */}
          <div className="grid grid-cols-8 border-b border-border text-xs">
            <div className="h-8 border-r border-border" />
            {weekDays.map((day, i) => {
              const dayKey = format(day, 'yyyy-MM-dd');
              const count = termineByDay.get(dayKey)?.length ?? 0;
              const today = isToday(day);
              return (
                <div
                  key={i}
                  className={`h-10 flex flex-col items-center justify-center border-r border-border last:border-r-0 cursor-pointer hover:bg-accent/30 transition-colors ${today ? 'bg-primary/5' : ''}`}
                  onClick={() => openNewTermin(day)}
                  title="Neuen Termin an diesem Tag anlegen"
                >
                  <span className={`font-medium ${today ? 'text-primary' : 'text-muted-foreground'}`}>
                    {format(day, 'EEE', { locale: de })}
                  </span>
                  <span className={`text-sm font-bold ${today ? 'text-primary' : 'text-foreground'}`}>
                    {format(day, 'd')}
                  </span>
                  {count > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-0.5" />
                  )}
                </div>
              );
            })}
          </div>

          {/* Zeit-Grid */}
          <div className="overflow-y-auto" style={{ maxHeight: `${SLOT_HEIGHT * 8}px` }}>
            <div className="relative grid grid-cols-8" style={{ height: `${TOTAL_HOURS * SLOT_HEIGHT}px` }}>
              {/* Stunden-Labels */}
              <div className="border-r border-border">
                {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                  <div
                    key={i}
                    className="text-xs text-muted-foreground text-right pr-2 border-b border-border/40"
                    style={{ height: `${SLOT_HEIGHT}px`, paddingTop: '4px' }}
                  >
                    {`${HOUR_START + i}:00`}
                  </div>
                ))}
              </div>

              {/* Tages-Spalten */}
              {weekDays.map((day, dayIdx) => {
                const dayKey = format(day, 'yyyy-MM-dd');
                const dayTermine = termineByDay.get(dayKey) ?? [];
                const today = isToday(day);
                return (
                  <div
                    key={dayIdx}
                    className={`relative border-r border-border last:border-r-0 ${today ? 'bg-primary/3' : ''}`}
                    style={{ height: `${TOTAL_HOURS * SLOT_HEIGHT}px` }}
                  >
                    {/* Stunden-Linien */}
                    {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                      <div
                        key={i}
                        className="absolute left-0 right-0 border-b border-border/30"
                        style={{ top: `${i * SLOT_HEIGHT}px`, height: `${SLOT_HEIGHT}px` }}
                      />
                    ))}

                    {/* Termin-Blöcke */}
                    {dayTermine.map((termin) => {
                      const startMin = parseMinutes(termin.fields.datum_startzeit);
                      const endMin = parseMinutes(termin.fields.endzeit);
                      if (startMin === null) return null;

                      const topPx = Math.max(0, (startMin - HOUR_START * 60) / 60 * SLOT_HEIGHT);
                      let heightPx = SLOT_HEIGHT; // Default 1 Stunde
                      if (endMin !== null && endMin > startMin) {
                        heightPx = Math.max(28, (endMin - startMin) / 60 * SLOT_HEIGHT);
                      } else if (termin.fields.slot_dauer) {
                        heightPx = Math.max(28, (termin.fields.slot_dauer / 60) * SLOT_HEIGHT);
                      }

                      const buchCount = buchungenByTermin.get(termin.record_id)?.length ?? 0;
                      const isSelected = selectedTermin?.record_id === termin.record_id;

                      return (
                        <div
                          key={termin.record_id}
                          className={`absolute left-0.5 right-0.5 rounded-lg px-1.5 py-1 cursor-pointer overflow-hidden transition-all border ${
                            isSelected
                              ? 'bg-primary text-primary-foreground border-primary shadow-md'
                              : 'bg-primary/10 text-primary border-primary/30 hover:bg-primary/20'
                          }`}
                          style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                          onClick={(e) => { e.stopPropagation(); setSelectedTermin(isSelected ? null : termin); }}
                        >
                          <div className="flex items-start justify-between gap-0.5 h-full">
                            <div className="min-w-0 flex-1">
                              <p className="text-[10px] font-semibold truncate leading-tight">
                                {termin.unternehmenName || 'Kein Unternehmen'}
                              </p>
                              {heightPx > 36 && (
                                <p className="text-[9px] opacity-80 truncate leading-tight">
                                  {termin.fields.datum_startzeit?.slice(11, 16)}
                                  {termin.fields.endzeit ? ` – ${termin.fields.endzeit.includes('T') ? termin.fields.endzeit.slice(11, 16) : termin.fields.endzeit}` : ''}
                                </p>
                              )}
                            </div>
                            {buchCount > 0 && (
                              <Badge
                                variant="secondary"
                                className={`text-[9px] px-1 py-0 h-4 shrink-0 font-bold ${isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : ''}`}
                              >
                                {buchCount}
                              </Badge>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Detail-Panel */}
        <div className="xl:w-80 shrink-0">
          {selectedTermin ? (
            <TerminDetail
              termin={selectedTermin}
              buchungen={selectedBuchungen}
              onClose={() => setSelectedTermin(null)}
              onEdit={() => openEditTermin(selectedTermin)}
              onDelete={() => setDeleteTerminTarget(selectedTermin.record_id)}
              onAddBuchung={() => openNewBuchung(selectedTermin.record_id)}
              onEditBuchung={openEditBuchung}
              onDeleteBuchung={(id) => setDeleteBuchungTarget(id)}
            />
          ) : (
            <div className="bg-card border border-border rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center h-full min-h-[200px]">
              <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center">
                <IconCalendar size={22} className="text-muted-foreground" stroke={1.5} />
              </div>
              <div>
                <p className="font-medium text-foreground text-sm">Termin auswählen</p>
                <p className="text-xs text-muted-foreground mt-1">Klicke auf einen Termin im Kalender, um Details und Buchungen zu sehen.</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => openNewTermin()}>
                <IconPlus size={14} className="mr-1" />
                Neuer Termin
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Nächste Termine Liste (kompakt) */}
      <UpcomingTermine
        termine={enrichedMassageTermine}
        buchungenByTermin={buchungenByTermin}
        onSelect={setSelectedTermin}
        selectedId={selectedTermin?.record_id}
        onEdit={openEditTermin}
        onDelete={(id) => setDeleteTerminTarget(id)}
      />

      {/* Dialoge */}
      <MassageTermineDialog
        open={terminDialogOpen}
        onClose={() => { setTerminDialogOpen(false); setEditingTermin(null); }}
        onSubmit={editingTermin?.record_id ? handleEditTermin : handleCreateTermin}
        defaultValues={editingTermin?.record_id ? editingTermin.fields : (editingTermin?.fields?.datum_startzeit ? editingTermin.fields : undefined)}
        recordId={editingTermin?.record_id || undefined}
        unternehmensStammdatenList={unternehmensStammdaten}
        enablePhotoScan={AI_PHOTO_SCAN['MassageTermine']}
        enablePhotoLocation={AI_PHOTO_LOCATION['MassageTermine']}
      />

      <MitarbeiterBuchungDialog
        open={buchungDialogOpen}
        onClose={() => { setBuchungDialogOpen(false); setEditingBuchung(null); setPrefillTerminId(null); }}
        onSubmit={editingBuchung ? handleEditBuchung : handleCreateBuchung}
        defaultValues={
          editingBuchung
            ? editingBuchung.fields
            : prefillTerminId
            ? { event: createRecordUrl(APP_IDS.MASSAGE_TERMINE, prefillTerminId) }
            : undefined
        }
        recordId={editingBuchung?.record_id || undefined}
        massageTermineList={massageTermine}
        enablePhotoScan={AI_PHOTO_SCAN['MitarbeiterBuchung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['MitarbeiterBuchung']}
      />

      <ConfirmDialog
        open={!!deleteTerminTarget}
        title="Termin löschen"
        description="Dieser Termin und alle zugehörigen Daten werden unwiderruflich gelöscht."
        onConfirm={handleDeleteTermin}
        onClose={() => setDeleteTerminTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteBuchungTarget}
        title="Buchung löschen"
        description="Diese Mitarbeiter-Buchung wird unwiderruflich gelöscht."
        onConfirm={handleDeleteBuchung}
        onClose={() => setDeleteBuchungTarget(null)}
      />
    </div>
  );
}

// ---- Termin-Detail-Panel ----

interface TerminDetailProps {
  termin: EnrichedMassageTermine;
  buchungen: MitarbeiterBuchung[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddBuchung: () => void;
  onEditBuchung: (b: MitarbeiterBuchung) => void;
  onDeleteBuchung: (id: string) => void;
}

function TerminDetail({ termin, buchungen, onClose, onEdit, onDelete, onAddBuchung, onEditBuchung, onDeleteBuchung }: TerminDetailProps) {
  const startStr = termin.fields.datum_startzeit;
  const endStr = termin.fields.endzeit;
  const dateLabel = startStr ? formatDate(startStr) : '—';
  const startTime = startStr?.slice(11, 16) ?? '—';
  const endTime = endStr
    ? (endStr.includes('T') ? endStr.slice(11, 16) : endStr)
    : '—';

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="flex items-start justify-between px-4 pt-4 pb-3 border-b border-border">
        <div className="min-w-0">
          <p className="font-semibold text-foreground truncate">
            {termin.unternehmenName || 'Kein Unternehmen'}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
            <IconCalendar size={12} className="shrink-0" />
            {dateLabel}
          </p>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-accent transition-colors text-muted-foreground shrink-0 ml-2">
          <IconX size={16} />
        </button>
      </div>

      {/* Zeit & Details */}
      <div className="px-4 py-3 border-b border-border space-y-2 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <IconClock size={14} className="shrink-0" />
          <span>{startTime} – {endTime}</span>
          {termin.fields.slot_dauer && (
            <Badge variant="secondary" className="text-xs ml-auto">{termin.fields.slot_dauer} Min./Slot</Badge>
          )}
        </div>
        {termin.fields.interne_notizen && (
          <p className="text-xs text-muted-foreground bg-muted/40 rounded-lg px-3 py-2 line-clamp-3">
            {termin.fields.interne_notizen}
          </p>
        )}
      </div>

      {/* Aktionen */}
      <div className="flex gap-2 px-4 py-2 border-b border-border">
        <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={onEdit}>
          <IconPencil size={13} className="mr-1 shrink-0" /> Bearbeiten
        </Button>
        <Button variant="outline" size="sm" className="text-xs text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/5" onClick={onDelete}>
          <IconTrash size={13} className="shrink-0" />
        </Button>
      </div>

      {/* Buchungen */}
      <div className="flex-1 overflow-y-auto">
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <span className="text-xs font-semibold text-foreground">Buchungen ({buchungen.length})</span>
          <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={onAddBuchung}>
            <IconPlus size={12} className="mr-1" /> Hinzufügen
          </Button>
        </div>

        {buchungen.length === 0 ? (
          <div className="px-4 pb-4 text-center">
            <p className="text-xs text-muted-foreground">Noch keine Buchungen</p>
          </div>
        ) : (
          <div className="px-3 pb-4 space-y-1.5">
            {buchungen.map((b) => (
              <div key={b.record_id} className="flex items-center justify-between gap-2 bg-muted/30 rounded-xl px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">
                    {[b.fields.mitarbeiter_vorname, b.fields.mitarbeiter_nachname].filter(Boolean).join(' ') || '—'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {b.fields.abteilung && (
                      <span className="text-[10px] text-muted-foreground truncate">{b.fields.abteilung}</span>
                    )}
                    {b.fields.zeitslot && (
                      <span className="text-[10px] text-primary font-medium">{b.fields.zeitslot}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    className="p-1 rounded-lg hover:bg-accent transition-colors text-muted-foreground"
                    onClick={() => onEditBuchung(b)}
                    title="Buchung bearbeiten"
                  >
                    <IconPencil size={13} />
                  </button>
                  <button
                    className="p-1 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                    onClick={() => onDeleteBuchung(b.record_id)}
                    title="Buchung löschen"
                  >
                    <IconTrash size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- Nächste Termine (kompakte Liste) ----

function UpcomingTermine({
  termine,
  buchungenByTermin,
  onSelect,
  selectedId,
  onEdit,
  onDelete,
}: {
  termine: EnrichedMassageTermine[];
  buchungenByTermin: Map<string, MitarbeiterBuchung[]>;
  onSelect: (t: EnrichedMassageTermine) => void;
  selectedId?: string;
  onEdit: (t: MassageTermine) => void;
  onDelete: (id: string) => void;
}) {
  const now = new Date();
  const upcoming = termine
    .filter(t => {
      if (!t.fields.datum_startzeit) return false;
      try { return parseISO(t.fields.datum_startzeit) >= now; } catch { return false; }
    })
    .sort((a, b) => (a.fields.datum_startzeit ?? '').localeCompare(b.fields.datum_startzeit ?? ''))
    .slice(0, 5);

  if (upcoming.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold text-foreground">Nächste Termine</h2>
        <Badge variant="secondary" className="text-xs">{upcoming.length}</Badge>
      </div>
      <div className="divide-y divide-border">
        {upcoming.map((t) => {
          const buchCount = buchungenByTermin.get(t.record_id)?.length ?? 0;
          const isSelected = t.record_id === selectedId;
          return (
            <div
              key={t.record_id}
              className={`flex items-center gap-3 px-4 py-3 hover:bg-accent/30 transition-colors cursor-pointer ${isSelected ? 'bg-primary/5' : ''}`}
              onClick={() => onSelect(t)}
            >
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex flex-col items-center justify-center shrink-0">
                <span className="text-[10px] font-bold text-primary uppercase leading-none">
                  {t.fields.datum_startzeit ? format(parseISO(t.fields.datum_startzeit), 'MMM', { locale: de }) : '—'}
                </span>
                <span className="text-sm font-bold text-primary leading-none">
                  {t.fields.datum_startzeit ? format(parseISO(t.fields.datum_startzeit), 'd') : '—'}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground truncate">
                  {t.unternehmenName || 'Kein Unternehmen'}
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="text-xs text-muted-foreground">
                    {t.fields.datum_startzeit?.slice(11, 16) ?? '—'}
                    {t.fields.endzeit ? ` – ${t.fields.endzeit.includes('T') ? t.fields.endzeit.slice(11, 16) : t.fields.endzeit}` : ''}
                  </span>
                  {t.fields.slot_dauer && (
                    <span className="text-xs text-muted-foreground">{t.fields.slot_dauer} Min./Slot</span>
                  )}
                  {buchCount > 0 && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      <IconUsers size={10} className="mr-0.5 shrink-0" />{buchCount}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  className="p-1.5 rounded-lg hover:bg-accent transition-colors text-muted-foreground"
                  onClick={(e) => { e.stopPropagation(); onEdit(t); }}
                  title="Bearbeiten"
                >
                  <IconPencil size={14} />
                </button>
                <button
                  className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                  onClick={(e) => { e.stopPropagation(); onDelete(t.record_id); }}
                  title="Löschen"
                >
                  <IconTrash size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- Skeleton & Error ----

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) {
            setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          }
          if (content.startsWith('[DONE]')) {
            setRepairDone(true);
            setRepairing(false);
          }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) {
            setRepairFailed(true);
          }
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
