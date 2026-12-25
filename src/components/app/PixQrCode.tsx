import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export interface PixQrCodeProps {
  payload: string;
  amountLabel: string;
  recipientLabel?: string;
  size?: number;
  className?: string;
}

/**
 * Generates a high-contrast Pix QR Code 100% locally in the browser via `qrcode`.
 * Never sends the Pix payload to any external API or third-party image service.
 */
export function PixQrCode({
  payload,
  amountLabel,
  recipientLabel,
  size = 220,
  className = '',
}: PixQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!payload.trim()) {
      setDataUrl('');
      setFailed(false);
      return;
    }

    QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      margin: 3,
      width: Math.max(240, size * 2),
      color: {
        dark: '#1F1714',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataUrl('');
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [payload, size]);

  if (!payload.trim() || failed) return null;

  return (
    <figure
      data-testid="pix-qr-code"
      className={`inline-flex flex-col items-center gap-2.5 rounded-2xl bg-[#FFFFFF] border border-[#1F1714]/[0.12] p-4 shadow-[0_6px_22px_-10px_rgba(31,23,20,0.16)] ${className}`}
    >
      <div
        style={{ width: size, height: size }}
        className="rounded-xl bg-[#FFFFFF] flex items-center justify-center overflow-hidden"
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR Code Pix no valor de ${amountLabel}`}
            width={size}
            height={size}
            className="w-full h-full object-contain select-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="w-full h-full rounded-xl bg-[#F5F0E8] confeita-shimmer"
          />
        )}
      </div>

      <figcaption className="text-center space-y-0.5">
        <p className="text-sm font-bold text-[#1F1714] tabular-nums">
          Valor exato: {amountLabel}
        </p>
        {recipientLabel && (
          <p className="text-xs font-medium text-[#5C504A] truncate max-w-[230px]">
            {recipientLabel}
          </p>
        )}
      </figcaption>
    </figure>
  );
}
