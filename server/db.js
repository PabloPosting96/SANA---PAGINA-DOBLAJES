import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ensureDemoAudioFiles } from './scripts/generateDemos.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STORAGE_BASE = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : __dirname;

export const SERVER_ROOT = __dirname;
export const DATA_DIR = path.join(STORAGE_BASE, 'data');
export const STORE_PATH = path.join(DATA_DIR, 'store.json');
export const UPLOADS_DIR = path.join(STORAGE_BASE, 'uploads');
export const UPLOAD_SUBDIRS = {
  demos: path.join(UPLOADS_DIR, 'demos'),
  scripts: path.join(UPLOADS_DIR, 'scripts'),
  proofs: path.join(UPLOADS_DIR, 'proofs'),
  deliveries: path.join(UPLOADS_DIR, 'deliveries'),
};

export function createDefaultData() {
  return {
    settings: {
      commissionStatus: 'open',
      exchangeRates: {
        ARS: 1200,
        MXN: 20,
      },
      pricing: {
        pricePerWordUsd: 0.12,
        pricePer30SecUsd: 10,
        minOrderUsd: 10,
        freeScriptPercent: 35,
        commercialPercent: 40,
        expressPercent: 50,
        extraTakeUsd: 6,
      },
      packages: [
        {
          id: 'saludo',
          name: 'Saludo / Alerta de Stream',
          badge: 'Rápido',
          description: 'Saludos personalizados, alertas de Twitch/Kick, cumpleaños o dedicatorias con la voz de Sana.',
          priceUsd: 12,
          includedWords: 40,
          deliveryDays: '2-3 días',
          art: '/art/sana-hug-frog.png',
          features: ['Hasta 40 palabras', 'WAV + MP3 alta calidad', '2 tomas incluidas'],
        },
        {
          id: 'escena',
          name: 'Escena / Personaje',
          badge: 'Más pedido',
          description: 'Diálogos actuados para animaciones, fandubs, novelas visuales, TikToks o sketches.',
          priceUsd: 25,
          includedWords: 150,
          deliveryDays: '3-5 días',
          art: '/art/sana-hoodie.png',
          features: ['Hasta 150 palabras', 'Actuación con matices', 'Edición limpia sin ruido'],
        },
        {
          id: 'juego',
          name: 'Pack Videojuego / Lore',
          badge: 'Pro',
          description: 'Líneas de combate, menús, NPCs, cinemáticas o narración completa para tu juego indie.',
          priceUsd: 55,
          includedWords: 400,
          deliveryDays: '5-7 días',
          art: '/art/sana-fierce.png',
          features: ['Hasta 400 palabras', 'Archivos separados por línea', '1 revisión de tono'],
        },
        {
          id: 'libre',
          name: 'Cotización a Medida',
          badge: 'Flexible',
          description: 'Calculá por cantidad exacta de palabras o minutos de audio con los extras que necesites.',
          priceUsd: 10,
          includedWords: 0,
          deliveryDays: 'Según guion',
          art: '/art/sana-think.png',
          features: ['Por palabra o duración', 'Opciones comerciales y exprés', 'Modalidad Guion Libre opcional'],
        },
      ],
      paymentInfo: {
        dolarAppTag: '$sananumachi',
        mxClabe: '000000000000000000 (Configurar en Admin)',
        mxBeneficiary: 'Sana Numachi',
        arAlias: 'sana.numachi.mp',
        binancePayId: 'Configurar en Admin',
        usdtAddress: 'TConfigurarWalletEnPanelAdmin',
        usdtNetwork: 'TRC20 / BEP20',
      },
      discordWebhookUrl: '',
      enabledPayments: {
        mercadopago: true,
        paypal: true,
        dolarapp: true,
        usdt: true,
      },
      socials: {
        twitch: 'https://www.twitch.tv/sana_rana_vt',
        youtube: 'https://www.youtube.com/@Sana_Numachi',
        x: 'https://x.com/Sana_Numachi',
      },
    },
    demos: [
      {
        id: 'demo-1',
        title: 'Energía VTuber / Saludo Ranita',
        category: 'Alegre & Caótica',
        language: 'Español Argentino',
        durationLabel: '0:04',
        description: 'Muestra base de tono energético y cercano para alertas, intros y saludos. (Audio demo de estudio listo para reemplazar en Admin).',
        audioUrl: '/uploads/demos/demo-1.wav',
      },
      {
        id: 'demo-2',
        title: 'Escena Dramática / Anime',
        category: 'Interpretación',
        language: 'Español Neutro',
        durationLabel: '0:04',
        description: 'Rango emocional contenido e intenso ideal para doblajes de anime, cómics y escenas narrativas.',
        audioUrl: '/uploads/demos/demo-2.wav',
      },
      {
        id: 'demo-3',
        title: 'Personaje Videojuego Indie',
        category: 'Game VO',
        language: 'Español Neutro / Inglés',
        durationLabel: '0:04',
        description: 'Líneas cortas de acción, menú y diálogos interactivos con entrega limpia lista para motor de juego.',
        audioUrl: '/uploads/demos/demo-3.wav',
      },
      {
        id: 'demo-4',
        title: 'Locución Suave / Guaraní & Chill',
        category: 'Suave / Narrativa',
        language: 'Español / Guaraní',
        durationLabel: '0:04',
        description: 'Registro cálido, relajado y expresivo para relatos, lore, audiolibros o proyectos íntimos.',
        audioUrl: '/uploads/demos/demo-4.wav',
      },
    ],
    orders: [],
  };
}

export function ensureStorage() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const dir of Object.values(UPLOAD_SUBDIRS)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  ensureDemoAudioFiles(false, UPLOAD_SUBDIRS.demos);

  if (!fs.existsSync(STORE_PATH)) {
    writeStore(createDefaultData());
  }
}

export function readStore() {
  ensureStorage();
  const raw = fs.readFileSync(STORE_PATH, 'utf8').replace(/^\uFEFF/, '');
  const data = JSON.parse(raw);
  const defaults = createDefaultData();
  return {
    settings: {
      ...defaults.settings,
      ...(data.settings || {}),
      exchangeRates: { ...defaults.settings.exchangeRates, ...(data.settings?.exchangeRates || {}) },
      pricing: { ...defaults.settings.pricing, ...(data.settings?.pricing || {}) },
      paymentInfo: { ...defaults.settings.paymentInfo, ...(data.settings?.paymentInfo || {}) },
      enabledPayments: { ...defaults.settings.enabledPayments, ...(data.settings?.enabledPayments || {}) },
      socials: { ...defaults.settings.socials, ...(data.settings?.socials || {}) },
      packages: Array.isArray(data.settings?.packages) && data.settings.packages.length > 0
        ? data.settings.packages
        : defaults.settings.packages,
    },
    demos: Array.isArray(data.demos) ? data.demos : defaults.demos,
    orders: Array.isArray(data.orders) ? data.orders : [],
  };
}

export function writeStore(data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempPath = `${STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

export function updateStore(mutator) {
  const store = readStore();
  const next = mutator(store) || store;
  writeStore(next);
  return next;
}
