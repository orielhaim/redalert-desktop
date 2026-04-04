import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, Check, Loader2, MapPin, Search, X } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { electroview } from '../lib/ipc';
import iconUrl from '../assets/logo.png';

const RED = 'oklch(0.62 0.22 25)';
const SAVE_DEBOUNCE = 500;

function CountdownSwitch({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={[
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/30',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-alert' : 'bg-white/15',
      ].join(' ')}
    >
      <span
        className={[
          'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform duration-200 ease-in-out',
          checked ? 'translate-x-5' : 'translate-x-0',
        ].join(' ')}
      />
    </button>
  );
}

export default function MainPage() {
  const [allNames, setAllNames] = useState([]);
  const [selected, setSelected] = useState([]);
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState(null); // null | 'saving' | 'saved' | 'error'
  const saveTimer = useRef(null);
  const savedTimer = useRef(null);

  const load = useCallback(async () => {
    const rpc = electroview?.rpc;
    if (!rpc) return;
    setLoading(true);
    try {
      const [namesRes, prefs] = await Promise.all([
        rpc.request.getCityNames(),
        rpc.request.getPreferences(),
      ]);
      setAllNames(Array.isArray(namesRes.names) ? namesRes.names : []);
      const n = prefs?.notifications ?? {};
      setSelected(Array.isArray(n.selectedCities) ? [...n.selectedCities] : []);
      setCountdownEnabled(n.countdownEnabled !== false);
    } catch {
      setSaveStatus('error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let cancelled = false;
    async function ensureCatalog() {
      const rpc = electroview?.rpc;
      if (!rpc) return;
      try {
        const file = await rpc.request.catalogFileExists();
        if (cancelled || file.exists) return;
        await rpc.request.syncCatalog();
        if (cancelled) return;
        const res = await rpc.request.getCityNames();
        if (!cancelled) setAllNames(Array.isArray(res.names) ? res.names : []);
      } catch { /* background, ignore */ }
    }
    void ensureCatalog();
    return () => { cancelled = true; };
  }, []);

  const persist = useCallback(async (nextSelected, nextCountdown) => {
    const rpc = electroview?.rpc;
    if (!rpc) { setSaveStatus('error'); return; }
    setSaveStatus('saving');
    try {
      const res = await rpc.request.updateNotificationPrefs({
        selectedCities: nextSelected,
        countdownEnabled: nextCountdown,
      });
      if (res.ok === false) {
        setSaveStatus('error');
      } else {
        setSaveStatus('saved');
        clearTimeout(savedTimer.current);
        savedTimer.current = setTimeout(() => setSaveStatus(null), 2000);
      }
    } catch {
      setSaveStatus('error');
    }
  }, []);

  const scheduleSave = useCallback((nextSelected, nextCountdown) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void persist(nextSelected, nextCountdown), SAVE_DEBOUNCE);
  }, [persist]);

  useEffect(() => () => {
    clearTimeout(saveTimer.current);
    clearTimeout(savedTimer.current);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const set = new Set(selected);
    return allNames.filter((n) => !set.has(n) && n.toLowerCase().includes(q)).slice(0, 12);
  }, [allNames, query, selected]);

  function addCity(name) {
    const t = name.trim();
    if (!t || selected.includes(t)) return;
    const next = [...selected, t];
    setSelected(next);
    setQuery('');
    setShowSuggestions(false);
    scheduleSave(next, countdownEnabled);
  }

  function removeCity(name) {
    const next = selected.filter((c) => c !== name);
    setSelected(next);
    scheduleSave(next, countdownEnabled);
  }

  function onCountdownChange(checked) {
    setCountdownEnabled(checked);
    scheduleSave(selected, checked);
  }

  function SaveIndicator() {
    if (!saveStatus) return null;
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="flex items-center gap-1.5 text-xs"
        >
          {saveStatus === 'saving' && (
            <>
              <Loader2 className="h-3 w-3 animate-spin text-white/40" />
              <span className="text-white/40">Saving…</span>
            </>
          )}
          {saveStatus === 'saved' && (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-400/80">Saved</span>
            </>
          )}
          {saveStatus === 'error' && (
            <span className="text-red-400/80">Could not save</span>
          )}
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <div className="min-h-screen bg-[oklch(0.09_0_0)] text-white flex flex-col overflow-hidden">
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div className="pointer-events-none fixed -top-40 -right-40 h-[480px] w-[480px] rounded-full blur-3xl" style={{ background: RED, opacity: 0.08 }} />

      <header className="relative z-10 border-b border-white/6 px-6 py-5 lg:px-10">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
              <span className="absolute inset-0 rounded-full animate-ping" style={{ background: RED, opacity: 0.2 }} />
              <img src={iconUrl} alt="" className="relative h-9 w-9 rounded-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </div>
            <h1 className="font-semibold">RedAlert Desktop</h1>
          </div>
          <SaveIndicator />
        </div>
      </header>

      <main className="relative z-10 flex-1 overflow-y-auto px-6 py-10 lg:px-10">
        <div className="mx-auto max-w-2xl space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2 text-white/90">
              <Bell className="h-5 w-5" style={{ color: RED }} />
              <h2 className="text-xl font-semibold tracking-tight">Notifications</h2>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-white/45">
              Choose which cities surface alerts on this device. Leave the list empty to receive all cities. Countdowns use your downloaded city catalog.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05, ease: 'easeOut' }}
          >
            <Card className="border-white/[0.08] bg-white/[0.03] text-white ring-white/10">
              <CardHeader className="border-b border-white/[0.06] pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04]">
                    <MapPin className="h-5 w-5 text-white/70" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <CardTitle className="text-base text-white">Cities</CardTitle>
                    <CardDescription className="text-white/40">
                      Search and add cities. Empty selection means all cities.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                {loading ? (
                  <div className="flex items-center gap-2 text-sm text-white/50">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading…
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label className="text-xs text-white/45" htmlFor="city-search">Add cities</Label>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                        <Input
                          id="city-search"
                          value={query}
                          onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
                          onFocus={() => setShowSuggestions(true)}
                          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                          placeholder="Type to search…"
                          autoComplete="off"
                          className="h-11 border-white/[0.1] bg-black/25 pl-10 text-white placeholder:text-white/25"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                          <ul className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-auto rounded-xl border border-white/[0.1] bg-[oklch(0.12_0_0)] py-1 shadow-2xl">
                            {suggestions.map((name) => (
                              <li key={name}>
                                <button
                                  type="button"
                                  className="w-full px-3 py-2 text-left text-sm text-white/90 hover:bg-white/[0.06] transition-colors"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => addCity(name)}
                                >
                                  {name}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Selected cities */}
                    <div className="space-y-2">
                      <p className="text-xs text-white/38">
                        {selected.length === 0
                          ? 'No filter - all cities in each event will appear.'
                          : `Showing alerts for ${selected.length} ${selected.length === 1 ? 'city' : 'cities'}:`}
                      </p>
                      {selected.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          <AnimatePresence mode="popLayout">
                            {selected.map((name) => (
                              <motion.div
                                key={name}
                                layout
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.2 }}
                              >
                                <Badge variant="secondary" className="border-white/10 bg-white/[0.06] pr-1 text-white/90">
                                  <span className="max-w-[200px] truncate">{name}</span>
                                  <button
                                    type="button"
                                    className="ml-1 rounded-full p-0.5 text-white/45 hover:bg-white/10 hover:text-white transition-colors"
                                    onClick={() => removeCity(name)}
                                    aria-label={`Remove ${name}`}
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </Badge>
                              </motion.div>
                            ))}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>

                    {/* Countdown toggle */}
                    <div className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-white/90">Shelter countdown</p>
                        <p className="text-xs text-white/38">Show time-to-shelter timers alongside city names in alerts.</p>
                      </div>
                      <CountdownSwitch checked={countdownEnabled} onChange={onCountdownChange} />
                    </div>

                    {allNames.length === 0 && (
                      <p className="text-xs text-white/35">
                        City names will appear after the catalog finishes downloading.
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
