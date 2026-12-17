import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { readStore, updateStore, UPLOAD_SUBDIRS } from '../db.js';
import { createSessionToken, requireAdmin, verifyPassword, isDefaultPasswordActive } from '../auth.js';
import { sendDiscordNotification, getDiscordWebhookUrl } from '../services/discord.js';
import { isMpConfigured } from '../services/mercadopago.js';
import { isPaypalConfigured } from '../services/paypal.js';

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

const deliveryUpload = multer({
  storage: makeStorage(UPLOAD_SUBDIRS.deliveries),
  limits: { fileSize: 80 * 1024 * 1024 },
});

const demoUpload = multer({
  storage: makeStorage(UPLOAD_SUBDIRS.demos),
  limits: { fileSize: 25 * 1024 * 1024 },
});

router.post('/login', (req, res) => {
  const password = req.body?.password || '';
  if (!verifyPassword(password)) {
    return res.status(401).json({ error: 'Contraseña incorrecta' });
  }
  const token = createSessionToken();
  return res.json({ token });
});

router.get('/orders', requireAdmin, (_req, res) => {
  const store = readStore();
  res.json({ orders: store.orders });
});

router.patch('/orders/:code', requireAdmin, async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const body = req.body || {};

  let updatedOrder = null;
  let becamePaid = false;

  updateStore((draft) => {
    const target = draft.orders.find((o) => o.code.toUpperCase() === code);
    if (!target) return draft;

    if (body.paymentStatus) {
      if (body.paymentStatus === 'paid' && target.paymentStatus !== 'paid') {
        becamePaid = true;
      }
      target.paymentStatus = body.paymentStatus;
      if (body.paymentStatus === 'paid' && (target.status === 'pending_payment' || target.status === 'payment_review')) {
        target.status = 'paid';
      }
    }
    if (body.status) {
      target.status = body.status;
    }
    if (typeof body.adminNotes === 'string') {
      target.adminNotes = body.adminNotes;
    }
    if (typeof body.deliveryUrl === 'string') {
      target.deliveryUrl = body.deliveryUrl.trim() || null;
    }
    if (typeof body.deliveryNote === 'string') {
      target.deliveryNote = body.deliveryNote;
    }
    if (target.status === 'delivered' && !target.deliveredAt) {
      target.deliveredAt = new Date().toISOString();
    }
    target.updatedAt = new Date().toISOString();
    updatedOrder = target;
    return draft;
  });

  if (!updatedOrder) {
    return res.status(404).json({ error: 'Pedido no encontrado' });
  }

  if (becamePaid) {
    const store = readStore();
    await sendDiscordNotification('payment_confirmed', updatedOrder, store.settings);
  }

  return res.json({ order: updatedOrder });
});

router.post('/orders/:code/deliver', requireAdmin, deliveryUpload.single('deliveryFile'), async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const externalUrl = String(req.body?.deliveryUrl || '').trim();
  const deliveryNote = String(req.body?.deliveryNote || '').trim();

  if (!req.file && !externalUrl) {
    return res.status(400).json({ error: 'Subí el archivo final de audio o pegá un enlace de descarga.' });
  }

  let updatedOrder = null;
  updateStore((draft) => {
    const target = draft.orders.find((o) => o.code.toUpperCase() === code);
    if (!target) return draft;

    target.deliveryUrl = req.file ? `/uploads/deliveries/${req.file.filename}` : externalUrl;
    target.deliveryFileName = req.file ? req.file.originalname : null;
    target.deliveryNote = deliveryNote;
    target.status = 'delivered';
    target.paymentStatus = 'paid';
    target.deliveredAt = new Date().toISOString();
    target.updatedAt = target.deliveredAt;
    updatedOrder = target;
    return draft;
  });

  if (!updatedOrder) {
    return res.status(404).json({ error: 'Pedido no encontrado' });
  }

  const store = readStore();
  await sendDiscordNotification('order_delivered', updatedOrder, store.settings);

  return res.json({ order: updatedOrder });
});

router.get('/settings', requireAdmin, (_req, res) => {
  const store = readStore();
  res.json({
    settings: store.settings,
    integrations: {
      mpConfigured: isMpConfigured(),
      paypalConfigured: isPaypalConfigured(),
      discordConfigured: Boolean(getDiscordWebhookUrl(store.settings)),
      defaultPasswordActive: isDefaultPasswordActive(),
    },
  });
});

router.put('/settings', requireAdmin, (req, res) => {
  const incoming = req.body || {};
  const nextStore = updateStore((draft) => {
    if (incoming.commissionStatus) {
      draft.settings.commissionStatus = incoming.commissionStatus;
    }
    if (incoming.exchangeRates) {
      draft.settings.exchangeRates = {
        ARS: Math.max(1, Number(incoming.exchangeRates.ARS) || draft.settings.exchangeRates.ARS),
        MXN: Math.max(1, Number(incoming.exchangeRates.MXN) || draft.settings.exchangeRates.MXN),
      };
    }
    if (incoming.pricing) {
      const p = incoming.pricing;
      draft.settings.pricing = {
        pricePerWordUsd: Math.max(0.01, Number(p.pricePerWordUsd) || draft.settings.pricing.pricePerWordUsd),
        pricePer30SecUsd: Math.max(1, Number(p.pricePer30SecUsd) || draft.settings.pricing.pricePer30SecUsd),
        minOrderUsd: Math.max(1, Number(p.minOrderUsd) || draft.settings.pricing.minOrderUsd),
        freeScriptPercent: Math.max(0, Number(p.freeScriptPercent ?? draft.settings.pricing.freeScriptPercent)),
        commercialPercent: Math.max(0, Number(p.commercialPercent ?? draft.settings.pricing.commercialPercent)),
        expressPercent: Math.max(0, Number(p.expressPercent ?? draft.settings.pricing.expressPercent)),
        extraTakeUsd: Math.max(0, Number(p.extraTakeUsd ?? draft.settings.pricing.extraTakeUsd)),
      };
    }
    if (Array.isArray(incoming.packages)) {
      draft.settings.packages = incoming.packages.map((pkg) => ({
        ...pkg,
        priceUsd: Math.max(1, Number(pkg.priceUsd) || 10),
        includedWords: Math.max(0, Number(pkg.includedWords) || 0),
      }));
    }
    if (incoming.paymentInfo) {
      draft.settings.paymentInfo = {
        ...draft.settings.paymentInfo,
        ...incoming.paymentInfo,
      };
    }
    if (typeof incoming.discordWebhookUrl === 'string') {
      draft.settings.discordWebhookUrl = incoming.discordWebhookUrl.trim();
    }
    if (incoming.enabledPayments && typeof incoming.enabledPayments === 'object') {
      draft.settings.enabledPayments = {
        mercadopago: Boolean(incoming.enabledPayments.mercadopago),
        paypal: Boolean(incoming.enabledPayments.paypal),
        dolarapp: Boolean(incoming.enabledPayments.dolarapp),
        usdt: Boolean(incoming.enabledPayments.usdt),
      };
    }
    if (incoming.socials) {
      draft.settings.socials = {
        ...draft.settings.socials,
        ...incoming.socials,
      };
    }
    return draft;
  });

  res.json({ settings: nextStore.settings });
});

router.post('/demos', requireAdmin, demoUpload.single('audioFile'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Adjuntá un archivo .mp3, .wav o .ogg.' });
  }
  const title = String(req.body?.title || '').trim() || 'Nueva Muestra de Voz';
  const category = String(req.body?.category || '').trim() || 'Actuación';
  const language = String(req.body?.language || '').trim() || 'Español';
  const durationLabel = String(req.body?.durationLabel || '').trim() || '0:15';
  const description = String(req.body?.description || '').trim() || 'Muestra subida desde el panel de Sana.';

  const newDemo = {
    id: `demo-${Date.now()}`,
    title,
    category,
    language,
    durationLabel,
    description,
    audioUrl: `/uploads/demos/${req.file.filename}`,
  };

  updateStore((draft) => {
    draft.demos.unshift(newDemo);
    return draft;
  });

  return res.status(201).json({ demo: newDemo });
});

router.delete('/demos/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id || '').trim();
  let removed = null;

  updateStore((draft) => {
    const idx = draft.demos.findIndex((d) => d.id === id);
    if (idx !== -1) {
      removed = draft.demos[idx];
      draft.demos.splice(idx, 1);
    }
    return draft;
  });

  if (!removed) {
    return res.status(404).json({ error: 'Muestra no encontrada' });
  }

  if (removed.audioUrl?.startsWith('/uploads/demos/')) {
    const filePath = path.join(UPLOAD_SUBDIRS.demos, path.basename(removed.audioUrl));
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // ignore cleanup failure
      }
    }
  }

  return res.json({ deleted: id });
});

router.post('/discord/test', requireAdmin, async (req, res) => {
  const store = readStore();
  const overrideUrl = typeof req.body?.discordWebhookUrl === 'string' ? req.body.discordWebhookUrl.trim() : '';
  const effectiveSettings = overrideUrl
    ? { ...store.settings, discordWebhookUrl: overrideUrl }
    : store.settings;

  const result = await sendDiscordNotification('test', null, effectiveSettings);
  if (!result.sent) {
    return res.status(400).json({ error: result.reason || 'No se pudo enviar la prueba a Discord' });
  }
  return res.json({ ok: true });
});

export default router;
