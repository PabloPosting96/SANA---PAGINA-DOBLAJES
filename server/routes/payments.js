import express from 'express';
import { readStore, updateStore } from '../db.js';
import { createMpPreference, fetchMpPayment } from '../services/mercadopago.js';
import { createPaypalOrder, capturePaypalOrder } from '../services/paypal.js';
import { sendDiscordNotification } from '../services/discord.js';

const router = express.Router();

function markOrderPaid(code, method, referenceField = {}) {
  let updated = null;
  updateStore((draft) => {
    const target = draft.orders.find((o) => o.code.toUpperCase() === code.toUpperCase());
    if (target) {
      const wasPaid = target.paymentStatus === 'paid';
      target.paymentStatus = 'paid';
      target.paymentMethod = method;
      if (target.status === 'pending_payment' || target.status === 'payment_review') {
        target.status = 'paid';
      }
      Object.assign(target, referenceField);
      target.updatedAt = new Date().toISOString();
      updated = { order: target, newlyPaid: !wasPaid };
    }
    return draft;
  });
  return updated;
}

router.post('/mercadopago/create', async (req, res) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const store = readStore();
    if (store.settings.enabledPayments?.mercadopago === false) {
      return res.status(400).json({ error: 'MercadoPago está desactivado temporalmente.' });
    }
    const order = store.orders.find((o) => o.code.toUpperCase() === code);
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

    const pref = await createMpPreference(order);
    if (pref.preferenceId) {
      updateStore((draft) => {
        const target = draft.orders.find((o) => o.code.toUpperCase() === code);
        if (target) {
          target.mpPreferenceId = pref.preferenceId;
          target.paymentMethod = 'mercadopago';
          target.updatedAt = new Date().toISOString();
        }
        return draft;
      });
    }
    return res.json(pref);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error creando preferencia de MercadoPago' });
  }
});

router.post('/mercadopago/webhook', async (req, res) => {
  try {
    const paymentId = req.body?.data?.id || req.query?.['data.id'] || req.query?.id;
    const topic = req.body?.type || req.query?.topic || req.query?.type;
    if (paymentId && (topic === 'payment' || !topic)) {
      const payment = await fetchMpPayment(paymentId);
      if (payment && payment.status === 'approved' && payment.external_reference) {
        const result = markOrderPaid(payment.external_reference, 'mercadopago', {
          mpPaymentId: String(payment.id),
          paymentReference: `MP #${payment.id}`,
        });
        if (result?.newlyPaid) {
          const store = readStore();
          await sendDiscordNotification('payment_confirmed', result.order, store.settings);
        }
      }
    }
    return res.sendStatus(200);
  } catch {
    return res.sendStatus(200);
  }
});

router.post('/mercadopago/demo-confirm', async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const currentStore = readStore();
  if (currentStore.settings.enabledPayments?.mercadopago === false) {
    return res.status(400).json({ error: 'MercadoPago está desactivado temporalmente.' });
  }
  const result = markOrderPaid(code, 'mercadopago', {
    paymentReference: 'MP-DEMO-APROBADO',
  });
  if (!result) return res.status(404).json({ error: 'Pedido no encontrado' });

  if (result.newlyPaid) {
    const store = readStore();
    await sendDiscordNotification('payment_confirmed', result.order, store.settings);
  }
  return res.json({ order: result.order, demoMode: true });
});

router.post('/paypal/create', async (req, res) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const store = readStore();
    if (store.settings.enabledPayments?.paypal === false) {
      return res.status(400).json({ error: 'PayPal está desactivado temporalmente.' });
    }
    const order = store.orders.find((o) => o.code.toUpperCase() === code);
    if (!order) return res.status(404).json({ error: 'Pedido no encontrado' });

    const pp = await createPaypalOrder(order);
    if (pp.paypalOrderId) {
      updateStore((draft) => {
        const target = draft.orders.find((o) => o.code.toUpperCase() === code);
        if (target) {
          target.paypalOrderId = pp.paypalOrderId;
          target.paymentMethod = 'paypal';
          target.updatedAt = new Date().toISOString();
        }
        return draft;
      });
    }
    return res.json(pp);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error creando orden en PayPal' });
  }
});

router.post('/paypal/capture', async (req, res) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const paypalOrderId = String(req.body?.paypalOrderId || '').trim();
    if (!code || !paypalOrderId) {
      return res.status(400).json({ error: 'Faltan parámetros de PayPal' });
    }

    const cap = await capturePaypalOrder(paypalOrderId);
    if (cap.status !== 'COMPLETED') {
      return res.status(400).json({ error: `Estado PayPal: ${cap.status}` });
    }

    const result = markOrderPaid(code, 'paypal', {
      paypalOrderId,
      paymentReference: `PayPal #${paypalOrderId}`,
    });
    if (!result) return res.status(404).json({ error: 'Pedido no encontrado' });

    if (result.newlyPaid) {
      const store = readStore();
      await sendDiscordNotification('payment_confirmed', result.order, store.settings);
    }
    return res.json({ order: result.order });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error capturando pago de PayPal' });
  }
});

router.post('/paypal/demo-confirm', async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const currentStore = readStore();
  if (currentStore.settings.enabledPayments?.paypal === false) {
    return res.status(400).json({ error: 'PayPal está desactivado temporalmente.' });
  }
  const result = markOrderPaid(code, 'paypal', {
    paymentReference: 'PAYPAL-DEMO-COMPLETED',
  });
  if (!result) return res.status(404).json({ error: 'Pedido no encontrado' });

  if (result.newlyPaid) {
    const store = readStore();
    await sendDiscordNotification('payment_confirmed', result.order, store.settings);
  }
  return res.json({ order: result.order, demoMode: true });
});

export default router;
