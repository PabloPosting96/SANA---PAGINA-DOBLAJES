# Sana Numachi — Estudio de Doblaje y Actuación de Voz

Aplicación web full-stack para gestionar comisiones de doblaje y locución de **Sana Numachi** (`sana_rana_vt`), con cotizador híbrido, demos de voz con PNGTuber interactivo, pagos nacionales e internacionales (MercadoPago, PayPal, DolarApp/SPEI México y USDT), avisos por Discord y Panel Admin privado.

## Cómo correrlo en tu PC

```bash
npm install
npm run dev
```

- Web pública: `http://localhost:5173`
- Seguimiento de pedidos: `http://localhost:5173/seguir`
- Panel Admin: `http://localhost:5173/admin` (clave inicial en `.env`: `sana2026`)

## Configurar pagos reales y Discord

Editá el archivo `.env` (basado en `.env.example`):

1. **MercadoPago (Argentina - ARS):**
   - Creá una aplicación en MercadoPago Developers y pegá tu `MP_ACCESS_TOKEN`.
   - Mientras esté vacío, funciona en **Modo Prueba interactivo** para testear todo el flujo.
2. **PayPal (México y Global - USD):**
   - Creá una app REST en PayPal Developer y completá `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` y `PAYPAL_MODE` (`sandbox` o `live`).
3. **Discord Webhook (avisos instantáneos):**
   - En tu servidor privado de Discord: *Editar canal → Integraciones → Webhooks → Copiar URL*.
   - Pegalo en `DISCORD_WEBHOOK_URL` en `.env` o directamente desde el **Panel Admin → Pagos y Discord** (con botón de prueba incluido).
4. **DolarApp / SPEI (México) y USDT:**
   - Editá el `$tag`, CLABE, Alias y Wallet USDT directamente desde el **Panel Admin → Pagos y Discord**.

## Producción (Build y Deploy en Render / Railway)

```bash
npm run build
npm start
```

El servidor Express sirve tanto la API (`/api/*`) como los archivos estáticos compilados en `dist/`.
