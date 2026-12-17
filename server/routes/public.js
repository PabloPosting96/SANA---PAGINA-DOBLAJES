import express from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { readStore, updateStore, UPLOAD_SUBDIRS } from '../db.js';
import { calculateOrderQuote } from '../services/pricing.js';
import { getDiscordWebhookUrl, sendDiscordNotification } from '../services/discord.js';
import { isMpConfigured } from '../services/mercadopago.js';
import { isPaypalConfigured } from '../services/paypal.js';
import { isDefaultPasswordActive } from '../auth.js';

const router = express.Router();

function makeStorage(destDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, destDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 10);
      const rand = crypto.randomBytes(4).toString('hex');
      cb(null, `${Date.now()}-${rand}${ext}`);
    },
  });
}

const scriptUpload = multer({
  storage: makeStorage(UPLOAD_SUBDIRS.scripts),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const proofUpload = multer({
  storage: makeStorage(UPLOAD_SUBDIRS.proofs),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function generateOrderCode(existingOrders) {
  const used = new Set(existingOrders.map((o) => o.code));
  for (let i = 0; i < 20; i++) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `SN-${num}`;
    if (!used.has(code)) return code;
  }
  return `SN-${Date.now().toString().slice(-5)}`;
}

export function sanitizePublicConfig(store) {
  const { settings } = store;
  return {
    commissionStatus: settings.commissionStatus,
    exchangeRates: settings.exchangeRates,
    pricing: settings.pricing,
    packages: settings.packages,
    paymentInfo: settings.paymentInfo,
    enabledPayments: settings.enabledPayments,
    socials: settings.socials,
    integrations: {
      mpConfigured: isMpConfigured(),
      paypalConfigured: isPaypalConfigured(),
      discordConfigured: Boolean(getDiscordWebhookUrl(settings)),
      defaultPasswordActive: isDefaultPasswordActive(),
    },
  };
}

router.get('/config', (_req, res) => {
  const store = readStore();
  res.json(sanitizePublicConfig(store));
});

router.get('/demos', (_req, res) => {
  const store = readStore();
  res.json({ demos: store.demos });
});

router.post('/orders', scriptUpload.single('scriptFile'), async (req, res) => {
  try {
    const store = readStore();
    if (store.settings.commissionStatus === 'closed') {
      return res.status(400).json({ error: 'Las comisiones de Sana están cerradas temporalmente.' });
    }

    const body = req.body || {};
    const clientName = String(body.clientName || '').trim();
    const clientEmail = String(body.clientEmail || '').trim();
    const clientDiscord = String(body.clientDiscord || '').trim();
    const country = ['Argentina', 'México', 'Otro'].includes(body.country) ? body.country : 'Otro';
    const voiceStyle = String(body.voiceStyle || 'Natural / VTuber').trim();
    const language = String(body.language || 'Español Neutro').trim();
    const scriptText = String(body.scriptText || '').trim();
    const actingNotes = String(body.actingNotes || '').trim();

    if (!clientName || !clientEmail) {
      return res.status(400).json({ error: 'Nombre y correo electrónico son obligatorios.' });
    }
    if (!scriptText && !req.file) {
      return res.status(400).json({ error: 'Escribí el guion o adjuntá un archivo de referencia.' });
    }

    const quote = calculateOrderQuote(body, store.settings);
    const code = generateOrderCode(store.orders);
    const now = new Date().toISOString();

    const newOrder = {
      code,
      createdAt: now,
      updatedAt: now,
      clientName,
      clientEmail,
      clientDiscord,
      country,
      voiceStyle,
      language,
      scriptText,
      actingNotes,
      scriptFileUrl: req.file ? `/uploads/scripts/${req.file.filename}` : null,
      scriptFileName: req.file ? req.file.originalname : null,
      quote,
      status: 'pending_payment', // pending_payment -> payment_review -> paid -> recording -> delivered -> cancelled
      paymentStatus: 'unpaid',   // unpaid -> review -> paid
      paymentMethod: null,
      paymentReference: '',
      paymentProofUrl: null,
      paypalOrderId: null,
      mpPreferenceId: null,
      mpPaymentId: null,
      adminNotes: '',
      deliveryUrl: null,
      deliveryFileName: null,
      deliveryNote: '',
      deliveredAt: null,
    };

    updateStore((draft) => {
      draft.orders.unshift(newOrder);
      return draft;
    });

    await sendDiscordNotification('order_created', newOrder, store.settings);

    return res.status(201).json({ order: newOrder });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error al crear el pedido' });
  }
});

router.get('/orders/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const store = readStore();
  const order = store.orders.find((o) => o.code.toUpperCase() === code);
  if (!order) {
    return res.status(404).json({ error: `No encontramos ningún pedido con el código ${code}` });
  }

  return res.json({
    order,
    paymentInfo: store.settings.paymentInfo,
    enabledPayments: store.settings.enabledPayments,
    integrations: {
      mpConfigured: isMpConfigured(),
      paypalConfigured: isPaypalConfigured(),
    },
  });
});

router.post('/orders/:code/proof', proofUpload.single('proofFile'), async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    const method = ['dolarapp', 'usdt', 'mercadopago_manual'].includes(req.body?.method)
      ? req.body.method
      : 'dolarapp';
    const reference = String(req.body?.reference || '').trim();

    if (!reference && !req.file) {
      return res.status(400).json({ error: 'Ingresá el ID/referencia de transferencia o adjuntá una captura.' });
    }

    const store = readStore();
    if (
      (method === 'dolarapp' && store.settings.enabledPayments?.dolarapp === false) ||
      (method === 'usdt' && store.settings.enabledPayments?.usdt === false)
    ) {
      return res.status(400).json({ error: 'Este método de pago está desactivado temporalmente.' });
    }
    const exists = store.orders.find((o) => o.code.toUpperCase() === code);
    if (!exists) {
      return res.status(404).json({ error: 'Pedido no encontrado' });
    }

    let updatedOrder = null;
    updateStore((draft) => {
      const target = draft.orders.find((o) => o.code.toUpperCase() === code);
      if (target) {
        target.paymentMethod = method;
        target.paymentReference = reference;
        if (req.file) {
          target.paymentProofUrl = `/uploads/proofs/${req.file.filename}`;
        }
        target.paymentStatus = 'review';
        if (target.status === 'pending_payment') {
          target.status = 'payment_review';
        }
        target.updatedAt = new Date().toISOString();
        updatedOrder = target;
      }
      return draft;
    });

    await sendDiscordNotification('proof_submitted', updatedOrder, store.settings);

    return res.json({ order: updatedOrder });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Error al registrar comprobante' });
  }
});

export default router;
