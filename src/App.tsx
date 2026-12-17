import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { CurrencyCode, PublicConfig, VoiceDemo } from './types';
import HomePage from './pages/HomePage';
import OrderPage from './pages/OrderPage';
import TrackOrderPage from './pages/TrackOrderPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [demos, setDemos] = useState<VoiceDemo[]>([]);
  const [currency, setCurrency] = useState<CurrencyCode>(() => {
    const saved = localStorage.getItem('sana_currency');
    return saved === 'ARS' || saved === 'MXN' || saved === 'USD' ? saved : 'USD';
  });

  const handleCurrencyChange = (c: CurrencyCode) => {
    setCurrency(c);
    localStorage.setItem('sana_currency', c);
  };

  const loadPublicData = useCallback(async () => {
    const [cfgRes, demosRes] = await Promise.all([fetch('/api/config'), fetch('/api/demos')]);
    if (cfgRes.ok) {
      setConfig(await cfgRes.json());
    }
    if (demosRes.ok) {
      const d = await demosRes.json();
      setDemos(d.demos || []);
    }
  }, []);

  useEffect(() => {
    loadPublicData();
  }, [loadPublicData]);

  if (!config) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#090c10] text-zinc-300">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        <p className="mt-3 text-xs font-mono">Cargando estudio de Sana Numachi...</p>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              config={config}
              demos={demos}
              currency={currency}
              onCurrencyChange={handleCurrencyChange}
            />
          }
        />
        <Route
          path="/pedido/:code"
          element={
            <OrderPage
              config={config}
              currency={currency}
              onCurrencyChange={handleCurrencyChange}
            />
          }
        />
        <Route
          path="/seguir"
          element={
            <TrackOrderPage
              config={config}
              currency={currency}
              onCurrencyChange={handleCurrencyChange}
            />
          }
        />
        <Route
          path="/admin"
          element={
            <AdminPage
              defaultPasswordActive={config.integrations.defaultPasswordActive}
              onDataUpdated={loadPublicData}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
