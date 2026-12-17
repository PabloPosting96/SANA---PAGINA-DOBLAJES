export function isMpConfigured() {
  return Boolean((process.env.MP_ACCESS_TOKEN || '').trim());
}

export async function createMpPreference(order) {
  const token = (process.env.MP_ACCESS_TOKEN || '').trim();
  if (!token) {
    return { demoMode: true, checkoutUrl: null, preferenceId: null };
  }

  const baseUrl = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
  const isLocal = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');

  // Neutral billing title — never include sensitive/adult keywords
  const body = {
    items: [
      {
        id: order.code,
        title: `Servicio de Locución y Doblaje de Voz - Pedido #${order.code}`,
        quantity: 1,
        currency_id: 'ARS',
        unit_price: Number(order.quote.totalArs),
      },
    ],
    external_reference: order.code,
    payer: {
      name: order.clientName,
      email: order.clientEmail,
    },
    back_urls: {
      success: `${baseUrl}/pedido/${order.code}?mp=success`,
      pending: `${baseUrl}/pedido/${order.code}?mp=pending`,
      failure: `${baseUrl}/pedido/${order.code}?mp=failure`,
    },
    ...(isLocal ? {} : { auto_return: 'approved', notification_url: `${baseUrl}/api/payments/mercadopago/webhook` }),
  };

  const res = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `MercadoPago error HTTP ${res.status}`);
  }

  return {
    demoMode: false,
    preferenceId: data.id,
    checkoutUrl: data.init_point || data.sandbox_init_point,
  };
}

export async function fetchMpPayment(paymentId) {
  const token = (process.env.MP_ACCESS_TOKEN || '').trim();
  if (!token) return null;

  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}
