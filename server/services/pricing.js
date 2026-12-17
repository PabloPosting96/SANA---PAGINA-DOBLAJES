export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function calculateOrderQuote(input, settings) {
  const pricing = settings.pricing;
  const rates = settings.exchangeRates;
  const packages = settings.packages || [];

  const mode = input.mode === 'custom' ? 'custom' : 'package';
  const measureType = input.measureType === 'duration' ? 'duration' : 'words';
  const wordCount = Math.max(1, Math.min(20000, Math.round(Number(input.wordCount) || 50)));
  const durationSeconds = Math.max(5, Math.min(3600, Math.round(Number(input.durationSeconds) || 30)));
  const extraTakes = Math.max(0, Math.min(10, Math.round(Number(input.extraTakes) || 0)));

  const ageConfirmed = input.ageConfirmed === true || input.ageConfirmed === 'true';
  const freeScript = ageConfirmed && (input.freeScript === true || input.freeScript === 'true');
  const commercialUse = input.commercialUse === true || input.commercialUse === 'true';
  const expressDelivery = input.expressDelivery === true || input.expressDelivery === 'true';

  let baseUsd = 0;
  let selectedPackage = null;
  let label = '';

  if (mode === 'package') {
    selectedPackage = packages.find((p) => p.id === input.packageId && p.id !== 'libre') || packages[0];
    baseUsd = Number(selectedPackage?.priceUsd || pricing.minOrderUsd);
    label = selectedPackage?.name || 'Paquete Estándar';
  } else {
    if (measureType === 'duration') {
      const blocks = Math.max(1, Math.ceil(durationSeconds / 30));
      baseUsd = Math.max(pricing.minOrderUsd, blocks * pricing.pricePer30SecUsd);
      label = `Cotización por duración (${durationSeconds}s)`;
    } else {
      baseUsd = Math.max(pricing.minOrderUsd, wordCount * pricing.pricePerWordUsd);
      label = `Cotización por palabras (${wordCount} palabras)`;
    }
  }

  baseUsd = round2(baseUsd);
  const extraTakesUsd = round2(extraTakes * pricing.extraTakeUsd);

  const freeScriptUsd = freeScript ? round2(baseUsd * (pricing.freeScriptPercent / 100)) : 0;
  const commercialUsd = commercialUse ? round2(baseUsd * (pricing.commercialPercent / 100)) : 0;
  const expressUsd = expressDelivery ? round2(baseUsd * (pricing.expressPercent / 100)) : 0;

  const totalUsd = round2(baseUsd + extraTakesUsd + freeScriptUsd + commercialUsd + expressUsd);
  const totalArs = Math.round(totalUsd * Number(rates.ARS || 1200));
  const totalMxn = Math.round(totalUsd * Number(rates.MXN || 20));

  return {
    mode,
    packageId: selectedPackage ? selectedPackage.id : 'libre',
    packageName: label,
    measureType,
    wordCount,
    durationSeconds,
    extraTakes,
    ageConfirmed,
    freeScript,
    commercialUse,
    expressDelivery,
    breakdown: {
      baseUsd,
      extraTakesUsd,
      freeScriptUsd,
      commercialUsd,
      expressUsd,
    },
    totalUsd,
    totalArs,
    totalMxn,
  };
}
