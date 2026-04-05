import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AlertTriangle, Bell, MapPin, Radio, ShieldOff, Timer, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Howl } from 'howler';
import './index.css';
import { electroview } from './ipc';
import '@/lib/i18n';

function fmt(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

function typeLabel(type, t) {
  const typeValue = type.toLowerCase();
  if (typeValue === 'missiles') return t('alertPanel.typeLabel.missiles');
  if (typeValue === 'newsflash') return t('alertPanel.typeLabel.newsFlash');
  return t('alertPanel.typeLabel.default', { type });
}

function SectionIcon({ type }) {
  const t = type.toLowerCase();
  if (t === 'missiles') return <Radio className="size-5 shrink-0 text-amber-300" strokeWidth={2} aria-hidden />;
  return <AlertTriangle className="size-5 shrink-0 text-red-300" strokeWidth={2} aria-hidden />;
}

function AlertPanel() {
  const [snap, setSnap] = useState(null);
  const { t } = useTranslation();

  useEffect(() => {
    const handler = (e) => setSnap(e.detail && typeof e.detail === 'object' ? e.detail : null);
    window.addEventListener('redalert:state', handler);
    return () => window.removeEventListener('redalert:state', handler);
  }, []);

  const countdownOn = snap?.countdownEnabled !== false;

  const hasContent = useMemo(() => {
    if (!snap) return false;
    if (snap.newsFlash?.cities.length > 0) return true;
    if (snap.alerts?.some((a) => a.cities.length > 0)) return true;
    if (snap.ending?.cities.length > 0) return true;
    return false;
  }, [snap]);

  return (
    <div className="flex min-h-0 flex-col gap-3 p-3 font-sans antialiased">
      {!hasContent ? (
        <p className="rounded-2xl border border-white/10 bg-black/40 px-4 py-6 text-center text-sm text-white/60 backdrop-blur-xl">
          {t('alertPanel.noAlerts')}
        </p>
      ) : (
        <>
          {/* News flash */}
          {snap?.newsFlash?.cities.length > 0 && (
            <section className="relative overflow-hidden rounded-2xl border border-sky-400/40 bg-sky-950/80 backdrop-blur-xl shadow-2xl">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-sky-300/20 via-transparent to-transparent opacity-30" />
              <div className="relative space-y-3 p-4">
                <div className="flex items-center gap-2">
                  <Bell className="size-5 shrink-0 text-sky-300" strokeWidth={2} aria-hidden />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-200/70">
                      {t('alertPanel.newsFlashTitle')}
                    </p>
                    <h2 className="text-base font-semibold leading-snug text-white">
                      {snap.newsFlash.title || t('alertPanel.newsFlashTitle')}
                    </h2>
                  </div>
                </div>
                <div className="flex flex-wrap items-start gap-1.5">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-white/40" strokeWidth={2} aria-hidden />
                  <p className="text-sm leading-relaxed text-white/85">{snap.newsFlash.cities.join(', ')}</p>
                </div>
                {snap.newsFlash.instructions && (
                  <p className="border-t border-white/10 pt-2 text-sm leading-relaxed text-white/65">{snap.newsFlash.instructions}</p>
                )}
              </div>
            </section>
          )}

          {/* Active alerts by type */}
          {(snap?.alerts ?? []).map((block) => {
            const isMissile = block.type.toLowerCase() === 'missiles';
            return (
              <section
                key={block.type}
                className={[
                  'relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-2xl',
                  isMissile ? 'border-amber-400/40 bg-amber-950/80' : 'border-red-400/45 bg-red-950/85',
                ].join(' ')}
              >
                <div className={[
                  'pointer-events-none absolute inset-0 opacity-[0.12]',
                  isMissile
                    ? 'bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-amber-300 via-transparent to-transparent'
                    : 'bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-red-400 via-amber-200/80 to-transparent',
                ].join(' ')} />
                <div className="relative space-y-3 p-4">
                  <div className="flex items-center gap-2">
                    <SectionIcon type={block.type} />
                    <div>
                    <h2 className="text-base font-semibold leading-snug text-white">
                      {block.title || typeLabel(block.type, t)}
                    </h2>
                    </div>
                  </div>

                  {block.cities.length > 0 && (
                    <ul className={[
                      'space-y-1.5 rounded-xl border border-white/10 bg-black/30 px-3 py-2',
                      countdownOn ? 'space-y-2' : '',
                    ].join(' ')}>
                      {block.cities.map((row) => (
                        <li
                          key={`${block.type}-${row.name}`}
                          className="flex items-center justify-between gap-3 border-b border-white/[0.06] py-1.5 last:border-0 last:pb-0"
                        >
                          <span className="min-w-0 truncate text-sm text-white/85">{row.name}</span>
                          {countdownOn && (
                            <span className="flex shrink-0 items-center gap-1.5 tabular-nums text-sm text-amber-100/95">
                              {row.expired ? (
                                <AlertTriangle className="size-4 text-amber-300" strokeWidth={2} aria-hidden />
                              ) : (
                                <>
                                  <Timer className="size-3.5 text-amber-200/90" aria-hidden />
                                  {fmt(row.remaining)}
                                </>
                              )}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {block.instructions && (
                    <p className="border-t border-white/10 pt-2 text-sm leading-relaxed text-white/70">{block.instructions}</p>
                  )}
                </div>
              </section>
            );
          })}

          {/* Ending */}
          {snap?.ending?.cities.length > 0 && (
            <section className="relative overflow-hidden rounded-2xl border border-emerald-400/35 bg-emerald-950/75 backdrop-blur-xl shadow-2xl">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--tw-gradient-stops))] from-emerald-300/15 via-transparent to-transparent opacity-25" />
              <div className="relative space-y-3 p-4">
                <div className="flex items-center gap-2">
                  <ShieldOff className="size-5 shrink-0 text-emerald-300" strokeWidth={2} aria-hidden />
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-200/75">
                      {t('alertPanel.ending')}
                    </p>
                    <h2 className="text-base font-semibold leading-snug text-white">
                      {snap.ending.title || t('alertPanel.endingDefault')}
                    </h2>
                  </div>
                </div>
                <div className="flex flex-wrap items-start gap-1.5">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-white/40" strokeWidth={2} aria-hidden />
                  <p className="text-sm leading-relaxed text-white/85">{snap.ending.cities.map((c) => c.name).join(', ')}</p>
                </div>
                {snap.ending.instructions && (
                  <p className="border-t border-white/10 pt-2 text-sm leading-relaxed text-white/65">{snap.ending.instructions}</p>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function useAlertAudio() {
  useEffect(() => {
    let currentHowl = null;

    function stopCurrent() {
      if (currentHowl) {
        currentHowl.off();
        currentHowl.stop();
        currentHowl.unload();
        currentHowl = null;
      }
    }

    function onPlay(e) {
      const { url } = e.detail ?? {};
      if (!url) return;

      stopCurrent();

      const howl = new Howl({
        src: [url],
        html5: true,
        onend: () => {
          currentHowl = null;
          electroview.rpc.request.alertSoundEnded({}).catch(() => {});
        },
        onstop: () => {
          currentHowl = null;
        },
        onloaderror: (_id, err) => {
          console.error('[audio] Load error:', err);
          currentHowl = null;
          electroview.rpc.request.alertSoundEnded({}).catch(() => {});
        },
      });

      currentHowl = howl;
      howl.play();
    }

    function onStop() {
      stopCurrent();
    }

    window.addEventListener('redalert:play-sound', onPlay);
    window.addEventListener('redalert:stop-sound', onStop);

    return () => {
      window.removeEventListener('redalert:play-sound', onPlay);
      window.removeEventListener('redalert:stop-sound', onStop);
      stopCurrent();
    };
  }, []);
}

function App() {
  const { t } = useTranslation();
  useAlertAudio();

  useEffect(() => {
    document.title = t('app.name');
  }, [t]);

  return (
    <div className="h-full flex flex-col bg-transparent">
      <header className="electrobun-webkit-app-region-drag flex shrink-0 items-center justify-between gap-2 rounded-t-2xl border border-b-0 border-white/10 bg-black/55 px-3 py-2.5 backdrop-blur-xl select-none">
        <p className="flex-1 text-center text-xs font-semibold tracking-wide text-white/70">
          {t('alertPanel.dragToMove')}
        </p>
        <button
          type="button"
          onClick={() => void electroview.rpc.request.dismiss({})}
          className="electrobun-webkit-app-region-no-drag rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-white"
          aria-label={t('alertPanel.close')}
        >
          <X className="size-4" strokeWidth={2} />
        </button>
      </header>
      <div className="electrobun-webkit-app-region-no-drag min-h-0 flex-1 overflow-y-auto rounded-b-2xl border border-t-0 border-white/10 bg-black/25 backdrop-blur-md">
        <AlertPanel />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
