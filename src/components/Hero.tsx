import { ArrowRight, Globe2, Headphones, Sparkles, Volume2 } from 'lucide-react';
import { CommissionStatus } from '../types';

interface HeroProps {
  commissionStatus: CommissionStatus;
}

export default function Hero({ commissionStatus }: HeroProps) {
  return (
    <section className="relative overflow-hidden studio-grid-bg border-b border-white/10">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>VTuber Argentina · Actriz de Voz & Doblaje</span>
          </div>

          <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.08]">
            La voz de{' '}
            <span className="bg-gradient-to-r from-emerald-300 via-lime-300 to-violet-300 bg-clip-text text-transparent">
              Sana Numachi
            </span>{' '}
            para tu proyecto
          </h1>

          <p className="max-w-xl text-base text-zinc-300 sm:text-lg leading-relaxed">
            Doblaje expresivo para videojuegos indies, animaciones, novelas visuales, alertas de stream y guiones a pedido. Grabación limpia en estudio desde Argentina para México y todo el mundo.
          </p>

          <div className="flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-lg border border-white/10 bg-[#121821] px-3 py-1.5 text-zinc-200">
              🇦🇷 Español Argentino
            </span>
            <span className="rounded-lg border border-white/10 bg-[#121821] px-3 py-1.5 text-zinc-200">
              🌎 Español Neutro
            </span>
            <span className="rounded-lg border border-white/10 bg-[#121821] px-3 py-1.5 text-zinc-200">
              🌿 Guaraní
            </span>
            <span className="rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-1.5 text-violet-200 flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5" />
              Pagos ARS · MXN · USD · USDT
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href="#cotizador"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-lime-400 px-6 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/25 hover:brightness-110 transition-all"
            >
              <span>{commissionStatus === 'closed' ? 'Ver precios y tarifas' : 'Pedir mi doblaje'}</span>
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="#muestras"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white hover:border-emerald-400/40 hover:bg-white/10 transition-all"
            >
              <Headphones className="h-4 w-4 text-emerald-300" />
              <span>Escuchar demos</span>
            </a>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative mx-auto max-w-md">
            <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-emerald-400/25 via-lime-400/10 to-violet-500/25 blur-2xl" />
            <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#121821]/90 p-3 shadow-2xl">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-[#0d1117]">
                <img
                  src="/art/sana-hero.png"
                  alt="Ilustración oficial de Sana Numachi y Sapito"
                  className="h-full w-full object-cover object-top"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#090c10] via-[#090c10]/50 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-white/15 bg-[#090c10]/85 px-3.5 py-2.5 backdrop-blur-md">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-400/20 text-emerald-300">
                      <Volume2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-white">WAV 48kHz / 24-bit</p>
                      <p className="text-[11px] text-zinc-400">Edición limpia lista para usar</p>
                    </div>
                  </div>
                  <div className="flex items-end gap-1 h-5">
                    <span className="w-1 h-3 bg-emerald-400 rounded-full animate-eq" style={{ animationDelay: '0ms' }} />
                    <span className="w-1 h-5 bg-lime-300 rounded-full animate-eq" style={{ animationDelay: '160ms' }} />
                    <span className="w-1 h-4 bg-violet-400 rounded-full animate-eq" style={{ animationDelay: '320ms' }} />
                    <span className="w-1 h-5 bg-emerald-400 rounded-full animate-eq" style={{ animationDelay: '480ms' }} />
                  </div>
                </div>
              </div>
            </div>

            <img
              src="/art/sapito.png"
              alt="Sapito mascota de Sana Numachi"
              className="pointer-events-none absolute -right-4 -top-5 h-20 w-20 object-contain drop-shadow-[0_8px_20px_rgba(52,211,153,0.4)] animate-float-gentle"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
