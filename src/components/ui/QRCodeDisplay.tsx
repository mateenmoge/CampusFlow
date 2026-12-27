import { QRCodeSVG } from 'qrcode.react'

/**
 * Renders the real ticket code as a scannable QR. Ink on paper, square modules,
 * no styling that could hurt contrast at the door.
 */
export default function QRCodeDisplay({ value, size = 168, bare = false }: { value: string; size?: number; bare?: boolean }) {
  const qr = <QRCodeSVG value={value} size={size} level="M" bgColor="#ffffff" fgColor="#1e1a15" />
  if (bare) return qr
  return <div className="inline-block rounded border border-line bg-white p-2.5">{qr}</div>
}
