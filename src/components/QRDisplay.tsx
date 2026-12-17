import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QRDisplayProps {
  value: string;
  label?: string;
}

export default function QRDisplay({ value, label }: QRDisplayProps) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl('');
      return;
    }
    QRCode.toDataURL(value, {
      width: 180,
      margin: 2,
      color: {
        dark: '#090c10',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) return null;

  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-white/15 bg-white p-2.5 text-center">
      <img src={dataUrl} alt={label || 'Código QR'} className="h-32 w-32" />
      {label && <span className="mt-1 text-[10px] font-mono text-zinc-700">{label}</span>}
    </div>
  );
}
