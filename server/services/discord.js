export function getDiscordWebhookUrl(settings) {
  return (settings?.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL || '').trim();
}

const EVENT_STYLES = {
  order_created: { title: '🐸 Nuevo pedido de doblaje recibido', color: 0x34d399 },
  proof_submitted: { title: '🧾 Comprobante de pago enviado para revisar', color: 0xfbbf24 },
  payment_confirmed: { title: '✅ Pago confirmado automáticamente', color: 0x22c55e },
  order_delivered: { title: '🎙️ Pedido marcado como entregado', color: 0xa78bfa },
  test: { title: '🔔 Prueba de conexión — Sana Numachi Doblajes', color: 0x34d399 },
};

export async function sendDiscordNotification(event, order, settings, extraNote = '') {
  const webhookUrl = getDiscordWebhookUrl(settings);
  if (!webhookUrl) {
    return { sent: false, reason: 'Webhook de Discord no configurado' };
  }

  const style = EVENT_STYLES[event] || { title: 'Actualización de pedido', color: 0x34d399 };
  const baseUrl = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '');

  try {
    let payload;
    if (event === 'test') {
      payload = {
        username: 'Sapito · Doblajes Sana',
        embeds: [
          {
            title: style.title,
            description: 'La integración con Discord funciona correctamente. Cada vez que entre un pedido o pago, te va a llegar un aviso acá.',
            color: style.color,
            timestamp: new Date().toISOString(),
          },
        ],
      };
    } else {
      const scriptPreview = (order.scriptText || '').trim().slice(0, 220);
      const flags = [
        order.quote?.freeScript ? 'Guion Libre (+18 confirmado)' : 'Guion Estándar',
        order.quote?.commercialUse ? 'Uso Comercial' : null,
        order.quote?.expressDelivery ? 'Entrega Exprés' : null,
      ].filter(Boolean).join(' · ');

      payload = {
        username: 'Sapito · Doblajes Sana',
        embeds: [
          {
            title: `${style.title} — ${order.code}`,
            description: extraNote || `Link del pedido: ${baseUrl}/pedido/${order.code}`,
            color: style.color,
            fields: [
              { name: 'Cliente', value: `${order.clientName} (${order.country})`, inline: true },
              { name: 'Contacto', value: `${order.clientEmail}${order.clientDiscord ? `\nDiscord: ${order.clientDiscord}` : ''}`, inline: true },
              { name: 'Total', value: `$${order.quote?.totalUsd} USD / $${order.quote?.totalArs} ARS / $${order.quote?.totalMxn} MXN`, inline: true },
              { name: 'Servicio', value: `${order.quote?.packageName || 'Pedido'} (${order.voiceStyle || 'Estándar'})`, inline: true },
              { name: 'Modalidad', value: flags, inline: true },
              { name: 'Estado Pago', value: `${order.paymentStatus} (${order.paymentMethod || 'Sin elegir'})`, inline: true },
              ...(scriptPreview
                ? [{ name: 'Extracto del guion', value: `\`\`\`${scriptPreview}${order.scriptText.length > 220 ? '...' : ''}\`\`\`` }]
                : []),
            ],
            timestamp: new Date().toISOString(),
          },
        ],
      };
    }

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { sent: false, reason: `Discord respondió HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err?.message || 'Error de red enviando a Discord' };
  }
}
