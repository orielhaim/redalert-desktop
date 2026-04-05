import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, ChevronDown, Loader2, MapPin, Pause, Play, Plus, Search, Volume2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Howl } from 'howler';
import { Badge } from '../components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { Switch } from '../components/ui/switch';
import { electroview } from '../lib/ipc';
import iconUrl from '../assets/logo.png';

const RED = 'oklch(0.62 0.22 25)';
const SAVE_DEBOUNCE = 500;
const ALLOWED_AUDIO_EXT = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.webm', '.flac'];

// ─── Preview player (module-level singleton so it outlives renders) ───────────
let _previewHowl = null;
let _previewingId = null;

function stopPreview() {
  if (_previewHowl) {
    _previewHowl.off();
    _previewHowl.stop();
    _previewHowl.unload();
    _previewHowl = null;
    _previewingId = null;
  }
}

// ─── SoundPicker ──────────────────────────────────────────────────────────────
function SoundPicker({ label, value, sounds, onChange, onAddCustom }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [previewingId, setPreviewingId] = useState(null);
  const ref = useRef(null);

  const selected = useMemo(
    () => sounds.find((s) => s.id === value),
    [sounds, value],
  );

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function handle(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  // Cleanup preview when picker closes
  useEffect(() => {
    if (!open) {
      stopPreview();
      setPreviewingId(null);
    }
  }, [open]);

  // Sync external previewingId
  useEffect(() => {
    if (!open) return;
    function check() {
      setPreviewingId(_previewingId);
    }
    const id = setInterval(check, 150);
    return () => clearInterval(id);
  }, [open]);

  function handleSelect(id) {
    stopPreview();
    setPreviewingId(null);
    onChange(id);
    setOpen(false);
  }

  function handlePreview(e, sound) {
    e.stopPropagation();

    if (_previewingId === sound.id) {
      stopPreview();
      setPreviewingId(null);
      return;
    }

    stopPreview();

    const howl = new Howl({
      src: [sound.url],
      html5: true,
      onend: () => {
        _previewHowl = null;
        _previewingId = null;
        setPreviewingId(null);
      },
      onstop: () => {
        _previewHowl = null;
        _previewingId = null;
        setPreviewingId(null);
      },
      onloaderror: () => {
        _previewHowl = null;
        _previewingId = null;
        setPreviewingId(null);
      },
    });

    _previewHowl = howl;
    _previewingId = sound.id;
    setPreviewingId(sound.id);
    howl.play();
  }

  const allOptions = [{ id: 'disabled', name: t('main.sound.disabled'), url: null, _isDisabled: true }, ...sounds];

  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-white/45">{label}</Label>
      <div className="relative" ref={ref}>
        {/* Trigger */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-white/[0.1] bg-black/25 px-3 text-sm text-white/90 transition hover:border-white/20 hover:bg-black/35 focus:outline-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-white/40" />
            <span className="truncate">
              {value === 'disabled' || !value
                ? t('main.sound.disabled')
                : (selected?.name ?? t('main.sound.selectPlaceholder'))}
            </span>
          </div>
          <ChevronDown
            className={[
              'h-4 w-4 shrink-0 text-white/40 transition-transform duration-200',
              open ? 'rotate-180' : '',
            ].join(' ')}
          />
        </button>

        {/* Dropdown */}
        <AnimatePresence>
          {open && (
            <motion.ul
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-auto rounded-xl border border-white/[0.1] bg-[oklch(0.12_0_0)] py-1 shadow-2xl"
            >
              {allOptions.map((opt) => {
                const isSelected = opt.id === value || (opt.id === 'disabled' && !value);
                const isPreviewing = previewingId === opt.id;

                return (
                  <li key={opt.id}>
                    <div
                      className={[
                        'flex items-center gap-2 px-3 py-2.5 transition-colors',
                        isSelected ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        className="flex-1 min-w-0 text-left"
                        onClick={() => handleSelect(opt.id)}
                      >
                        <span
                          className={[
                            'block truncate text-sm',
                            isSelected ? 'font-medium text-white' : 'text-white/80',
                          ].join(' ')}
                        >
                          {opt.name}
                        </span>
                      </button>

                      {/* Preview button (skip for disabled option) */}
                      {!opt._isDisabled && (
                        <button
                          type="button"
                          onClick={(e) => handlePreview(e, opt)}
                          title={isPreviewing ? t('main.sound.stopPreview') : t('main.sound.preview')}
                          className={[
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors',
                            isPreviewing
                              ? 'bg-white/15 text-white'
                              : 'text-white/40 hover:bg-white/[0.08] hover:text-white/80',
                          ].join(' ')}
                        >
                          {isPreviewing
                            ? <Pause className="h-3.5 w-3.5" />
                            : <Play className="h-3.5 w-3.5" />}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}

              {/* Add custom */}
              <li className="border-t border-white/[0.06] mt-1 pt-1">
                <button
                  type="button"
                  onClick={() => { setOpen(false); onAddCustom(); }}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-white/50 transition-colors hover:bg-white/[0.04] hover:text-white/80"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('main.sound.addCustom')}
                </button>
              </li>
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── AddCustomSoundDialog ─────────────────────────────────────────────────────
function AddCustomSoundDialog({ open, onClose, onAdded }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [filePath, setFilePath] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (open) { setName(''); setFilePath(''); setFileName(''); setError(''); setLoading(false); }
  }, [open]);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    // In Electrobun webview, file.path gives the absolute path
    const path = file.path ?? file.name;
    setFilePath(path);
    setFileName(file.name);
    if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
  }

  async function handleConfirm() {
    if (!name.trim()) { setError('Name is required.'); return; }
    if (!filePath) { setError('Choose a file first.'); return; }
    setLoading(true);
    setError('');
    try {
      const rpc = electroview?.rpc;
      const res = await rpc.request.importCustomAlertSound({ filePath, name: name.trim() });
      if (!res.ok) { setError(res.error ?? t('main.sound.addCustomError')); return; }
      onAdded(res.sound);
      onClose();
    } catch {
      setError(t('main.sound.addCustomError'));
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        className="relative z-10 w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[oklch(0.11_0_0)] p-6 shadow-2xl"
      >
        <h3 className="mb-4 text-base font-semibold text-white">{t('main.sound.addCustomTitle')}</h3>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs text-white/45">{t('main.sound.addCustomNameLabel')}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('main.sound.addCustomNamePlaceholder')}
              className="h-10 border-white/[0.1] bg-black/25 text-white placeholder:text-white/25"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs text-white/45">{t('main.sound.addCustomFileLabel')}</Label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-10 items-center gap-2 rounded-lg border border-white/[0.1] bg-black/25 px-3 text-sm text-white/70 transition hover:border-white/20 hover:bg-black/35"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('main.sound.addCustomFileButton')}
              </button>
              <span className="min-w-0 truncate text-sm text-white/40">
                {fileName || t('main.sound.addCustomNoFile')}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_AUDIO_EXT.join(',')}
                className="sr-only"
                onChange={handleFileChange}
              />
            </div>
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm text-white/50 transition hover:bg-white/[0.05] hover:text-white/80"
          >
            {t('main.sound.addCustomCancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg bg-white/[0.08] px-4 py-2 text-sm text-white transition hover:bg-white/[0.13] disabled:opacity-50"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {t('main.sound.addCustomConfirm')}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function MainPage() {
  const [allNames, setAllNames] = useState([]);
  const [selected, setSelected] = useState([]);
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sounds, setSounds] = useState([]);
  const [newsFlashSoundId, setNewsFlashSoundId] = useState('disabled');
  const [realAlertSoundId, setRealAlertSoundId] = useState('disabled');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const saveTimer = useRef(null);
  const audioSaveTimer = useRef(null);
  const { t, i18n } = useTranslation();

  const load = useCallback(async () => {
    const rpc = electroview?.rpc;
    if (!rpc) return;
    setLoading(true);
    try {
      const [namesRes, prefs, soundsList] = await Promise.all([
        rpc.request.getCityNames(),
        rpc.request.getPreferences(),
        rpc.request.getAlertSounds(),
      ]);
      setAllNames(Array.isArray(namesRes.names) ? namesRes.names : []);
      const n = prefs?.notifications ?? {};
      setSelected(Array.isArray(n.selectedCities) ? [...n.selectedCities] : []);
      setCountdownEnabled(n.countdownEnabled !== false);
      setSounds(Array.isArray(soundsList) ? soundsList : []);
      const audioSlots = prefs?.audio?.slots ?? {};
      setNewsFlashSoundId(audioSlots.newsFlash?.soundId ?? 'disabled');
      setRealAlertSoundId(audioSlots.realAlert?.soundId ?? 'disabled');
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
      } catch {
        /* background, ignore */
      }
    }
    void ensureCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (nextSelected, nextCountdown) => {
    const rpc = electroview?.rpc;
    if (!rpc) return;
    try {
      await rpc.request.updateNotificationPrefs({
        selectedCities: nextSelected,
        countdownEnabled: nextCountdown,
      });
    } catch {
      /* ignore */
    }
  }, []);

  const scheduleSave = useCallback(
    (nextSelected, nextCountdown) => {
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(
        () => void persist(nextSelected, nextCountdown),
        SAVE_DEBOUNCE,
      );
    },
    [persist],
  );

  const persistAudio = useCallback(async (newsFlash, realAlert) => {
    const rpc = electroview?.rpc;
    if (!rpc) return;
    try {
      await rpc.request.updateAudioPrefs({
        slots: {
          newsFlash: { soundId: newsFlash },
          realAlert: { soundId: realAlert },
        },
      });
    } catch {
      /* ignore */
    }
  }, []);

  const scheduleAudioSave = useCallback(
    (newsFlash, realAlert) => {
      clearTimeout(audioSaveTimer.current);
      audioSaveTimer.current = setTimeout(
        () => void persistAudio(newsFlash, realAlert),
        SAVE_DEBOUNCE,
      );
    },
    [persistAudio],
  );

  useEffect(
    () => () => {
      clearTimeout(saveTimer.current);
      clearTimeout(audioSaveTimer.current);
    },
    [],
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const set = new Set(selected);
    return allNames
      .filter((n) => !set.has(n) && n.toLowerCase().includes(q))
      .slice(0, 12);
  }, [allNames, query, selected]);

  function addCity(name) {
    const trimmed = name.trim();
    if (!trimmed || selected.includes(trimmed)) return;
    const next = [...selected, trimmed];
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

  function onNewsFlashSoundChange(id) {
    setNewsFlashSoundId(id);
    scheduleAudioSave(id, realAlertSoundId);
  }

  function onRealAlertSoundChange(id) {
    setRealAlertSoundId(id);
    scheduleAudioSave(newsFlashSoundId, id);
  }

  function onCustomSoundAdded(sound) {
    setSounds((prev) => [...prev, sound]);
  }

  return (
    <div
      className="h-screen bg-[oklch(0.09_0_0)] text-white flex flex-col overflow-hidden"
      dir={i18n.language === 'he' ? 'rtl' : 'ltr'}
    >
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
      <div
        className="pointer-events-none fixed -top-40 -right-40 h-[480px] w-[480px] rounded-full blur-3xl"
        style={{ background: RED, opacity: 0.08 }}
      />

      <header
        className="relative z-10 border-b border-white/6 px-6 py-5 lg:px-10"
        dir="ltr"
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
              <span
                className="absolute inset-0 rounded-full animate-ping"
                style={{ background: RED, opacity: 0.2 }}
              />
              <img
                src={iconUrl}
                alt=""
                className="relative h-9 w-9 rounded-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </div>
            <h1 className="font-semibold">{t('app.name')}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="language-switch" className="text-xs text-white/50">
              {t('app.language')}
            </Label>
            <Select
              value={i18n.language}
              onValueChange={(value) => void i18n.changeLanguage(value)}
            >
              <SelectTrigger
                id="language-switch"
                className="w-[120px] border-white/15 bg-black/40 text-sm text-white [&>svg]:text-white/50"
              >
                <SelectValue>
                  {i18n.language === 'he'
                    ? t('app.languages.he')
                    : t('app.languages.en')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent
                className="border-white/10 bg-[oklch(0.15_0_0)] text-white"
                position="popper"
                sideOffset={4}
              >
                <SelectItem
                  value="en"
                  className="text-white/90 focus:bg-white/10 focus:text-white data-[state=checked]:text-white"
                >
                  {t('app.languages.en')}
                </SelectItem>
                <SelectItem
                  value="he"
                  className="text-white/90 focus:bg-white/10 focus:text-white data-[state=checked]:text-white"
                >
                  {t('app.languages.he')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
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
              <h2 className="text-xl font-semibold tracking-tight">
                {t('main.notifications')}
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-white/45">
              {t('main.notificationsDesc')}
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
                    <CardTitle className="text-base text-white">
                      {t('main.cities')}
                    </CardTitle>
                    <CardDescription className="text-white/40">
                      {t('main.citiesDesc')}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                {loading ? (
                  <div className="flex items-center gap-2 text-sm text-white/50">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('main.loading')}
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label
                        className="text-xs text-white/45"
                        htmlFor="city-search"
                      >
                        {t('main.addCities')}
                      </Label>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                        <Input
                          id="city-search"
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setShowSuggestions(true);
                          }}
                          onFocus={() => setShowSuggestions(true)}
                          onBlur={() =>
                            setTimeout(() => setShowSuggestions(false), 150)
                          }
                          placeholder={t('main.searchPlaceholder')}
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

                    <div className="space-y-2">
                      <p className="text-xs text-white/38">
                        {selected.length === 0
                          ? t('main.noFilter')
                          : t('main.showingAlerts', { count: selected.length })}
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
                                <Badge
                                  variant="secondary"
                                  className="border-white/10 bg-white/[0.06] pr-1 text-white/90"
                                >
                                  <span className="max-w-[200px] truncate">
                                    {name}
                                  </span>
                                  <button
                                    type="button"
                                    className="ml-1 rounded-full p-0.5 text-white/45 hover:bg-white/10 hover:text-white transition-colors"
                                    onClick={() => removeCity(name)}
                                    aria-label={t('main.removeCity', {
                                      city: name,
                                    })}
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

                    <div className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-white/90">
                          {t('main.countdown.title')}
                        </p>
                        <p className="text-xs text-white/38">
                          {t('main.countdown.description')}
                        </p>
                      </div>
                      <Switch
                        checked={countdownEnabled}
                        onCheckedChange={onCountdownChange}
                      />
                    </div>

                    {allNames.length === 0 && (
                      <p className="text-xs text-white/35">
                        {t('main.catalogHint')}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Audio settings card */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: 'easeOut' }}
          >
            <Card className="border-white/[0.08] bg-white/[0.03] text-white ring-white/10">
              <CardHeader className="border-b border-white/[0.06] pb-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04]">
                    <Volume2 className="h-5 w-5 text-white/70" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <CardTitle className="text-base text-white">
                      {t('main.sound.title')}
                    </CardTitle>
                    <CardDescription className="text-white/40">
                      {t('main.sound.description')}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-5">
                {loading ? (
                  <div className="flex items-center gap-2 text-sm text-white/50">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('main.loading')}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <SoundPicker
                      label={t('main.sound.newsFlash')}
                      value={newsFlashSoundId}
                      sounds={sounds}
                      onChange={onNewsFlashSoundChange}
                      onAddCustom={() => setAddDialogOpen(true)}
                    />
                    <SoundPicker
                      label={t('main.sound.realAlert')}
                      value={realAlertSoundId}
                      sounds={sounds}
                      onChange={onRealAlertSoundChange}
                      onAddCustom={() => setAddDialogOpen(true)}
                    />
                    {sounds.length === 0 && (
                      <p className="text-xs text-white/35">{t('main.sound.noSoundsHint')}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>

      <AnimatePresence>
        {addDialogOpen && (
          <AddCustomSoundDialog
            open={addDialogOpen}
            onClose={() => setAddDialogOpen(false)}
            onAdded={onCustomSoundAdded}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
