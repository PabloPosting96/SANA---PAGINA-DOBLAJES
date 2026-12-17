import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CurrencyCode, EnabledPayments, OrderRecord, PaymentInfo, PublicConfig } from '../types';
import { ORDER_STATUS_LABELS } from '../utils/currency';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import QRDisplay from '../components/QRDisplay';

interface OrderPageProps {
  config: PublicConfig;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
}

type PaymentTab = 'mercadopago' | 'paypal' | 'dolarapp' | 'usdt';

export default function OrderPage({ config, currency, onCurrencyChange }: OrderPageProps) {
  const { code } = useParams<{ code: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>(config.paymentInfo);
  const [enabledPayments, setEnabledPayments] = useState<EnabledPayments>(
    config.enabledPayments || { mercadopago: true, paypal: true, dolarapp: true, usdt: true }
  );
  const [integrations, setIntegrations] = useState({
    mpConfigured: config.integrations.mpConfigured,
    paypalConfigured: config.integrations.paypalConfigured,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeMethod, setActiveMethod] = useState<PaymentTab>('paypal');
  const [busyAction, setBusyAction] = useState(false);
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Demo checkout modal for MP/PayPal when real keys are not set yet
  const [demoModal, setDemoModal] = useState<'mercadopago' | 'paypal' | null>(null);

  // Proof submission state for DolarApp / USDT
  const [proofRef, setProofRef] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);

  const fetchOrder = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pedido no encontrado');
      setOrder(data.order);
      if (data.paymentInfo) setPaymentInfo(data.paymentInfo);
      if (data.enabledPayments) setEnabledPayments(data.enabledPayments);
      if (data.integrations) setIntegrations(data.integrations);

      // Smart default payment tab based on country & freeScript
      if (data.order.quote?.freeScript) {
        setActiveMethod(data.order.country === 'México' ? 'dolarapp' : 'usdt');
      } else if (data.order.country === 'Argentina') {
        setActiveMethod('mercadopago');
      } else if (data.order.country === 'México') {
        setActiveMethod('dolarapp');
      } else {
        setActiveMethod('paypal');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando pedido');
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  // Handle return redirects from PayPal or MercadoPago
  useEffect(() => {
    if (!code) return;
    const ppStatus = searchParams.get('paypal');
    const ppToken = searchParams.get('token');
    const mpStatus = searchParams.get('mp');

    if (ppStatus === 'success' && ppToken) {
      (async () => {
        setBusyAction(true);
        try {
          const res = await fetch('/api/payments/paypal/capture', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, paypalOrderId: ppToken }),
          });
          const data = await res.json();
          if (res.ok && data.order) {
            setOrder(data.order);
            setNotice('¡Pago con PayPal confirmado automáticamente!');
          } else {
            setNotice(data.error || 'No se pudo confirmar el pago de PayPal.');
          }
        } finally {
          setBusyAction(false);
          setSearchParams({});
        }
      })();
    } else if (mpStatus === 'success') {
      setNotice('¡Gracias! MercadoPago está confirmando tu pago; refrescá en unos segundos si aún aparece pendiente.');
      setSearchParams({});
    } else if (mpStatus === 'failure' || ppStatus === 'cancel') {
      setNotice('El pago fue cancelado. Podés intentar nuevamente o elegir otro medio.');
      setSearchParams({});
    }
  }, [code, searchParams, setSearchParams]);

  const orderedMethods = useMemo<PaymentTab[]>(() => {
    let list: PaymentTab[] = ['mercadopago', 'paypal', 'dolarapp', 'usdt'];
    if (order) {
      if (order.quote?.freeScript) {
        list = order.country === 'México'
          ? ['usdt', 'dolarapp', 'paypal', 'mercadopago']
          : ['usdt', 'dolarapp', 'mercadopago', 'paypal'];
      } else if (order.country === 'Argentina') {
        list = ['mercadopago', 'usdt', 'paypal', 'dolarapp'];
      } else if (order.country === 'México') {
        list = ['dolarapp', 'paypal', 'usdt', 'mercadopago'];
      } else {
        list = ['paypal', 'usdt', 'dolarapp', 'mercadopago'];
      }
    }
    return list.filter((m) => enabledPayments[m] !== false);
  }, [order, enabledPayments]);

  useEffect(() => {
    if (orderedMethods.length > 0 && !orderedMethods.includes(activeMethod)) {
      setActiveMethod(orderedMethods[0]);
    }
  }, [orderedMethods, activeMethod]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // ignore
    }
  };

  const startOnlinePayment = async (provider: 'mercadopago' | 'paypal') => {
    if (!order) return;
    setBusyAction(true);
    setError('');
    try {
      const res = await fetch(`/api/payments/${provider}/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: order.code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error iniciando pago');

      if (data.demoMode) {
        setDemoModal(provider);
      } else {
        const redirectUrl = provider === 'mercadopago' ? data.checkoutUrl : data.approveUrl;
        if (redirectUrl) {
          window.location.href = redirectUrl;
        } else {
          throw new Error('No se recibió enlace de pago');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de pago');
    } finally {
      setBusyAction(false);
    }
  };

  const confirmDemoPayment = async () => {
    if (!order || !demoModal) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/payments/${demoModal}/demo-confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: order.code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error confirmando prueba');
      setOrder(data.order);
      setDemoModal(null);
      setNotice('Pago simulado confirmado. Sana ya recibió la actualización de tu pedido.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusyAction(false);
    }
  };

  const submitProof = async (e: React.FormEvent, method: 'dolarapp' | 'usdt') => {
    e.preventDefault();
    if (!order) return;
    if (!proofRef.trim() && !proofFile) {
      setError('Ingresá el TxID/referencia o subí una captura del comprobante.');
      return;
    }

    setBusyAction(true);
    setError('');
    try {
      const form = new FormData();
      form.append('method', method);
      form.append('reference', proofRef.trim());
      if (proofFile) form.append('proofFile', proofFile);

      const res = await fetch(`/api/orders/${encodeURIComponent(order.code)}/proof`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar el comprobante');
      setOrder(data.order);
      setNotice('¡Comprobante enviado! Sana recibió el aviso en Discord y lo confirmará en breve.');
      setProofRef('');
      setProofFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error enviando comprobante');
    } finally {
      setBusyAction(false);
    }
  };

  const currentStep = useMemo(() => {
    if (!order) return 0;
    if (order.status === 'delivered') return 3;
    if (order.status === 'recording') return 2;
    if (order.paymentStatus === 'paid' || order.status === 'paid') return 1;
    return 0;
  }, [order]);

  const methodLabels: Record<PaymentTab, { title: string; sub: string; badge?: string }> = {
    mercadopago: { title: 'MercadoPago', sub: 'Argentina · ARS', badge: 'Auto' },
    paypal: { title: 'PayPal', sub: 'México / Global · USD', badge: 'Auto' },
    dolarapp: { title: 'DolarApp / SPEI MX', sub: 'México · MXN/USDc', badge: 'Sin comisiones' },
    usdt: {
      title: 'USDT / Cripto',
      sub: 'Global · Binance / Lemon',
      badge: order?.quote?.freeScript ? 'Recomendado' : '0% riesgo',
    },
  };

  const isAudioDelivery = Boolean(
    order?.deliveryUrl && /\.(wav|mp3|ogg|m4a)(\?|$)/i.test(order.deliveryUrl)
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        currency={currency}
        onCurrencyChange={onCurrencyChange}
        commissionStatus={config.commissionStatus}
      />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-emerald-300 mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Volver al estudio</span>
        </Link>

        {loading ? (
          <div className="glass-panel rounded-2xl p-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400 mx-auto" />
            <p className="mt-3 text-sm text-zinc-400">Buscando tu pedido...</p>
          </div>
        ) : error && !order ? (
          <div className="glass-panel rounded-2xl p-10 text-center space-y-4">
            <AlertCircle className="h-10 w-10 text-rose-400 mx-auto" />
            <h1 className="font-display text-2xl font-bold text-white">Pedido no encontrado</h1>
            <p className="text-sm text-zinc-400">{error}</p>
            <Link
              to="/seguir"
              className="inline-flex rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-zinc-950"
            >
              Buscar otro código
            </Link>
          </div>
        ) : order ? (
          <div className="space-y-6">
            {/* Header & Status */}
            <div className="glass-panel rounded-2xl p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <img
                  src={order.status === 'delivered' ? '/art/sana-cheers.png' : '/art/sana-hug-frog.png'}
                  alt="Sana Numachi"
                  className="h-16 w-16 rounded-2xl bg-[#090c10] border border-white/10 object-contain p-1"
                />
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-2xl font-extrabold text-white">{order.code}</span>
                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                        ORDER_STATUS_LABELS[order.status]?.color || 'bg-white/10 text-zinc-200'
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.status]?.label || order.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {order.clientName} · {order.quote.packageName} · {order.voiceStyle}
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs text-zinc-400">Total del pedido</p>
                <p className="font-mono text-xl font-bold text-emerald-300">
                  ${order.quote.totalUsd.toFixed(2)} USD
                </p>
                <p className="font-mono text-[11px] text-zinc-400">
                  ${order.quote.totalMxn.toLocaleString('es-MX')} MXN · ${order.quote.totalArs.toLocaleString('es-AR')} ARS
                </p>
              </div>
            </div>

            {notice && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-sm text-emerald-200">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Progress Stepper */}
            <div className="glass-panel rounded-2xl p-5">
              <div className="grid grid-cols-4 gap-2">
                {[
                  'Recibido',
                  'Pago confirmado',
                  'Grabando',
                  'Entregado',
                ].map((label, idx) => {
                  const active = idx <= currentStep;
                  return (
                    <div key={label} className="flex flex-col items-center text-center">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-mono font-bold border ${
                          active
                            ? 'bg-emerald-400 text-zinc-950 border-emerald-300'
                            : 'bg-[#090c10] text-zinc-500 border-white/10'
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <span className={`mt-1.5 text-[11px] ${active ? 'text-white font-semibold' : 'text-zinc-500'}`}>
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Delivery Panel (when delivered) */}
            {order.status === 'delivered' && order.deliveryUrl && (
              <div className="glass-panel rounded-2xl border-lime-400/40 bg-lime-400/5 p-6 space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-mono uppercase tracking-wider text-lime-300">
                      ¡Doblaje listo!
                    </p>
                    <h2 className="font-display text-xl font-bold text-white">
                      Tu grabación ya está disponible
                    </h2>
                    {order.deliveryNote && (
                      <p className="mt-1 text-xs text-zinc-300">{order.deliveryNote}</p>
                    )}
                  </div>
                  <a
                    href={order.deliveryUrl}
                    download={order.deliveryFileName || undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-lime-400 px-5 py-3 text-sm font-bold text-zinc-950 hover:brightness-110"
                  >
                    <Download className="h-4 w-4" />
                    <span>Descargar audio final</span>
                  </a>
                </div>

                {isAudioDelivery && (
                  <audio controls src={order.deliveryUrl} className="w-full mt-2" />
                )}
              </div>
            )}

            {/* Payment Section (when unpaid or under review) */}
            {order.paymentStatus !== 'paid' && order.status !== 'cancelled' && (
              <div className="glass-panel rounded-2xl p-6 space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Elegí tu medio de pago
                    </h2>
                    <p className="text-xs text-zinc-400">
                      {order.paymentStatus === 'review'
                        ? 'Ya enviaste un comprobante. Sana lo está verificando; podés actualizarlo si hace falta.'
                        : 'Seleccioná el método que mejor se adapte a tu país.'}
                    </p>
                  </div>

                  {order.quote.freeScript && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-200">
                      <ShieldCheck className="h-4 w-4 text-violet-300" />
                      Para Guion Libre te recomendamos USDT o DolarApp
                    </span>
                  )}
                </div>

                {/* Method Selector Tabs */}
                {orderedMethods.length === 0 ? (
                  <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-xs text-amber-200">
                    Por el momento los pagos automáticos están pausados. Escribile a Sana por Discord o redes con tu código{' '}
                    <span className="font-mono font-bold">{order.code}</span> para coordinar el pago.
                  </div>
                ) : (
                <>
                <div className="grid gap-3 sm:grid-cols-4">
                  {orderedMethods.map((m) => {
                    const meta = methodLabels[m];
                    const selected = activeMethod === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setActiveMethod(m)}
                        className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-emerald-400 bg-emerald-400/10 shadow-md shadow-emerald-500/10'
                            : 'border-white/10 bg-[#090c10]/60 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-bold text-white">{meta.title}</span>
                          {meta.badge && (
                            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              {meta.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-400">{meta.sub}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Active Payment Panel */}
                {activeMethod === 'mercadopago' && (
                  <div className="rounded-xl border border-white/10 bg-[#090c10]/70 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">
                          Pagar con MercadoPago (Argentina)
                        </h3>
                        <p className="text-xs text-zinc-400">
                          Acreditación instantánea en pesos argentinos con tarjeta, dinero en cuenta o Rapipago/Pago Fácil.
                        </p>
                      </div>
                      <span className="font-mono text-xl font-bold text-emerald-300">
                        ${order.quote.totalArs.toLocaleString('es-AR')} ARS
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => startOnlinePayment('mercadopago')}
                        className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-white hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                        <span>
                          {integrations.mpConfigured
                            ? 'Ir a pagar en MercadoPago'
                            : 'Abrir Checkout MercadoPago (Modo Prueba)'}
                        </span>
                      </button>
                      {!integrations.mpConfigured && (
                        <span className="text-xs text-amber-300">
                          Modo prueba activo (sin credenciales cargadas)
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {activeMethod === 'paypal' && (
                  <div className="rounded-xl border border-white/10 bg-[#090c10]/70 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">
                          Pagar con PayPal (México & Internacional)
                        </h3>
                        <p className="text-xs text-zinc-400">
                          Pago seguro en dólares estadounidenses con saldo PayPal o tarjeta internacional.
                        </p>
                      </div>
                      <span className="font-mono text-xl font-bold text-emerald-300">
                        ${order.quote.totalUsd.toFixed(2)} USD
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => startOnlinePayment('paypal')}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                        <span>
                          {integrations.paypalConfigured
                            ? 'Ir a pagar con PayPal'
                            : 'Abrir Checkout PayPal (Modo Prueba)'}
                        </span>
                      </button>
                      {!integrations.paypalConfigured && (
                        <span className="text-xs text-amber-300">
                          Modo prueba activo (sin credenciales cargadas)
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {activeMethod === 'dolarapp' && (
                  <div className="rounded-xl border border-white/10 bg-[#090c10]/70 p-5 grid gap-6 md:grid-cols-12">
                    <div className="md:col-span-7 space-y-4">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">
                          DolarApp / Transferencia SPEI México
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1">
                          Ideal si estás en México: transferís por SPEI en pesos o enviás desde DolarApp sin comisiones altas.
                        </p>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121821] px-3 py-2">
                          <div>
                            <span className="text-zinc-400 block">DolarTag (DolarApp)</span>
                            <span className="font-mono text-sm font-bold text-emerald-300">{paymentInfo.dolarAppTag}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('dolarTag', paymentInfo.dolarAppTag)}
                            className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-zinc-200 hover:bg-white/20 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{copiedKey === 'dolarTag' ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121821] px-3 py-2">
                          <div>
                            <span className="text-zinc-400 block">CLABE SPEI (México) — {paymentInfo.mxBeneficiary}</span>
                            <span className="font-mono text-sm font-bold text-white">{paymentInfo.mxClabe}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('clabe', paymentInfo.mxClabe)}
                            className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-zinc-200 hover:bg-white/20 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{copiedKey === 'clabe' ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>

                        <p className="text-zinc-400">
                          Monto a enviar:{' '}
                          <span className="font-mono font-bold text-white">
                            ${order.quote.totalUsd.toFixed(2)} USDc
                          </span>{' '}
                          o{' '}
                          <span className="font-mono font-bold text-white">
                            ${order.quote.totalMxn.toLocaleString('es-MX')} MXN
                          </span>
                        </p>
                      </div>

                      <form onSubmit={(e) => submitProof(e, 'dolarapp')} className="space-y-3 pt-2 border-t border-white/10">
                        <input
                          type="text"
                          value={proofRef}
                          onChange={(e) => setProofRef(e.target.value)}
                          placeholder="Clave de rastreo / usuario DolarApp / referencia"
                          className="w-full rounded-xl border border-white/15 bg-[#121821] px-3.5 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2 text-xs text-zinc-300 hover:border-emerald-400 cursor-pointer">
                            <Upload className="h-3.5 w-3.5 text-emerald-400" />
                            <span>{proofFile ? proofFile.name : 'Subir captura (opcional)'}</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="submit"
                            disabled={busyAction}
                            className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                          >
                            Ya transferí, avisar a Sana
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#121821]/60 p-4">
                      <QRDisplay value={paymentInfo.dolarAppTag} label={`DolarTag ${paymentInfo.dolarAppTag}`} />
                      <p className="mt-2 text-[11px] text-center text-zinc-400">
                        También podés transferir en ARS al alias <span className="font-mono text-zinc-200">{paymentInfo.arAlias}</span>
                      </p>
                    </div>
                  </div>
                )}

                {activeMethod === 'usdt' && (
                  <div className="rounded-xl border border-white/10 bg-[#090c10]/70 p-5 grid gap-6 md:grid-cols-12">
                    <div className="md:col-span-7 space-y-4">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                          <span>USDT / Cripto (Binance Pay, Lemon, Belo)</span>
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1">
                          El método más rápido y sin restricciones para todo el mundo. Enviá exactamente{' '}
                          <span className="font-mono font-bold text-emerald-300">
                            {order.quote.totalUsd.toFixed(2)} USDT
                          </span>
                          .
                        </p>
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121821] px-3 py-2">
                          <div className="min-w-0 pr-2">
                            <span className="text-zinc-400 block">Wallet USDT ({paymentInfo.usdtNetwork})</span>
                            <span className="font-mono text-xs font-bold text-emerald-300 break-all">
                              {paymentInfo.usdtAddress}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('usdt', paymentInfo.usdtAddress)}
                            className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-zinc-200 hover:bg-white/20 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{copiedKey === 'usdt' ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#121821] px-3 py-2">
                          <div>
                            <span className="text-zinc-400 block">Binance Pay ID</span>
                            <span className="font-mono text-sm font-bold text-white">{paymentInfo.binancePayId}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyText('binance', paymentInfo.binancePayId)}
                            className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-zinc-200 hover:bg-white/20 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{copiedKey === 'binance' ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>
                      </div>

                      <form onSubmit={(e) => submitProof(e, 'usdt')} className="space-y-3 pt-2 border-t border-white/10">
                        <input
                          type="text"
                          value={proofRef}
                          onChange={(e) => setProofRef(e.target.value)}
                          placeholder="Hash / TxID de la transacción o ID de Binance Pay"
                          className="w-full rounded-xl border border-white/15 bg-[#121821] px-3.5 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-white/20 px-3 py-2 text-xs text-zinc-300 hover:border-emerald-400 cursor-pointer">
                            <Upload className="h-3.5 w-3.5 text-emerald-400" />
                            <span>{proofFile ? proofFile.name : 'Subir captura (opcional)'}</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="submit"
                            disabled={busyAction}
                            className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                          >
                            Confirmar envío de USDT
                          </button>
                        </div>
                      </form>
                    </div>

                    <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#121821]/60 p-4">
                      <QRDisplay value={paymentInfo.usdtAddress} label={`Red ${paymentInfo.usdtNetwork}`} />
                    </div>
                  </div>
                )}
                </>
                )}
              </div>
            )}

            {/* Order Details Summary */}
            <div className="glass-panel rounded-2xl p-6 grid gap-6 md:grid-cols-2 text-xs">
              <div className="space-y-2">
                <h3 className="font-display text-sm font-bold text-white">Detalles del guion</h3>
                <p className="text-zinc-400">
                  Idioma: <span className="text-zinc-200">{order.language}</span> · Estilo:{' '}
                  <span className="text-zinc-200">{order.voiceStyle}</span>
                </p>
                {order.scriptText && (
                  <pre className="whitespace-pre-wrap rounded-xl border border-white/10 bg-[#090c10] p-3 font-sans text-xs text-zinc-200 max-h-48 overflow-y-auto">
                    {order.scriptText}
                  </pre>
                )}
                {order.scriptFileUrl && (
                  <a
                    href={order.scriptFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Archivo adjunto: {order.scriptFileName || 'Descargar'}</span>
                  </a>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-bold text-white">Desglose y seguimiento</h3>
                <div className="rounded-xl border border-white/10 bg-[#090c10] p-3 space-y-1.5 text-zinc-300">
                  <div className="flex justify-between">
                    <span>Base</span>
                    <span className="font-mono">${order.quote.breakdown.baseUsd.toFixed(2)} USD</span>
                  </div>
                  {order.quote.breakdown.extraTakesUsd > 0 && (
                    <div className="flex justify-between">
                      <span>Tomas extra</span>
                      <span className="font-mono">+${order.quote.breakdown.extraTakesUsd.toFixed(2)} USD</span>
                    </div>
                  )}
                  {order.quote.breakdown.commercialUsd > 0 && (
                    <div className="flex justify-between">
                      <span>Uso comercial</span>
                      <span className="font-mono">+${order.quote.breakdown.commercialUsd.toFixed(2)} USD</span>
                    </div>
                  )}
                  {order.quote.breakdown.expressUsd > 0 && (
                    <div className="flex justify-between">
                      <span>Entrega exprés</span>
                      <span className="font-mono">+${order.quote.breakdown.expressUsd.toFixed(2)} USD</span>
                    </div>
                  )}
                  {order.quote.breakdown.freeScriptUsd > 0 && (
                    <div className="flex justify-between text-violet-300">
                      <span>Guion Libre</span>
                      <span className="font-mono">+${order.quote.breakdown.freeScriptUsd.toFixed(2)} USD</span>
                    </div>
                  )}
                </div>
                <p className="text-zinc-400">
                  Guardá este link para revisar el estado y descargar tu doblaje terminado:{' '}
                  <span className="font-mono text-emerald-300">{window.location.href}</span>
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {/* Demo Checkout Modal when real MP/PayPal keys are not yet configured */}
      {demoModal && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-4 border-emerald-400/30">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-mono uppercase">
              <Sparkles className="h-4 w-4" />
              <span>Simulador de Checkout ({demoModal === 'mercadopago' ? 'MercadoPago' : 'PayPal'})</span>
            </div>
            <h3 className="font-display text-xl font-bold text-white">
              {demoModal === 'mercadopago'
                ? `Servicio de Locución y Doblaje de Voz - Pedido #${order.code}`
                : `Voice Acting & Dubbing Service - Order #${order.code}`}
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Las credenciales reales de {demoModal === 'mercadopago' ? 'MercadoPago' : 'PayPal'} todavía no están configuradas en <code className="text-zinc-200">.env</code>. Podés simular un pago aprobado para probar todo el flujo completo (incluyendo el aviso a Discord y el Panel Admin).
            </p>
            <div className="rounded-xl bg-[#090c10] p-3 font-mono text-sm text-emerald-300 flex justify-between">
              <span>Monto:</span>
              <span>
                {demoModal === 'mercadopago'
                  ? `$${order.quote.totalArs.toLocaleString('es-AR')} ARS`
                  : `$${order.quote.totalUsd.toFixed(2)} USD`}
              </span>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDemoModal(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={confirmDemoPayment}
                className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
              >
                {busyAction ? 'Procesando...' : 'Simular pago aprobado'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer socials={config.socials} />
    </div>
  );
}
