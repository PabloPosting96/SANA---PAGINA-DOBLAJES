import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { CurrencyCode, PublicConfig } from '../types';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

interface TrackOrderPageProps {
  config: PublicConfig;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
}

export default function TrackOrderPage({
  config,
  currency,
  onCurrencyChange,
}: TrackOrderPageProps) {
  const [code, setCode] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/pedido/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        currency={currency}
        onCurrencyChange={onCurrencyChange}
        commissionStatus={config.commissionStatus}
      />

      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="glass-panel max-w-md w-full rounded-2xl p-8 text-center space-y-5">
          <img
            src="/art/sana-think.png"
            alt="Sana buscando pedido"
            className="mx-auto h-24 w-24 rounded-2xl object-contain bg-[#090c10] border border-white/10 p-1"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Seguir mi pedido</h1>
            <p className="mt-1 text-xs text-zinc-400">
              Ingresá el código que te dio la página al cotizar (por ejemplo <span className="font-mono text-emerald-300">SN-4821</span>).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="SN-XXXX"
              className="w-full rounded-xl border border-white/15 bg-[#090c10] px-4 py-3 text-center font-mono text-lg uppercase tracking-wider text-white focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span>Buscar pedido</span>
            </button>
          </form>
        </div>
      </main>

      <Footer socials={config.socials} />
    </div>
  );
}
