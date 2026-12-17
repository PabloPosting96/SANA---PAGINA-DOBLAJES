import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  LogOut,
  Mic,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminSettings, OrderRecord, OrderStatus, VoiceDemo } from '../types';
import { ORDER_STATUS_LABELS } from '../utils/currency';

interface AdminPageProps {
  defaultPasswordActive: boolean;
  onDataUpdated: () => void;
}

const TOKEN_STORAGE_KEY = 'sana_admin_token';

type AdminTab = 'orders' | 'pricing' | 'payments' | 'demos';

export default function AdminPage({ defaultPasswordActive, onDataUpdated }: AdminPageProps) {
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [demos, setDemos] = useState<VoiceDemo[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  // Delivery form state
  const [deliveryUrlInput, setDeliveryUrlInput] = useState('');
  const [deliveryNoteInput, setDeliveryNoteInput] = useState('');
  const [deliveryFile, setDeliveryFile] = useState<File | null>(null);

  // New demo upload state
  const [demoTitle, setDemoTitle] = useState('');
  const [demoCategory, setDemoCategory] = useState('Actuación');
  const [demoLanguage, setDemoLanguage] = useState('Español Neutro');
  const [demoDesc, setDemoDesc] = useState('');
  const [demoFile, setDemoFile] = useState<File | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ordersRes, settingsRes, demosRes] = await Promise.all([
        fetch('/api/admin/orders', { headers: authHeaders() }),
        fetch('/api/admin/settings', { headers: authHeaders() }),
        fetch('/api/demos'),
      ]);

      if (ordersRes.status === 401 || settingsRes.status === 401) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken('');
        return;
      }

      const ordersData = await ordersRes.json();
      const settingsData = await settingsRes.json();
      const demosData = await demosRes.json();

      setOrders(ordersData.orders || []);
      if (settingsData.settings) {
        setSettings({
          ...settingsData.settings,
          integrations: settingsData.integrations,
        });
      }
      setDemos(demosData.demos || []);
    } finally {
      setLoading(false);
    }
  }, [token, authHeaders]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error de acceso');
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoggingIn(false);
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          o.code.toLowerCase().includes(q) ||
          o.clientName.toLowerCase().includes(q) ||
          o.clientEmail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, statusFilter, searchTerm]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.code === selectedCode) || filteredOrders[0] || null,
    [orders, selectedCode, filteredOrders]
  );

  const patchOrder = async (code: string, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.order) {
      setOrders((prev) => prev.map((o) => (o.code === code ? data.order : o)));
      showToast(`Pedido ${code} actualizado`);
    }
  };

  const deliverOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const form = new FormData();
    if (deliveryFile) form.append('deliveryFile', deliveryFile);
    if (deliveryUrlInput.trim()) form.append('deliveryUrl', deliveryUrlInput.trim());
    if (deliveryNoteInput.trim()) form.append('deliveryNote', deliveryNoteInput.trim());

    const res = await fetch(`/api/admin/orders/${encodeURIComponent(selectedOrder.code)}/deliver`, {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    });
    const data = await res.json();
    if (res.ok && data.order) {
      setOrders((prev) => prev.map((o) => (o.code === selectedOrder.code ? data.order : o)));
      setDeliveryFile(null);
      setDeliveryUrlInput('');
      setDeliveryNoteInput('');
      showToast(`Entrega enviada para ${selectedOrder.code}`);
    } else {
      showToast(data.error || 'Error subiendo entrega');
    }
  };

  const saveSettings = async (overrideSettings?: AdminSettings) => {
    const payload = overrideSettings || settings;
    if (!payload) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast('Configuración guardada');
      await loadAll();
      onDataUpdated();
    }
  };

  const testDiscord = async () => {
    const res = await fetch('/api/admin/discord/test', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordWebhookUrl: settings?.discordWebhookUrl || '' }),
    });
    const data = await res.json();
    if (res.ok) {
      showToast('Mensaje de prueba enviado a Discord');
    } else {
      showToast(data.error || 'No se pudo enviar prueba a Discord');
    }
  };

  const uploadNewDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoFile) return;
    const form = new FormData();
    form.append('audioFile', demoFile);
    form.append('title', demoTitle);
    form.append('category', demoCategory);
    form.append('language', demoLanguage);
    form.append('description', demoDesc);

    const res = await fetch('/api/admin/demos', {
      method: 'POST',
      headers: authHeaders(),
      body: form,
    });
    if (res.ok) {
      setDemoTitle('');
      setDemoDesc('');
      setDemoFile(null);
      showToast('Muestra de voz agregada');
      await loadAll();
      onDataUpdated();
    }
  };

  const deleteDemo = async (id: string) => {
    const res = await fetch(`/api/admin/demos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      showToast('Muestra eliminada');
      await loadAll();
      onDataUpdated();
    }
  };

  const kpis = useMemo(() => {
    const paidUsd = orders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((acc, o) => acc + (o.quote?.totalUsd || 0), 0);
    const pendingReview = orders.filter((o) => o.status === 'payment_review').length;
    const inProgress = orders.filter((o) => o.status === 'paid' || o.status === 'recording').length;
    return { total: orders.length, pendingReview, inProgress, paidUsd };
  }, [orders]);

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 studio-grid-bg">
        <div className="glass-panel max-w-sm w-full rounded-2xl p-7 space-y-5">
          <div className="flex items-center gap-3">
            <img src="/art/sapito.png" alt="Sapito" className="h-11 w-11 object-contain" />
            <div>
              <h1 className="font-display text-xl font-bold text-white">Panel de Sana Numachi</h1>
              <p className="text-xs text-zinc-400">Gestión privada de doblajes</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresá tu clave"
                className="w-full rounded-xl border border-white/15 bg-[#090c10] px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>

            {defaultPasswordActive && (
              <p className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
                Clave inicial local: <span className="font-mono font-bold">sana2026</span> (cambiala en <code className="font-mono">.env</code> antes de publicar).
              </p>
            )}

            {loginError && <p className="text-xs text-rose-400">{loginError}</p>}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
            >
              <Lock className="h-4 w-4" />
              <span>{loggingIn ? 'Entrando...' : 'Entrar al Panel'}</span>
            </button>
          </form>

          <Link to="/" className="block text-center text-xs text-zinc-400 hover:text-emerald-300">
            ← Volver a la página pública
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090c10] text-zinc-100">
      <header className="border-b border-white/10 bg-[#0d1218]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="rounded-lg border border-white/10 p-2 text-zinc-400 hover:text-white">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <img src="/art/sapito.png" alt="Sapito" className="h-9 w-9 object-contain" />
            <div>
              <h1 className="font-display text-lg font-bold text-white">Panel Admin · Sana Numachi</h1>
              <p className="text-[11px] text-zinc-400">Pedidos, tarifas, pagos y muestras</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {settings && (
              <select
                value={settings.commissionStatus}
                onChange={(e) => {
                  const next = {
                    ...settings,
                    commissionStatus: e.target.value as AdminSettings['commissionStatus'],
                  };
                  setSettings(next);
                  saveSettings(next);
                }}
                className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-1.5 text-xs font-semibold text-emerald-300"
              >
                <option value="open">Estado: Comisiones Abiertas</option>
                <option value="limited">Estado: Últimos Cupos</option>
                <option value="closed">Estado: Cerradas</option>
              </select>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {toast && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/15 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
            <span>{toast}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {(
            [
              { id: 'orders', label: `Pedidos (${orders.length})` },
              { id: 'pricing', label: 'Precios y Paquetes' },
              { id: 'payments', label: 'Pagos y Discord' },
              { id: 'demos', label: 'Muestras de Voz' },
            ] as { id: AdminTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                tab === t.id
                  ? 'bg-emerald-400 text-zinc-950'
                  : 'bg-[#121821] text-zinc-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading && !settings ? (
          <div className="py-16 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-400 mx-auto" />
          </div>
        ) : null}

        {/* TAB 1: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="glass-panel rounded-xl p-4">
                <p className="text-xs text-zinc-400">Pedidos totales</p>
                <p className="mt-1 font-mono text-2xl font-bold text-white">{kpis.total}</p>
              </div>
              <div className="glass-panel rounded-xl p-4">
                <p className="text-xs text-zinc-400">Comprobantes por revisar</p>
                <p className="mt-1 font-mono text-2xl font-bold text-sky-300">{kpis.pendingReview}</p>
              </div>
              <div className="glass-panel rounded-xl p-4">
                <p className="text-xs text-zinc-400">Listos para grabar / en curso</p>
                <p className="mt-1 font-mono text-2xl font-bold text-violet-300">{kpis.inProgress}</p>
              </div>
              <div className="glass-panel rounded-xl p-4">
                <p className="text-xs text-zinc-400">Ingresos confirmados</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                  ${kpis.paidUsd.toFixed(2)} USD
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12 items-start">
              {/* Orders list */}
              <div className="lg:col-span-5 glass-panel rounded-2xl p-4 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar SN-XXXX o cliente..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#090c10] px-3 py-1.5 text-xs text-white"
                  />
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-lg border border-white/10 bg-[#090c10] px-2.5 py-1.5 text-xs text-zinc-200"
                  >
                    <option value="all">Todos</option>
                    <option value="pending_payment">Esperando pago</option>
                    <option value="payment_review">Revisar pago</option>
                    <option value="paid">Pagados</option>
                    <option value="recording">Grabando</option>
                    <option value="delivered">Entregados</option>
                  </select>
                </div>

                {filteredOrders.length === 0 ? (
                  <p className="py-10 text-center text-xs text-zinc-500">
                    Todavía no hay pedidos en esta categoría.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                    {filteredOrders.map((o) => {
                      const active = selectedOrder?.code === o.code;
                      return (
                        <button
                          key={o.code}
                          type="button"
                          onClick={() => setSelectedCode(o.code)}
                          className={`w-full rounded-xl border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-emerald-400 bg-emerald-400/10'
                              : 'border-white/10 bg-[#090c10]/60 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-white">{o.code}</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                ORDER_STATUS_LABELS[o.status]?.color || ''
                              }`}
                            >
                              {ORDER_STATUS_LABELS[o.status]?.label || o.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-medium text-zinc-200">
                            {o.clientName} ({o.country})
                          </p>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
                            <span>{o.quote.packageName}</span>
                            <span className="font-mono text-emerald-300">${o.quote.totalUsd.toFixed(2)} USD</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Order detail */}
              <div className="lg:col-span-7 glass-panel rounded-2xl p-5">
                {!selectedOrder ? (
                  <p className="py-16 text-center text-xs text-zinc-500">
                    Seleccioná un pedido de la lista para ver el guion, confirmar pagos y entregar el audio.
                  </p>
                ) : (
                  <div className="space-y-5 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-mono text-xl font-bold text-white">{selectedOrder.code}</h2>
                          {selectedOrder.quote.freeScript && (
                            <span className="rounded bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                              Guion Libre (+18)
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-zinc-300">
                          {selectedOrder.clientName} · {selectedOrder.clientEmail}
                          {selectedOrder.clientDiscord ? ` · Discord: ${selectedOrder.clientDiscord}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {selectedOrder.paymentStatus !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => patchOrder(selectedOrder.code, { paymentStatus: 'paid' })}
                            className="rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
                          >
                            Confirmar pago manual
                          </button>
                        )}
                        <select
                          value={selectedOrder.status}
                          onChange={(e) =>
                            patchOrder(selectedOrder.code, { status: e.target.value as OrderStatus })
                          }
                          className="rounded-lg border border-white/15 bg-[#090c10] px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="pending_payment">Esperando pago</option>
                          <option value="payment_review">Revisar pago</option>
                          <option value="paid">Pago confirmado</option>
                          <option value="recording">Grabando</option>
                          <option value="delivered">Entregado</option>
                          <option value="cancelled">Cancelado</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 rounded-xl bg-[#090c10] p-3 border border-white/10">
                      <div>
                        <span className="text-zinc-500 block">Total</span>
                        <span className="font-mono font-bold text-emerald-300">
                          ${selectedOrder.quote.totalUsd.toFixed(2)} USD / ${selectedOrder.quote.totalArs.toLocaleString('es-AR')} ARS
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Voz & Idioma</span>
                        <span className="text-zinc-200">{selectedOrder.voiceStyle} ({selectedOrder.language})</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block">Pago</span>
                        <span className="text-zinc-200">
                          {selectedOrder.paymentMethod || 'Sin elegir'} ({selectedOrder.paymentStatus})
                        </span>
                      </div>
                    </div>

                    {(selectedOrder.paymentReference || selectedOrder.paymentProofUrl) && (
                      <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 space-y-1.5">
                        <p className="font-semibold text-sky-200">Comprobante enviado por el cliente:</p>
                        {selectedOrder.paymentReference && (
                          <p className="font-mono text-zinc-100">Referencia / TxID: {selectedOrder.paymentReference}</p>
                        )}
                        {selectedOrder.paymentProofUrl && (
                          <a
                            href={selectedOrder.paymentProofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Ver captura adjunta</span>
                          </a>
                        )}
                      </div>
                    )}

                    <div>
                      <p className="font-semibold text-zinc-300 mb-1">Guion del cliente:</p>
                      <pre className="whitespace-pre-wrap rounded-xl border border-white/10 bg-[#090c10] p-3 font-sans text-zinc-200 max-h-44 overflow-y-auto">
                        {selectedOrder.scriptText || '(Solo archivo adjunto)'}
                      </pre>
                      {selectedOrder.actingNotes && (
                        <p className="mt-1.5 text-zinc-400">
                          Notas de actuación: <span className="text-zinc-200">{selectedOrder.actingNotes}</span>
                        </p>
                      )}
                      {selectedOrder.scriptFileUrl && (
                        <a
                          href={selectedOrder.scriptFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-emerald-300 hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Descargar adjunto ({selectedOrder.scriptFileName})</span>
                        </a>
                      )}
                    </div>

                    {/* Deliver Audio */}
                    <form onSubmit={deliverOrder} className="rounded-xl border border-emerald-400/25 bg-emerald-400/5 p-4 space-y-3">
                      <p className="font-display text-sm font-bold text-white">Entregar doblaje final</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex items-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#090c10] px-3 py-2 text-zinc-300 cursor-pointer">
                          <Upload className="h-4 w-4 text-emerald-400" />
                          <span className="truncate">{deliveryFile ? deliveryFile.name : 'Subir WAV / MP3 final'}</span>
                          <input
                            type="file"
                            accept=".wav,.mp3,.ogg,.zip"
                            onChange={(e) => setDeliveryFile(e.target.files?.[0] || null)}
                            className="hidden"
                          />
                        </label>
                        <input
                          type="url"
                          value={deliveryUrlInput}
                          onChange={(e) => setDeliveryUrlInput(e.target.value)}
                          placeholder="O pegá link de Drive/Mega (opcional)"
                          className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-white"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={deliveryNoteInput}
                          onChange={(e) => setDeliveryNoteInput(e.target.value)}
                          placeholder="Mensaje opcional para el cliente al entregar"
                          className="flex-1 rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-white"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-lime-400 px-4 py-2 font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
                        >
                          Marcar como Entregado
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRICING & PACKAGES */}
        {tab === 'pricing' && settings && (
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Tipo cambio ARS (por 1 USD)</label>
                <input
                  type="number"
                  value={settings.exchangeRates.ARS}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      exchangeRates: { ...settings.exchangeRates, ARS: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Tipo cambio MXN (por 1 USD)</label>
                <input
                  type="number"
                  value={settings.exchangeRates.MXN}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      exchangeRates: { ...settings.exchangeRates, MXN: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">USD por palabra</label>
                <input
                  type="number"
                  step="0.01"
                  value={settings.pricing.pricePerWordUsd}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pricing: { ...settings.pricing, pricePerWordUsd: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">USD por cada 30s</label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.pricing.pricePer30SecUsd}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pricing: { ...settings.pricing, pricePer30SecUsd: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Recargo Guion Libre (%)</label>
                <input
                  type="number"
                  value={settings.pricing.freeScriptPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pricing: { ...settings.pricing, freeScriptPercent: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Recargo Comercial (%)</label>
                <input
                  type="number"
                  value={settings.pricing.commercialPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pricing: { ...settings.pricing, commercialPercent: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Recargo Exprés (%)</label>
                <input
                  type="number"
                  value={settings.pricing.expressPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pricing: { ...settings.pricing, expressPercent: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Toma extra (USD)</label>
                <input
                  type="number"
                  value={settings.pricing.extraTakeUsd}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      pricing: { ...settings.pricing, extraTakeUsd: Number(e.target.value) },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-5">
              <h3 className="font-display text-sm font-bold text-white">Paquetes</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {settings.packages.map((pkg, idx) => (
                  <div key={pkg.id} className="rounded-xl border border-white/10 bg-[#090c10] p-4 space-y-2 text-xs">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={pkg.name}
                        onChange={(e) => {
                          const next = [...settings.packages];
                          next[idx] = { ...pkg, name: e.target.value };
                          setSettings({ ...settings, packages: next });
                        }}
                        className="flex-1 rounded-lg border border-white/15 bg-[#121821] px-2.5 py-1.5 font-semibold text-white"
                      />
                      <input
                        type="number"
                        value={pkg.priceUsd}
                        onChange={(e) => {
                          const next = [...settings.packages];
                          next[idx] = { ...pkg, priceUsd: Number(e.target.value) };
                          setSettings({ ...settings, packages: next });
                        }}
                        className="w-24 rounded-lg border border-white/15 bg-[#121821] px-2.5 py-1.5 font-mono text-emerald-300"
                      />
                    </div>
                    <input
                      type="text"
                      value={pkg.description}
                      onChange={(e) => {
                        const next = [...settings.packages];
                        next[idx] = { ...pkg, description: e.target.value };
                        setSettings({ ...settings, packages: next });
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#121821] px-2.5 py-1.5 text-zinc-300"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => saveSettings()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Guardar precios y paquetes</span>
            </button>
          </div>
        )}

        {/* TAB 3: PAYMENTS & DISCORD */}
        {tab === 'payments' && settings && (
          <div className="glass-panel rounded-2xl p-6 space-y-6 text-xs">
            <div className="flex flex-wrap gap-3">
              <span
                className={`rounded-full border px-3 py-1 font-medium ${
                  settings.integrations.mpConfigured
                    ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                }`}
              >
                MercadoPago API: {settings.integrations.mpConfigured ? 'Conectado' : 'Modo Prueba (.env vacío)'}
              </span>
              <span
                className={`rounded-full border px-3 py-1 font-medium ${
                  settings.integrations.paypalConfigured
                    ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                }`}
              >
                PayPal API: {settings.integrations.paypalConfigured ? 'Conectado' : 'Modo Prueba (.env vacío)'}
              </span>
              <span
                className={`rounded-full border px-3 py-1 font-medium ${
                  settings.integrations.discordConfigured
                    ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                    : 'border-zinc-500/40 bg-zinc-500/10 text-zinc-300'
                }`}
              >
                Discord Webhook: {settings.integrations.discordConfigured ? 'Listo' : 'Sin configurar'}
              </span>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#090c10] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-zinc-200">Activar / desactivar medios de pago (1 clic)</p>
                  <p className="text-[11px] text-zinc-400">
                    Si apagás un método, se oculta al instante del checkout para proteger tu privacidad o pausar esa pasarela.
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-4">
                {(
                  [
                    { key: 'mercadopago', label: 'MercadoPago', sub: 'Argentina · ARS' },
                    { key: 'paypal', label: 'PayPal', sub: 'Global · USD' },
                    { key: 'dolarapp', label: 'DolarApp / SPEI', sub: 'México · MXN/USDc' },
                    { key: 'usdt', label: 'USDT / Cripto', sub: 'Global · 100% anónimo' },
                  ] as const
                ).map((item) => {
                  const enabled = settings.enabledPayments?.[item.key] !== false;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        const next: AdminSettings = {
                          ...settings,
                          enabledPayments: {
                            mercadopago: settings.enabledPayments?.mercadopago !== false,
                            paypal: settings.enabledPayments?.paypal !== false,
                            dolarapp: settings.enabledPayments?.dolarapp !== false,
                            usdt: settings.enabledPayments?.usdt !== false,
                            [item.key]: !enabled,
                          },
                        };
                        setSettings(next);
                        saveSettings(next);
                      }}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                        enabled
                          ? 'border-emerald-400/50 bg-emerald-400/10 text-white'
                          : 'border-white/10 bg-[#121821] text-zinc-400 opacity-75'
                      }`}
                    >
                      <div>
                        <span className="block font-bold">{item.label}</span>
                        <span className="text-[10px] text-zinc-400">{item.sub}</span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          enabled ? 'bg-emerald-400 text-zinc-950' : 'bg-zinc-700 text-zinc-300'
                        }`}
                      >
                        {enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-zinc-400 mb-1">DolarApp Tag ($tag)</label>
                <input
                  type="text"
                  value={settings.paymentInfo.dolarAppTag}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentInfo: { ...settings.paymentInfo, dolarAppTag: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">CLABE SPEI (México)</label>
                <input
                  type="text"
                  value={settings.paymentInfo.mxClabe}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentInfo: { ...settings.paymentInfo, mxClabe: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Alias / CVU Argentina</label>
                <input
                  type="text"
                  value={settings.paymentInfo.arAlias}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentInfo: { ...settings.paymentInfo, arAlias: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Binance Pay ID</label>
                <input
                  type="text"
                  value={settings.paymentInfo.binancePayId}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentInfo: { ...settings.paymentInfo, binancePayId: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Dirección Wallet USDT</label>
                <input
                  type="text"
                  value={settings.paymentInfo.usdtAddress}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentInfo: { ...settings.paymentInfo, usdtAddress: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Red USDT (ej: TRC20 / BEP20)</label>
                <input
                  type="text"
                  value={settings.paymentInfo.usdtNetwork}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      paymentInfo: { ...settings.paymentInfo, usdtNetwork: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
              </div>
            </div>

            <div className="border-t border-white/10 pt-4 space-y-2">
              <label className="block text-zinc-300 font-semibold">
                Discord Webhook URL (para recibir alertas de pedidos y comprobantes)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={settings.discordWebhookUrl}
                  onChange={(e) => setSettings({ ...settings, discordWebhookUrl: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="flex-1 rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 font-mono text-white"
                />
                <button
                  type="button"
                  onClick={testDiscord}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/15 px-3.5 py-2 font-semibold text-violet-200 hover:bg-violet-500/25 cursor-pointer"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Enviar prueba</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => saveSettings()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Guardar datos de cobro y Discord</span>
            </button>
          </div>
        )}

        {/* TAB 4: VOICE DEMOS */}
        {tab === 'demos' && (
          <div className="grid gap-6 lg:grid-cols-12 text-xs">
            <form onSubmit={uploadNewDemo} className="lg:col-span-5 glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <Mic className="h-4 w-4 text-emerald-400" />
                Subir nueva muestra de voz
              </h3>
              <input
                type="text"
                required
                value={demoTitle}
                onChange={(e) => setDemoTitle(e.target.value)}
                placeholder="Título (ej: Voz Anime Tsundere)"
                className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={demoCategory}
                  onChange={(e) => setDemoCategory(e.target.value)}
                  placeholder="Categoría"
                  className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={demoLanguage}
                  onChange={(e) => setDemoLanguage(e.target.value)}
                  placeholder="Idioma"
                  className="rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-white"
                />
              </div>
              <textarea
                rows={2}
                value={demoDesc}
                onChange={(e) => setDemoDesc(e.target.value)}
                placeholder="Descripción breve..."
                className="w-full rounded-lg border border-white/15 bg-[#090c10] px-3 py-2 text-white"
              />
              <label className="flex items-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#090c10] px-3 py-2.5 text-zinc-300 cursor-pointer">
                <Upload className="h-4 w-4 text-emerald-400" />
                <span className="truncate">{demoFile ? demoFile.name : 'Elegir .mp3, .wav o .ogg'}</span>
                <input
                  type="file"
                  required
                  accept=".mp3,.wav,.ogg,.m4a"
                  onChange={(e) => setDemoFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-400 py-2.5 font-bold text-zinc-950 hover:brightness-110 cursor-pointer"
              >
                Publicar muestra
              </button>
            </form>

            <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-white">Muestras publicadas</h3>
              {demos.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090c10] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-white truncate">{d.title}</p>
                    <p className="text-[11px] text-zinc-400">
                      {d.category} · {d.language}
                    </p>
                    <audio controls src={d.audioUrl} className="mt-2 h-8 w-full" />
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteDemo(d.id)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    aria-label={`Eliminar ${d.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
