import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Button } from '../components/ui/button';
import { ExternalLink, Key, ShieldCheck, LayoutDashboard, Loader2, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { electroview } from '../lib/ipc';
import iconUrl from '../assets/logo.png';

const RED = 'oklch(0.62 0.22 25)';

const STEPS = [
  {
    number: '01',
    icon: ShieldCheck,
    titleKey: 'welcome.steps.requestAccess.title',
    descriptionKey: 'welcome.steps.requestAccess.description',
    action: {
      labelKey: 'welcome.steps.requestAccess.actionLabel',
      href: 'https://redalert.orielhaim.com',
    },
  },
  {
    number: '02',
    icon: LayoutDashboard,
    titleKey: 'welcome.steps.createKey.title',
    descriptionKey: 'welcome.steps.createKey.description',
  },
  {
    number: '03',
    icon: Key,
    titleKey: 'welcome.steps.enterKey.title',
    descriptionKey: 'welcome.steps.enterKey.description',
    isInput: true,
  },
];

function StepCard({ step, apiKey, setApiKey, loading, error, onSubmit }) {
  const Icon = step.icon;
  const { t } = useTranslation();

  return (
    <div className="flex gap-4 rounded-xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-5">
      <div className="shrink-0 flex flex-col items-center gap-1.5 pt-0.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center border"
          style={{ background: 'oklch(0.62 0.22 25 / 0.1)', borderColor: 'oklch(0.62 0.22 25 / 0.22)' }}
        >
          <Icon className="w-3.5 h-3.5" style={{ color: RED }} />
        </div>
        <span className="text-[9px] font-mono text-white/18 tabular-nums">{step.number}</span>
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white/90 mb-0.5">
          {t(step.titleKey)}
        </p>
        <p className="text-xs text-white/38 leading-relaxed mb-3">
          {t(step.descriptionKey)}
        </p>

        {step.action && (
          <a
            href={step.action.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-red-500 transition-colors hover:text-red-400"
          >
            <ExternalLink className="w-3 h-3" />
            {t(step.action.labelKey)}
          </a>
        )}

        {step.isInput && (
          <form onSubmit={onSubmit} className="space-y-3 mt-1">
            <div className="space-y-1.5">
              <Label className="text-xs text-white/38" htmlFor="apikey">
                {t('welcome.steps.enterKey.label')}
              </Label>
              <Input
                id="apikey"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="xxxxxxxxxxxxxxxxxxxx"
                disabled={loading}
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/18 font-mono text-sm h-10 disabled:opacity-60 focus-visible:border-alert/55 focus-visible:ring-alert/12"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs overflow-hidden border"
                  style={{
                    background: 'oklch(0.62 0.22 25 / 0.08)',
                    borderColor: 'oklch(0.62 0.22 25 / 0.2)',
                    color: 'oklch(0.78 0.14 25)',
                  }}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <Button
              type="submit"
              disabled={!apiKey.trim() || loading}
              className="w-full text-white font-semibold h-10 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ background: RED }}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('welcome.steps.enterKey.verifying')}
                </span>
              ) : (
                t('welcome.steps.enterKey.submit')
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function WelcomePage() {
  const { t } = useTranslation();
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    if (!apiKey.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const result = await electroview.rpc.request.verifyAndSaveApiKey({ key: apiKey.trim() });
      if (result.ok) {
        navigate('/main');
      } else {
        setError(result.error ?? t('welcome.errors.verificationFailed'));
      }
    } catch {
      setError(t('welcome.errors.commsFailure'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[oklch(0.09_0_0)] text-white flex overflow-hidden">
      <div className="hidden lg:flex flex-col justify-between w-[460px] shrink-0 border-r border-white/6 p-12 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div className="absolute -top-40 -left-40 w-[480px] h-[480px] rounded-full blur-3xl pointer-events-none" style={{ background: RED, opacity: 0.1 }} />
        <div className="absolute bottom-0 right-0 w-64 h-64 rounded-full blur-3xl pointer-events-none" style={{ background: RED, opacity: 0.05 }} />

        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="relative z-10"
        >
          <div className="flex items-center gap-3 mb-10">
            <div className="relative w-10 h-10 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full animate-ping" style={{ background: RED, opacity: 0.25 }} />
              <img src={iconUrl} alt="" className="relative w-9 h-9 rounded-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </div>
            <span className="text-xs font-semibold tracking-[0.2em] text-white/35 uppercase">
              {t('app.name')}
            </span>
          </div>

          <h1 className="text-[2.75rem] font-bold tracking-tight leading-[1.08] text-white mb-6">
            {t('welcome.official')}
            <span style={{ color: RED }}> {t('welcome.redAlert')}</span>
            <br />
            {t('welcome.desktopClient')}
          </h1>

          <p className="text-sm text-white/45 leading-relaxed max-w-[300px]">
            {t('welcome.description')}
          </p>
        </motion.div>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center px-6 py-16">
        <div className="flex lg:hidden items-center gap-3 mb-10">
          <div className="relative w-8 h-8">
            <span className="absolute inset-0 rounded-full animate-ping" style={{ background: RED, opacity: 0.25 }} />
            <img src={iconUrl} alt="" className="relative w-8 h-8 rounded-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          </div>
          <span className="text-xs font-semibold tracking-[0.2em] text-white/35 uppercase">
            {t('app.name')}
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full max-w-md"
        >
          <div className="mb-8">
          <h2 className="text-2xl font-bold text-white mb-2">{t('welcome.title')}</h2>
          <p className="text-sm text-white/40">{t('welcome.subtitle')}</p>
          </div>

          <div className="space-y-1.5">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.1 + i * 0.08, ease: 'easeOut' }}
              >
                <StepCard step={step} apiKey={apiKey} setApiKey={setApiKey} loading={loading} error={error} onSubmit={handleSubmit} />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
