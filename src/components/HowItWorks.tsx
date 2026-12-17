import { CreditCard, FileCheck2, Mic2, Sparkles } from 'lucide-react';

const STEPS = [
  {
    icon: Sparkles,
    title: '1. Cotizás tu guion',
    desc: 'Elegís un paquete o calculás por palabras/duración, subís el texto y obtenés tu código SN-XXXX al instante.',
  },
  {
    icon: CreditCard,
    title: '2. Elegís cómo pagar',
    desc: 'MercadoPago (Argentina), PayPal (Global), transferencia SPEI vía DolarApp (México) o USDT sin comisiones altas.',
  },
  {
    icon: Mic2,
    title: '3. Sana graba tu voz',
    desc: 'Apenas se confirma el pago, Sana recibe la alerta en Discord y graba tus tomas en calidad de estudio.',
  },
  {
    icon: FileCheck2,
    title: '4. Descargás tu audio',
    desc: 'Desde tu link de seguimiento escuchás y descargás el archivo final en WAV/MP3 listo para usar.',
  },
];

const FAQS = [
  {
    q: '¿Cómo pago si soy de México o de otro país?',
    a: 'Podés pagar con PayPal (en USD), con transferencia local mexicana vía SPEI usando DolarApp (sin comisiones bancarias caras) o con USDT/Binance Pay.',
  },
  {
    q: '¿Por qué recomiendan USDT o DolarApp para Guion Libre?',
    a: 'Las pasarelas tradicionales como PayPal y MercadoPago tienen reglas estrictas sobre ciertos contenidos de ficción. USDT y DolarApp evitan bloqueos injustos y tienen comisiones mínimas.',
  },
  {
    q: '¿En qué formato se entrega el doblaje?',
    a: 'Todos los pedidos se entregan editados, sin ruido de fondo, en formato WAV 48kHz (o MP3 si lo preferís) directamente desde la página de tu pedido.',
  },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="border-t border-white/10 bg-[#0b0f15]/70">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10">
          <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            Proceso simple
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Cómo funciona el estudio
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="glass-panel rounded-2xl p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300 border border-emerald-400/25">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-white">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{step.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {FAQS.map((item) => (
            <div key={item.q} className="rounded-2xl border border-white/10 bg-[#090c10]/80 p-5">
              <h4 className="font-display text-sm font-bold text-emerald-300">{item.q}</h4>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
