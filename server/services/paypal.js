export function isPaypalConfigured() {
  return Boolean((process.env.PAYPAL_CLIENT_ID || '').trim() && (process.env.PAYPAL_CLIENT_SECRET || '').trim());
}

function getPaypalBaseUrl() {
  return (process.env.PAYPAL_MODE || 'sandbox').toLowerCase() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

async function getPaypalAccessToken() {
  const clientId = (process.env.PAYPAL_CLIENT_ID || '').trim();
  const secret = (process.env.PAYPAL_CLIENT_SECRET || '').trim();
  const auth = Buffer.from(`${clientId}:${secret}`).toString('base64');

  const res = await fetch(`${getPaypalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'No se pudo autenticar con PayPal');
  }
  return data.access_token;
}

export async function createPaypalOrder(order) {
  if (!isPaypalConfigured()) {
    return { demoMode: true, approveUrl: null, paypalOrderId: null };
  }

  const accessToken = await getPaypalAccessToken();
  const baseUrl = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '');

  // Neutral billing description — never include sensitive/adult keywords
  const payload = {
    intent: 'CAPTURE',
    purchase_units: [
      {
        reference_id: order.code,
        custom_id: order.code,
        description: `Voice Acting & Dubbing Service - Order #${order.code}`,
        amount: {
          currency_code: 'USD',
          value: Number(order.quote.totalUsd).toFixed(2),
        },
      },
    ],
    application_context: {
      brand_name: 'Sana Numachi Studio',
      landing_page: 'NO_PREFERENCE',
      user_action: 'PAY_NOW',
      return_url: `${baseUrl}/pedido/${order.code}?paypal=success`,
      cancel_url: `${baseUrl}/pedido/${order.code}?paypal=cancel`,
    },
  };

  const res = await fetch(`${getPaypalBaseUrl()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `PayPal error HTTP ${res.status}`);
  }

  const approveLink = (data.links || []).find((l) => l.rel === 'approve');
  return {
    demoMode: false,
    paypalOrderId: data.id,
    approveUrl: approveLink?.href || null,
  };
}

export async function capturePaypalOrder(paypalOrderId) {
  if (!isPaypalConfigured()) {
    return { demoMode: true, status: 'COMPLETED' };
  }

  const accessToken = await getPaypalAccessToken();
  const res = await fetch(`${getPaypalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || `PayPal capture HTTP ${res.status}`);
  }
  return { demoMode: false, status: data.status, raw: data };
}
