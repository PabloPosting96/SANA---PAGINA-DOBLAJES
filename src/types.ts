export type CurrencyCode = 'ARS' | 'MXN' | 'USD';

export type CommissionStatus = 'open' | 'limited' | 'closed';

export interface PackageItem {
  id: string;
  name: string;
  badge: string;
  description: string;
  priceUsd: number;
  includedWords: number;
  deliveryDays: string;
  art: string;
  features: string[];
}

export interface PricingConfig {
  pricePerWordUsd: number;
  pricePer30SecUsd: number;
  minOrderUsd: number;
  freeScriptPercent: number;
  commercialPercent: number;
  expressPercent: number;
  extraTakeUsd: number;
}

export interface ExchangeRates {
  ARS: number;
  MXN: number;
}

export interface PaymentInfo {
  dolarAppTag: string;
  mxClabe: string;
  mxBeneficiary: string;
  arAlias: string;
  binancePayId: string;
  usdtAddress: string;
  usdtNetwork: string;
}

export interface EnabledPayments {
  mercadopago: boolean;
  paypal: boolean;
  dolarapp: boolean;
  usdt: boolean;
}

export interface SocialLinks {
  twitch: string;
  youtube: string;
  x: string;
}

export interface PublicConfig {
  commissionStatus: CommissionStatus;
  exchangeRates: ExchangeRates;
  pricing: PricingConfig;
  packages: PackageItem[];
  paymentInfo: PaymentInfo;
  enabledPayments: EnabledPayments;
  socials: SocialLinks;
  integrations: {
    mpConfigured: boolean;
    paypalConfigured: boolean;
    discordConfigured: boolean;
    defaultPasswordActive: boolean;
  };
}

export interface VoiceDemo {
  id: string;
  title: string;
  category: string;
  language: string;
  durationLabel: string;
  description: string;
  audioUrl: string;
}

export interface OrderQuote {
  mode: 'package' | 'custom';
  packageId: string;
  packageName: string;
  measureType: 'words' | 'duration';
  wordCount: number;
  durationSeconds: number;
  extraTakes: number;
  ageConfirmed: boolean;
  freeScript: boolean;
  commercialUse: boolean;
  expressDelivery: boolean;
  breakdown: {
    baseUsd: number;
    extraTakesUsd: number;
    freeScriptUsd: number;
    commercialUsd: number;
    expressUsd: number;
  };
  totalUsd: number;
  totalArs: number;
  totalMxn: number;
}

export type OrderStatus =
  | 'pending_payment'
  | 'payment_review'
  | 'paid'
  | 'recording'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'review' | 'paid';

export interface OrderRecord {
  code: string;
  createdAt: string;
  updatedAt: string;
  clientName: string;
  clientEmail: string;
  clientDiscord: string;
  country: 'Argentina' | 'México' | 'Otro';
  voiceStyle: string;
  language: string;
  scriptText: string;
  actingNotes: string;
  scriptFileUrl: string | null;
  scriptFileName: string | null;
  quote: OrderQuote;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: string | null;
  paymentReference: string;
  paymentProofUrl: string | null;
  paypalOrderId: string | null;
  mpPreferenceId: string | null;
  mpPaymentId: string | null;
  adminNotes: string;
  deliveryUrl: string | null;
  deliveryFileName: string | null;
  deliveryNote: string;
  deliveredAt: string | null;
}

export interface AdminSettings extends PublicConfig {
  discordWebhookUrl: string;
}
