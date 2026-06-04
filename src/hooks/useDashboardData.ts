import { useState, useEffect, useMemo, useCallback } from 'react';
import type { UnternehmensStammdaten, B2bAnfrage, MassageTermine, MitarbeiterBuchung } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [unternehmensStammdaten, setUnternehmensStammdaten] = useState<UnternehmensStammdaten[]>([]);
  const [b2bAnfrage, setB2bAnfrage] = useState<B2bAnfrage[]>([]);
  const [massageTermine, setMassageTermine] = useState<MassageTermine[]>([]);
  const [mitarbeiterBuchung, setMitarbeiterBuchung] = useState<MitarbeiterBuchung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [unternehmensStammdatenData, b2bAnfrageData, massageTermineData, mitarbeiterBuchungData] = await Promise.all([
        LivingAppsService.getUnternehmensStammdaten(),
        LivingAppsService.getB2bAnfrage(),
        LivingAppsService.getMassageTermine(),
        LivingAppsService.getMitarbeiterBuchung(),
      ]);
      setUnternehmensStammdaten(unternehmensStammdatenData);
      setB2bAnfrage(b2bAnfrageData);
      setMassageTermine(massageTermineData);
      setMitarbeiterBuchung(mitarbeiterBuchungData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [unternehmensStammdatenData, b2bAnfrageData, massageTermineData, mitarbeiterBuchungData] = await Promise.all([
          LivingAppsService.getUnternehmensStammdaten(),
          LivingAppsService.getB2bAnfrage(),
          LivingAppsService.getMassageTermine(),
          LivingAppsService.getMitarbeiterBuchung(),
        ]);
        setUnternehmensStammdaten(unternehmensStammdatenData);
        setB2bAnfrage(b2bAnfrageData);
        setMassageTermine(massageTermineData);
        setMitarbeiterBuchung(mitarbeiterBuchungData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const unternehmensStammdatenMap = useMemo(() => {
    const m = new Map<string, UnternehmensStammdaten>();
    unternehmensStammdaten.forEach(r => m.set(r.record_id, r));
    return m;
  }, [unternehmensStammdaten]);

  const massageTermineMap = useMemo(() => {
    const m = new Map<string, MassageTermine>();
    massageTermine.forEach(r => m.set(r.record_id, r));
    return m;
  }, [massageTermine]);

  return { unternehmensStammdaten, setUnternehmensStammdaten, b2bAnfrage, setB2bAnfrage, massageTermine, setMassageTermine, mitarbeiterBuchung, setMitarbeiterBuchung, loading, error, fetchAll, unternehmensStammdatenMap, massageTermineMap };
}