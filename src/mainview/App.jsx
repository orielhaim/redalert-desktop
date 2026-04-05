import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import WelcomePage from './pages/WelcomePage';
import MainPage from './pages/MainPage';
import { electroview } from './lib/ipc';

function AuthGate() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    electroview?.rpc.request
      .hasApiKey()
      .then((has) => navigate(has ? '/main' : '/welcome', { replace: true }))
      .catch(() => navigate('/welcome', { replace: true }))
      .finally(() => setChecking(false));
  }, [navigate]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[oklch(0.09_0_0)] flex items-center justify-center">
        <span className="w-2 h-2 rounded-full bg-alert animate-ping" />
      </div>
    );
  }

  return null;
}

export default function App() {
  const { t } = useTranslation();
  useEffect(() => {
    document.title = t('app.name');
  }, [t]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AuthGate />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/main" element={<MainPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
