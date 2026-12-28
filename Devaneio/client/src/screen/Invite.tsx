import { QRCodeSVG } from 'qrcode.react';

/** O QR code precisa do endereço da máquina na rede: `localhost` só existe para ela mesma. */
export function joinUrl(joinHost: string | null) {
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const host = isLocal && joinHost ? joinHost : location.hostname;
  return `${location.protocol}//${host}${location.port ? `:${location.port}` : ''}/jogar`;
}

export function JoinCode({ joinHost }: { joinHost: string | null }) {
  return <div className="qr"><QRCodeSVG value={joinUrl(joinHost)} size={512} marginSize={2} bgColor="#f6ecd2" fgColor="#08191d" /></div>;
}
