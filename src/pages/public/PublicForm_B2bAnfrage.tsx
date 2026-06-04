import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { DatePicker } from '@/components/DatePicker';
import { lookupKey } from '@/lib/formatters';

// Empty PROXY_BASE → relative URLs (dashboard and form-proxy share the domain).
const PROXY_BASE = '';
const APP_ID = '6a21e7aaaf90ef0c932dd877';
const SUBMIT_PATH = `/rest/apps/${APP_ID}/records`;
const ALTCHA_SCRIPT_SRC = 'https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js';

async function submitPublicForm(fields: Record<string, unknown>, captchaToken: string) {
  const res = await fetch(`${PROXY_BASE}/api${SUBMIT_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Captcha-Token': captchaToken,
    },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || 'Submission failed');
  }
  return res.json();
}


function cleanFields(fields: Record<string, unknown>): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value == null) continue;
    if (typeof value === 'object' && !Array.isArray(value) && 'key' in (value as any)) {
      cleaned[key] = (value as any).key;
    } else if (Array.isArray(value)) {
      cleaned[key] = value.map(item =>
        typeof item === 'object' && item !== null && 'key' in item ? item.key : item
      );
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export default function PublicFormB2bAnfrage() {
  const [fields, setFields] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const captchaRef = useRef<HTMLElement | null>(null);

  // Load the ALTCHA web component script once per page.
  useEffect(() => {
    if (document.querySelector(`script[src="${ALTCHA_SCRIPT_SRC}"]`)) return;
    const s = document.createElement('script');
    s.src = ALTCHA_SCRIPT_SRC;
    s.defer = true;
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    const hash = window.location.hash;
    const qIdx = hash.indexOf('?');
    if (qIdx === -1) return;
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const prefill: Record<string, any> = {};
    params.forEach((value, key) => { prefill[key] = value; });
    if (Object.keys(prefill).length) setFields(prev => ({ ...prefill, ...prev }));
  }, []);

  function readCaptchaToken(): string | null {
    const el = captchaRef.current as any;
    if (!el) return null;
    return el.value || el.getAttribute('value') || null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const token = readCaptchaToken();
    if (!token) {
      setError('Bitte warte auf die Spam-Prüfung und versuche es erneut.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitPublicForm(cleanFields(fields), token);
      setSubmitted(true);
    } catch (err: any) {
      setError(err.message || 'Etwas ist schiefgelaufen. Bitte versuche es erneut.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center space-y-4 max-w-md">
          <div className="h-16 w-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <svg className="h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold">Vielen Dank!</h2>
          <p className="text-muted-foreground">Deine Eingabe wurde erfolgreich übermittelt.</p>
          <Button variant="outline" className="mt-4" onClick={() => { setSubmitted(false); setFields({}); }}>
            Weitere Eingabe
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground">B2B-Anfrage — Formular</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 bg-card rounded-xl border border-border p-6 shadow-md">
          <div className="space-y-2">
            <Label htmlFor="ruhiger_raum">Ruhiger Raum vorhanden?</Label>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="ruhiger_raum"
                checked={!!fields.ruhiger_raum}
                onCheckedChange={(v) => setFields(f => ({ ...f, ruhiger_raum: !!v }))}
              />
              <Label htmlFor="ruhiger_raum" className="font-normal">Ruhiger Raum vorhanden?</Label>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="parkplatz_vorhanden">Parkplatz für Massagebank vorhanden?</Label>
            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="parkplatz_vorhanden"
                checked={!!fields.parkplatz_vorhanden}
                onCheckedChange={(v) => setFields(f => ({ ...f, parkplatz_vorhanden: !!v }))}
              />
              <Label htmlFor="parkplatz_vorhanden" className="font-normal">Parkplatz für Massagebank vorhanden?</Label>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="abrechnungsart">Abrechnungsart</Label>
            <div role="radiogroup" className="flex flex-wrap gap-1.5">
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.abrechnungsart) === 'firma_voll'}
                onClick={() => setFields(f => ({ ...f, abrechnungsart: (lookupKey(f.abrechnungsart) === 'firma_voll' ? undefined : 'firma_voll') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.abrechnungsart) === 'firma_voll'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                100 % Firma
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.abrechnungsart) === 'bezuschusst'}
                onClick={() => setFields(f => ({ ...f, abrechnungsart: (lookupKey(f.abrechnungsart) === 'bezuschusst' ? undefined : 'bezuschusst') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.abrechnungsart) === 'bezuschusst'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                Bezuschusst (Firma & Mitarbeiter)
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.abrechnungsart) === 'mitarbeiter_voll'}
                onClick={() => setFields(f => ({ ...f, abrechnungsart: (lookupKey(f.abrechnungsart) === 'mitarbeiter_voll' ? undefined : 'mitarbeiter_voll') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.abrechnungsart) === 'mitarbeiter_voll'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                100 % Mitarbeiter
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="anmerkungen">Weitere Anmerkungen</Label>
            <Textarea
              id="anmerkungen"
              placeholder=""
              value={fields.anmerkungen ?? ''}
              onChange={e => setFields(f => ({ ...f, anmerkungen: e.target.value }))}
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="firmenname">Firmenname</Label>
            <Input
              id="firmenname"
              placeholder=""
              value={fields.firmenname ?? ''}
              onChange={e => setFields(f => ({ ...f, firmenname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ansprechpartner_vorname">Vorname Ansprechpartner</Label>
            <Input
              id="ansprechpartner_vorname"
              placeholder=""
              value={fields.ansprechpartner_vorname ?? ''}
              onChange={e => setFields(f => ({ ...f, ansprechpartner_vorname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ansprechpartner_nachname">Nachname Ansprechpartner</Label>
            <Input
              id="ansprechpartner_nachname"
              placeholder=""
              value={fields.ansprechpartner_nachname ?? ''}
              onChange={e => setFields(f => ({ ...f, ansprechpartner_nachname: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">E-Mail</Label>
            <Input
              id="email"
              type="email"
              placeholder=""
              value={fields.email ?? ''}
              onChange={e => setFields(f => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="telefon">Telefon</Label>
            <Input
              id="telefon"
              value={fields.telefon ?? ''}
              onChange={e => setFields(f => ({ ...f, telefon: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="strasse">Straße</Label>
            <Input
              id="strasse"
              placeholder=""
              value={fields.strasse ?? ''}
              onChange={e => setFields(f => ({ ...f, strasse: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hausnummer">Hausnummer</Label>
            <Input
              id="hausnummer"
              placeholder=""
              value={fields.hausnummer ?? ''}
              onChange={e => setFields(f => ({ ...f, hausnummer: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="plz">Postleitzahl</Label>
            <Input
              id="plz"
              placeholder=""
              value={fields.plz ?? ''}
              onChange={e => setFields(f => ({ ...f, plz: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="stadt">Stadt</Label>
            <Input
              id="stadt"
              placeholder=""
              value={fields.stadt ?? ''}
              onChange={e => setFields(f => ({ ...f, stadt: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wunschdatum">Wunschdatum</Label>
            <DatePicker
              id="wunschdatum"
              placeholder=""
              mode="date"
              value={fields.wunschdatum ?? null}
              onChange={v => setFields(f => ({ ...f, wunschdatum: v ?? undefined }))}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mitarbeiterzahl">Geschätzte Anzahl Mitarbeiter</Label>
            <Input
              id="mitarbeiterzahl"
              type="number"
              step="any"
              min={0}
              placeholder=""
              value={fields.mitarbeiterzahl ?? ''}
              onChange={e => { const n = e.target.value ? Math.max(0, Number(e.target.value)) : undefined; setFields(f => ({ ...f, mitarbeiterzahl: n })); }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="massage_dauer">Gewünschte Dauer pro Massage</Label>
            <div role="radiogroup" className="flex flex-wrap gap-1.5">
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.massage_dauer) === 'min_15'}
                onClick={() => setFields(f => ({ ...f, massage_dauer: (lookupKey(f.massage_dauer) === 'min_15' ? undefined : 'min_15') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.massage_dauer) === 'min_15'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                15 Minuten
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.massage_dauer) === 'min_20'}
                onClick={() => setFields(f => ({ ...f, massage_dauer: (lookupKey(f.massage_dauer) === 'min_20' ? undefined : 'min_20') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.massage_dauer) === 'min_20'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                20 Minuten
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.massage_dauer) === 'min_25'}
                onClick={() => setFields(f => ({ ...f, massage_dauer: (lookupKey(f.massage_dauer) === 'min_25' ? undefined : 'min_25') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.massage_dauer) === 'min_25'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                25 Minuten
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lookupKey(fields.massage_dauer) === 'min_30'}
                onClick={() => setFields(f => ({ ...f, massage_dauer: (lookupKey(f.massage_dauer) === 'min_30' ? undefined : 'min_30') as any }))}
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  lookupKey(fields.massage_dauer) === 'min_30'
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-background text-foreground border-input hover:bg-accent'
                }`}
              >
                30 Minuten
              </button>
            </div>
          </div>

          <altcha-widget
            ref={captchaRef as any}
            challengeurl={`${PROXY_BASE}/api/_challenge?path=${encodeURIComponent(SUBMIT_PATH)}`}
            auto="onsubmit"
            hidefooter
          />

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 rounded-lg p-3">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Wird gesendet...' : 'Absenden'}
          </Button>
        </form>

        <p className="text-xs text-muted-foreground text-center mt-4">
          Powered by Klar
        </p>
      </div>
    </div>
  );
}
