import { Check, Clock, Sparkles } from 'lucide-react';
import { CurrencyCode, ExchangeRates, PackageItem } from '../types';
import { formatUsdInCurrency } from '../utils/currency';

interface PackagesSectionProps {
  packages: PackageItem[];
  currency: CurrencyCode;
  rates: ExchangeRates;
  selectedPackageId: string;
  onSelectPackage: (pkg: PackageItem) => void;
}

export default function PackagesSection({
  packages,
  currency,
  rates,
  selectedPackageId,
  onSelectPackage,
}: PackagesSectionProps) {
  return (
    <section id="paquetes" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-violet-300">
            Formato Híbrido
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Paquetes rápidos o cotización libre
          </h2>
        </div>
        <p className="text-sm text-zinc-400">
          Tocá cualquier tarjeta para pre-cargarla en el cotizador de abajo.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {packages.map((pkg) => {
          const isSelected = selectedPackageId === pkg.id;
          return (
            <button
              key={pkg.id}
              type="button"
              onClick={() => {
                onSelectPackage(pkg);
                document.getElementById('cotizador')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`glass-panel group relative flex flex-col justify-between rounded-2xl p-5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-emerald-400/70 ring-2 ring-emerald-400/20 shadow-xl shadow-emerald-500/10'
                  : 'hover:border-white/25 hover:-translate-y-0.5'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    <Sparkles className="h-3 w-3" />
                    {pkg.badge}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                    <Clock className="h-3 w-3" />
                    {pkg.deliveryDays}
                  </span>
                </div>

                <div className="my-4 flex h-28 items-center justify-center rounded-xl bg-[#090c10]/70 border border-white/5 overflow-hidden">
                  <img
                    src={pkg.art || '/art/sapito.png'}
                    alt={pkg.name}
                    className="h-24 w-auto object-contain transition-transform duration-300 group-hover:scale-110"
                  />
                </div>

                <h3 className="font-display text-lg font-bold text-white">{pkg.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{pkg.description}</p>

                <ul className="mt-4 space-y-1.5">
                  {pkg.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-zinc-300">
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="text-[11px] text-zinc-400">
                  {pkg.id === 'libre' ? 'Desde' : 'Precio base'}
                </p>
                <p className="font-mono text-xl font-bold text-emerald-300">
                  {formatUsdInCurrency(pkg.priceUsd, currency, rates)}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
