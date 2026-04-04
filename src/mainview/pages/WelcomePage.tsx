import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  ExternalLink,
  Key,
  ShieldCheck,
  LayoutDashboard,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { electroview } from '@/lib/ipc';
import iconUrl from '@/assets/logo.png';

const RED = 'oklch(0.62 0.22 25)';

const STEPS = [
  {
    number: '01',
    icon: ShieldCheck,
    title: 'Request Access',
    description:
      'Visit the RedAlert portal and request access to the official API program.',
    action: {
      label: 'redalert.orielhaim.com',
      href: 'https://redalert.orielhaim.com',
    },
  },
  {
    number: '02',
    icon: LayoutDashboard,
    title: 'Create an API Key',
    description:
      'Log in to the dashboard and generate a personal API key for your installation.',
  },
  {
    number: '03',
    icon: Key,
    title: 'Enter Your Key',
    description:
      'Paste your API key below to activate real-time alert reception on this device.',
    isInput: true,
  },
] as const;

export default function WelcomePage() {
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const result = await electroview.rpc.request.verifyAndSaveApiKey({
        key: apiKey.trim(),
      });
      if (result.ok) {
        navigate('/main');
      } else {
        setError(result.error ?? 'Verification failed. Please try again.');
      }
    } catch {
      setError('Could not communicate with the app backend. Try restarting.');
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
            backgroundImage:
              'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
        <div
          className="absolute -top-40 -left-40 w-[480px] h-[480px] rounded-full blur-3xl pointer-events-none"
          style={{ background: RED, opacity: 0.1 }}
        />
        <div
          className="absolute bottom-0 right-0 w-64 h-64 rounded-full blur-3xl pointer-events-none"
          style={{ background: RED, opacity: 0.05 }}
        />

        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="relative z-10"
        >
          <div className="flex items-center gap-3 mb-10">
            <div className="relative w-10 h-10 flex items-center justify-center">
              <span
                className="absolute inset-0 rounded-full animate-ping"
                style={{ background: RED, opacity: 0.25 }}
              />
              <img
                src={iconUrl}
                alt="RedAlert"
                className="relative w-9 h-9 rounded-full object-cover"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = 'none';
                  const fallback =
                    target.nextElementSibling as HTMLElement | null;
                  if (fallback) fallback.style.display = 'flex';
                }}
              />
              <span
                className="relative w-8 h-8 rounded-full items-center justify-center hidden"
                style={{ background: RED }}
              >
                <span className="w-2.5 h-2.5 rounded-full bg-white" />
              </span>
            </div>
            <span className="text-xs font-semibold tracking-[0.2em] text-white/35 uppercase">
              RedAlert Desktop
            </span>
          </div>

          <h1 className="text-[2.75rem] font-bold tracking-tight leading-[1.08] text-white mb-6">
            Official <span style={{ color: RED }}>Red Alert</span>
            <br />
            Desktop Client
          </h1>

          <p className="text-sm text-white/45 leading-relaxed max-w-[300px]">
            Receive life-critical rocket and missile alerts directly on your
            computer — the moment they are issued by the official RedAlert
            system.
          </p>
        </motion.div>
      </div>

      <div className="flex-1 flex flex-col justify-center items-center px-6 py-16">
        <div className="flex lg:hidden items-center gap-3 mb-10">
          <div className="relative w-8 h-8">
            <span
              className="absolute inset-0 rounded-full animate-ping"
              style={{ background: RED, opacity: 0.25 }}
            />
            <img
              src={iconUrl}
              alt="RedAlert"
              className="relative w-8 h-8 rounded-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          </div>
          <span className="text-xs font-semibold tracking-[0.2em] text-white/35 uppercase">
            RedAlert Desktop
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full max-w-md"
        >
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">
              Connect Your Account
            </h2>
            <p className="text-sm text-white/40">
              Follow the three steps below to activate real-time alerts on this
              device.
            </p>
          </div>

          <div className="space-y-1.5">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.4,
                  delay: 0.1 + i * 0.08,
                  ease: 'easeOut',
                }}
              >
                <StepCard
                  step={step}
                  apiKey={apiKey}
                  setApiKey={setApiKey}
                  loading={loading}
                  error={error}
                  onSubmit={handleSubmit}
                />
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

type Step = (typeof STEPS)[number];

function StepCard({
  step,
  apiKey,
  setApiKey,
  loading,
  error,
  onSubmit,
}: {
  step: Step;
  apiKey: string;
  setApiKey: (v: string) => void;
  loading: boolean;
  error: string | null;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const Icon = step.icon;

  return (
    <div className="flex gap-4 rounded-xl border border-white/[0.06] bg-white/[0.025] hover:bg-white/[0.04] transition-colors p-5">
      <div className="shrink-0 flex flex-col items-center gap-1.5 pt-0.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center border"
          style={{
            background: 'oklch(0.62 0.22 25 / 0.1)',
            borderColor: 'oklch(0.62 0.22 25 / 0.22)',
          }}
        >
          <Icon
            className="w-3.5 h-3.5"
            style={{ color: 'oklch(0.62 0.22 25)' }}
          />
        </div>
        <span className="text-[9px] font-mono text-white/18 tabular-nums">
          {step.number}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white/90 mb-0.5">
          {step.title}
        </p>
        <p className="text-xs text-white/38 leading-relaxed mb-3">
          {step.description}
        </p>

        {'action' in step && step.action && (
          <a
            href={step.action.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium transition-colors text-red-500"
          >
            <ExternalLink className="w-3 h-3" />
            {step.action.label}
          </a>
        )}

        {'isInput' in step && step.isInput && (
          <form onSubmit={onSubmit} className="space-y-3 mt-1">
            <div className="space-y-1.5">
              <Label className="text-xs text-white/38" htmlFor="apikey">
                API Key
              </Label>
              <Input
                id="apikey"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="xxxxxxxxxxxxxxxxxxxx"
                disabled={loading}
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/18 font-mono text-sm h-10 disabled:opacity-60"
                style={{
                  outline: 'none',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor =
                    'oklch(0.62 0.22 25 / 0.55)';
                  e.currentTarget.style.boxShadow =
                    '0 0 0 3px oklch(0.62 0.22 25 / 0.12)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '';
                  e.currentTarget.style.boxShadow = '';
                }}
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            {/* Error message */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs overflow-hidden"
                  style={{
                    background: 'oklch(0.62 0.22 25 / 0.08)',
                    border: '1px solid oklch(0.62 0.22 25 / 0.2)',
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
              style={{ background: 'oklch(0.62 0.22 25)' }}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying…
                </span>
              ) : (
                'Activate Alerts'
              )}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
