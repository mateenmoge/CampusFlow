import { QRCodeSVG } from 'qrcode.react'

/** Renders the existing ticket code as a scannable QR. Value is the real ticket_code. */
export default function QRCodeDisplay({ value, size = 168 }: { value: string; size?: number }) {
  return (
    <div className="rounded-2xl bg-white p-3 border border-line inline-block">
      <QRCodeSVG value={value} size={size} level="M" bgColor="#ffffff" fgColor="#101B35" />
    </div>
  )
}
