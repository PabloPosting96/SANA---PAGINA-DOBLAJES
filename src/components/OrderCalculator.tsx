import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calculator,
  FileAudio,
  Loader2,
  Send,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CurrencyCode, PublicConfig } from '../types';
import { formatMoney, formatUsdInCurrency } from '../utils/currency';

interface OrderCalculatorProps {
  config: PublicConfig;
  currency: CurrencyCode;
  mode: 'package' | 'custom';
  selectedPackageId: string;
  onModeChange: (m: 'package' | 'custom') => void;
  onPackageChange: (id: string) => void;
}

const VOICE_STYLES = [
  'Natural / VTuber Sana',
  'Dulce / Kawaii',
  'Dramática / Intensa',
  'Villana / Sarcástica',
  'Enérgica / Gamer',
  'Suave / Íntima',
];

const LANGUAGES = [
  'Español Neutro',
  'Español Argentino',
  'Guaraní / Mezcla',
  'Inglés con acento',
];

export default function OrderCalculator({
  config,
  currency,
  mode,
  selectedPackageId,
  onModeChange,
  onPackageChange,
}: OrderCalculatorProps) {
  const navigate = useNavigate();

  const [measureType, setMeasureType] = useState<'words' | 'duration'>('words');
  const [wordCount, setWordCount] = useState(120);
  const [durationSeconds, setDurationSeconds] = useState(45);
  const [voiceStyle, setVoiceStyle] = useState(VOICE_STYLES[0]);
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const [commercialUse, setCommercialUse] = useState(false);
  const [expressDelivery, setExpressDelivery] = useState(false);
  const [extraTakes, setExtraTakes] = useState(0);

  // Discreet +18 & Guion Libre toggle (as requested by user)
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [freeScript, setFreeScript] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientDiscord, setClientDiscord] = useState('');
  const [country, setCountry] = useState<'Argentina' | 'México' | 'Otro'>(
    currency === 'ARS' ? 'Argentina' : currency === 'MXN' ? 'México' : 'Otro'
  );
  const [scriptText, setScriptText] = useState('');
  const [actingNotes, setActingNotes] = useState('');
  const [scriptFile, setScriptFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const scriptWordCount = useMemo(() => {
    const trimmed = scriptText.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [scriptText]);

  const fixedPackages = useMemo(
    () => config.packages.filter((p) => p.id !== 'libre'),
    [config.packages]
  );

  const quote = useMemo(() => {
    const { pricing, exchangeRates } = config;
    let baseUsd = 0;

    if (mode === 'package') {
      const pkg = fixedPackages.find((p) => p.id === selectedPackageId) || fixedPackages[0];
      baseUsd = pkg ? pkg.priceUsd : pricing.minOrderUsd;
    } else if (measureType === 'duration') {
      const blocks = Math.max(1, Math.ceil(durationSeconds / 30));
      baseUsd = Math.max(pricing.minOrderUsd, blocks * pricing.pricePer30SecUsd);
    } else {
      baseUsd = Math.max(pricing.minOrderUsd, wordCount * pricing.pricePerWordUsd);
    }

    const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
    baseUsd = round2(baseUsd);
    const extraTakesUsd = round2(extraTakes * pricing.extraTakeUsd);
    const activeFreeScript = ageConfirmed && freeScript;
    const freeScriptUsd = activeFreeScript ? round2(baseUsd * (pricing.freeScriptPercent / 100)) : 0;
    const commercialUsd = commercialUse ? round2(baseUsd * (pricing.commercialPercent / 100)) : 0;
    const expressUsd = expressDelivery ? round2(baseUsd * (pricing.expressPercent / 100)) : 0;

    const totalUsd = round2(baseUsd + extraTakesUsd + freeScriptUsd + commercialUsd + expressUsd);
    return {
      baseUsd,
      extraTakesUsd,
      freeScriptUsd,
      commercialUsd,
      expressUsd,
      totalUsd,
      totalArs: Math.round(totalUsd * exchangeRates.ARS),
      totalMxn: Math.round(totalUsd * exchangeRates.MXN),
    };
  }, [
    config,
    fixedPackages,
    mode,
    selectedPackageId,
    measureType,
    wordCount,
    durationSeconds,
    extraTakes,
    ageConfirmed,
    freeScript,
    commercialUse,
    expressDelivery,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (config.commissionStatus === 'closed') {
      setError('Las comisiones están cerradas temporalmente.');
      return;
    }
    if (!clientName.trim() || !clientEmail.trim()) {
      setError('Completá tu nombre/nick y tu correo electrónico.');
      return;
    }
    if (!scriptText.trim() && !scriptFile) {
      setError('Pegá tu guion o adjuntá un archivo de referencia.');
      return;
    }

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('mode', mode);
      form.append('packageId', selectedPackageId);
      form.append('measureType', measureType);
      form.append('wordCount', String(wordCount));
      form.append('durationSeconds', String(durationSeconds));
      form.append('extraTakes', String(extraTakes));
      form.append('ageConfirmed', String(ageConfirmed));
      form.append('freeScript', String(ageConfirmed && freeScript));
      form.append('commercialUse', String(commercialUse));
      form.append('expressDelivery', String(expressDelivery));
      form.append('voiceStyle', voiceStyle);
      form.append('language', language);
      form.append('clientName', clientName.trim());
      form.append('clientEmail', clientEmail.trim());
      form.append('clientDiscord', clientDiscord.trim());
      form.append('country', country);
      form.append('scriptText', scriptText.trim());
      form.append('actingNotes', actingNotes.trim());
      if (scriptFile) {
        form.append('scriptFile', scriptFile);
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo generar el pedido');
      }

      navigate(`/pedido/${data.order.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar pedido');
    } finally {
      setSubmitting(false);
    }
  };

  const isClosed = config.commissionStatus === 'closed';

  return (
    <section id="cotizador" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">
          Cotizador & Pedido Directo
        </p>
        <h2 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Armá tu doblaje paso a paso
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Mode & Base */}
          <div className="glass-panel rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Calculator className="h-5 w-5 text-emerald-400" />
                1. Tipo de pedido
              </h3>

              <div className="inline-flex rounded-xl border border-white/10 bg-[#090c10] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => onModeChange('package')}
                  className={`rounded-lg px-3.5 py-1.5 transition-all cursor-pointer ${
                    mode === 'package' ? 'bg-emerald-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Paquete rápido
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('custom')}
                  className={`rounded-lg px-3.5 py-1.5 transition-all cursor-pointer ${
                    mode === 'custom' ? 'bg-emerald-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Cotizador libre
                </button>
              </div>
            </div>

            {mode === 'package' ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {fixedPackages.map((pkg) => {
                  const active = selectedPackageId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => onPackageChange(pkg.id)}
                      className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-emerald-400 bg-emerald-400/10'
                          : 'border-white/10 bg-[#090c10]/60 hover:border-white/25'
                      }`}
                    >
                      <p className="text-sm font-bold text-white">{pkg.name}</p>
                      <p className="mt-1 text-xs text-zinc-400">Hasta {pkg.includedWords} palabras</p>
                      <p className="mt-2 font-mono text-sm font-bold text-emerald-300">
                        {formatUsdInCurrency(pkg.priceUsd, currency, config.exchangeRates)}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#090c10]/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setMeasureType('words')}
                      className={`rounded-lg border px-3 py-1.5 font-medium cursor-pointer ${
                        measureType === 'words'
                          ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                          : 'border-white/10 text-zinc-400'
                      }`}
                    >
                      Por palabras (${config.pricing.pricePerWordUsd} USD/pal.)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMeasureType('duration')}
                      className={`rounded-lg border px-3 py-1.5 font-medium cursor-pointer ${
                        measureType === 'duration'
                          ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                          : 'border-white/10 text-zinc-400'
                      }`}
                    >
                      Por duración (${config.pricing.pricePer30SecUsd} USD/30s)
                    </button>
                  </div>

                  {measureType === 'words' && scriptWordCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setWordCount(scriptWordCount)}
                      className="text-xs text-emerald-300 hover:underline cursor-pointer"
                    >
                      Usar conteo del guion ({scriptWordCount} pal.)
                    </button>
                  )}
                </div>

                {measureType === 'words' ? (
                  <div>
                    <div className="flex justify-between text-xs text-zinc-300 mb-2">
                      <span>Cantidad estimada de palabras</span>
                      <span className="font-mono font-bold text-emerald-300">{wordCount} palabras</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={1500}
                      step={5}
                      value={Math.min(1500, wordCount)}
                      onChange={(e) => setWordCount(Number(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={20000}
                        value={wordCount}
                        onChange={(e) => setWordCount(Math.max(1, Number(e.target.value) || 1))}
                        className="w-28 rounded-lg border border-white/15 bg-[#121821] px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                      />
                      <span className="text-xs text-zinc-400">
                        Mínimo de pedido: {formatUsdInCurrency(config.pricing.minOrderUsd, currency, config.exchangeRates)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex justify-between text-xs text-zinc-300 mb-2">
                      <span>Duración aproximada del audio final</span>
                      <span className="font-mono font-bold text-emerald-300">{durationSeconds} segundos</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={600}
                      step={5}
                      value={Math.min(600, durationSeconds)}
                      onChange={(e) => setDurationSeconds(Number(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={3600}
                        value={durationSeconds}
                        onChange={(e) => setDurationSeconds(Math.max(5, Number(e.target.value) || 5))}
                        className="w-28 rounded-lg border border-white/15 bg-[#121821] px-3 py-1.5 font-mono text-sm text-white focus:border-emerald-400 focus:outline-none"
                      />
                      <span className="text-xs text-zinc-400">Se calcula en bloques de 30s</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Voice Style, Language, Extras */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Tono / Estilo de voz
                </label>
                <select
                  value={voiceStyle}
                  onChange={(e) => setVoiceStyle(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  {VOICE_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Idioma / Acento
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 pt-1">
              <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#090c10]/60 p-3 cursor-pointer hover:border-white/25">
                <input
                  type="checkbox"
                  checked={commercialUse}
                  onChange={(e) => setCommercialUse(e.target.checked)}
                  className="mt-0.5 accent-emerald-400"
                />
                <div className="text-xs">
                  <span className="font-semibold text-white">Uso comercial</span>
                  <p className="text-zinc-400">+{config.pricing.commercialPercent}% (juegos pagos, ads)</p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#090c10]/60 p-3 cursor-pointer hover:border-white/25">
                <input
                  type="checkbox"
                  checked={expressDelivery}
                  onChange={(e) => setExpressDelivery(e.target.checked)}
                  className="mt-0.5 accent-emerald-400"
                />
                <div className="text-xs">
                  <span className="font-semibold text-white">Entrega exprés (48h)</span>
                  <p className="text-zinc-400">+{config.pricing.expressPercent}% prioridad</p>
                </div>
              </label>

              <div className="rounded-xl border border-white/10 bg-[#090c10]/60 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">Tomas extra</span>
                  <span className="font-mono text-emerald-300">
                    +{formatUsdInCurrency(config.pricing.extraTakeUsd, currency, config.exchangeRates)} c/u
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExtraTakes((n) => Math.max(0, n - 1))}
                    className="h-6 w-7 rounded bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    -
                  </button>
                  <span className="font-mono w-6 text-center text-white">{extraTakes}</span>
                  <button
                    type="button"
                    onClick={() => setExtraTakes((n) => Math.min(10, n + 1))}
                    className="h-6 w-7 rounded bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Discreet +18 & Guion Libre option (exact user requirement) */}
            <div className="pt-2 border-t border-white/5">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAgeConfirmed(checked);
                    if (!checked) setFreeScript(false);
                  }}
                  className="h-3.5 w-3.5 rounded accent-violet-400"
                />
                <span>Afirmo que soy mayor de 18 años</span>
              </label>

              {ageConfirmed && (
                <div className="mt-2.5 rounded-xl border border-violet-400/25 bg-violet-500/10 px-3.5 py-2.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={freeScript}
                      onChange={(e) => setFreeScript(e.target.checked)}
                      className="mt-0.5 accent-violet-400"
                    />
                    <div className="text-xs">
                      <span className="font-semibold text-violet-200">
                        Modalidad Guion Libre (sin restricciones temáticas) (+{config.pricing.freeScriptPercent}%)
                      </span>
                      <p className="text-zinc-400 mt-0.5">
                        Habilita diálogos libres para videojuegos, novelas visuales o encargos personalizados sin filtros temáticos (sujeto a revisión del guion). Para esta modalidad recomendamos pagar por USDT o DolarApp.
                      </p>
                    </div>
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* 2. Script & Client Info */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">
              2. Tu guion y datos de contacto
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Tu nombre o nick *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ej: KaelDev / Juan"
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Usuario de Discord (recomendado)
                </label>
                <input
                  type="text"
                  value={clientDiscord}
                  onChange={(e) => setClientDiscord(e.target.value)}
                  placeholder="ej: usuario#0000 o @usuario"
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  País (para sugerirte el mejor medio de pago)
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value as 'Argentina' | 'México' | 'Otro')}
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="México">México (PayPal / DolarApp SPEI / USDT)</option>
                  <option value="Argentina">Argentina (MercadoPago / USDT)</option>
                  <option value="Otro">Otro país (PayPal / USDT)</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-zinc-300">Guion o texto a grabar *</label>
                <span className="font-mono text-[11px] text-zinc-400">{scriptWordCount} palabras</span>
              </div>
              <textarea
                rows={5}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                placeholder="Escribí acá las líneas exactas que querés que interprete Sana..."
                className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Indicaciones de actuación / pronunciación
                </label>
                <input
                  type="text"
                  value={actingNotes}
                  onChange={(e) => setActingNotes(e.target.value)}
                  placeholder="Ej: Tono pícaro, pausas largas, pronunciar 'Numachi'..."
                  className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Archivo de guion o audio guía (opcional, máx 15MB)
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-dashed border-white/20 bg-[#090c10] px-3.5 py-2.5 text-xs text-zinc-300 hover:border-emerald-400/50 cursor-pointer">
                  <Upload className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    {scriptFile ? scriptFile.name : 'Adjuntar .txt, .pdf, .docx, .mp3 o .wav'}
                  </span>
                  <input
                    type="file"
                    accept=".txt,.pdf,.doc,.docx,.mp3,.wav,.ogg"
                    onChange={(e) => setScriptFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Live Quote Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20">
          <div className="glass-panel rounded-2xl p-6 space-y-5 border-emerald-400/25">
            <div className="flex items-center gap-3">
              <img
                src="/art/sapito.png"
                alt="Sapito"
                className="h-11 w-11 rounded-xl bg-emerald-400/10 p-1 object-contain"
              />
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                  Resumen en vivo
                </p>
                <h3 className="font-display text-lg font-bold text-white">Tu cotización</h3>
              </div>
            </div>

            <div className="space-y-2.5 border-y border-white/10 py-4 text-sm">
              <div className="flex justify-between text-zinc-300">
                <span>Base ({mode === 'package' ? 'Paquete' : measureType === 'words' ? `${wordCount} pal.` : `${durationSeconds}s`})</span>
                <span className="font-mono">{formatUsdInCurrency(quote.baseUsd, currency, config.exchangeRates)}</span>
              </div>

              {quote.extraTakesUsd > 0 && (
                <div className="flex justify-between text-zinc-300">
                  <span>Tomas extra ({extraTakes})</span>
                  <span className="font-mono">+{formatUsdInCurrency(quote.extraTakesUsd, currency, config.exchangeRates)}</span>
                </div>
              )}
              {quote.commercialUsd > 0 && (
                <div className="flex justify-between text-zinc-300">
                  <span>Uso comercial</span>
                  <span className="font-mono">+{formatUsdInCurrency(quote.commercialUsd, currency, config.exchangeRates)}</span>
                </div>
              )}
              {quote.expressUsd > 0 && (
                <div className="flex justify-between text-zinc-300">
                  <span>Entrega exprés</span>
                  <span className="font-mono">+{formatUsdInCurrency(quote.expressUsd, currency, config.exchangeRates)}</span>
                </div>
              )}
              {quote.freeScriptUsd > 0 && (
                <div className="flex justify-between text-violet-300">
                  <span>Guion Libre (+18)</span>
                  <span className="font-mono">+{formatUsdInCurrency(quote.freeScriptUsd, currency, config.exchangeRates)}</span>
                </div>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-zinc-300">Total estimado</span>
                <span className="font-mono text-2xl font-extrabold text-emerald-300">
                  {currency === 'ARS'
                    ? formatMoney(quote.totalArs, 'ARS')
                    : currency === 'MXN'
                      ? formatMoney(quote.totalMxn, 'MXN')
                      : formatMoney(quote.totalUsd, 'USD')}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] font-mono text-zinc-400">
                Equivalencias: ${quote.totalUsd.toFixed(2)} USD · ${quote.totalMxn.toLocaleString('es-MX')} MXN · ${quote.totalArs.toLocaleString('es-AR')} ARS
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isClosed}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-lime-400 px-5 py-3.5 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generando pedido...</span>
                </>
              ) : isClosed ? (
                <span>Comisiones cerradas</span>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Generar pedido y elegir pago</span>
                </>
              )}
            </button>

            <div className="rounded-xl bg-[#090c10]/70 p-3 text-[11px] text-zinc-400 space-y-1">
              <p className="flex items-center gap-1.5 text-zinc-300 font-medium">
                <FileAudio className="h-3.5 w-3.5 text-emerald-400" />
                Pagás recién en el siguiente paso
              </p>
              <p className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                Vas a recibir un código único <span className="font-mono text-zinc-200">SN-XXXX</span> para seguir tu grabación.
              </p>
            </div>
          </div>
        </aside>
      </form>
    </section>
  );
}
