import { Link, useLocation } from 'react-router-dom';
import { Mic2, Search } from 'lucide-react';
import { CommissionStatus, CurrencyCode } from '../types';

interface NavbarProps {
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  commissionStatus?: CommissionStatus;
}

const STATUS_BADGE: Record<CommissionStatus, { text: string; dot: string; box: string }> = {
  open: {
    text: 'Comisiones abiertas',
    dot: 'bg-emerald-400',
    box: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
  },
  limited: {
    text: 'Últimos cupos',
    dot: 'bg-amber-400',
    box: 'border-amber-400/30 bg-amber-400/10 text-amber-300',
  },
  closed: {
    text: 'Cerradas temporalmente',
    dot: 'bg-rose-400',
    box: 'border-rose-400/30 bg-rose-400/10 text-rose-300',
  },
};

export default function Navbar({
  currency,
  onCurrencyChange,
  commissionStatus = 'open',
}: NavbarProps) {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const badge = STATUS_BADGE[commissionStatus] || STATUS_BADGE.open;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090c10]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400/20 to-violet-500/20 border border-emerald-400/30 overflow-hidden shadow-lg shadow-emerald-500/10">
            <img
              src="/art/sapito.png"
              alt="Sapito Sana Numachi"
              className="h-9 w-9 object-contain transition-transform duration-300 group-hover:scale-110"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-display text-base font-bold tracking-tight text-white">
              <span>Sana Numachi</span>
              <Mic2 className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <p className="text-[11px] text-zinc-400">Estudio de Doblaje & Voz</p>
          </div>
        </Link>

        {isHome && (
          <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-300">
            <a href="#muestras" className="hover:text-emerald-300 transition-colors">
              Muestras
            </a>
            <a href="#paquetes" className="hover:text-emerald-300 transition-colors">
              Paquetes
            </a>
            <a href="#cotizador" className="hover:text-emerald-300 transition-colors">
              Cotizar
            </a>
            <a href="#como-funciona" className="hover:text-emerald-300 transition-colors">
              Cómo funciona
            </a>
          </nav>
        )}

        <div className="flex items-center gap-2.5">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${badge.box}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot} animate-pulse`} />
            {badge.text}
          </span>

          <div
            className="flex items-center rounded-lg border border-white/10 bg-[#121821] p-0.5 text-xs font-mono"
            role="group"
            aria-label="Seleccionar moneda"
          >
            {(['ARS', 'MXN', 'USD'] as CurrencyCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onCurrencyChange(code)}
                className={`rounded-md px-2 py-1 transition-all cursor-pointer ${
                  currency === code
                    ? 'bg-emerald-400 text-zinc-950 font-bold shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <Link
            to="/seguir"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-emerald-400/40 hover:bg-emerald-400/10 transition-all"
          >
            <Search className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Seguir pedido</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
