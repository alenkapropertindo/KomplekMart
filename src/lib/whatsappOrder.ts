export const ADMIN_WHATSAPP_NUMBER = '6282371068831';

export interface WhatsAppOrderPayload {
  orderId?: string;
  customerName: string;
  phone: string;
  address: string;
  paymentMethod: string;
  deliveryFee: number;
  items: {
    productName: string;
    quantity: number;
    price: number;
  }[];
}

export function buildAdminOrderWhatsAppUrl(payload: WhatsAppOrderPayload): string {
  const itemLines = payload.items.map((item, idx) =>
    item.quantity > 1
      ? `${idx + 1}. ${item.productName} (${item.quantity}x)`
      : `${idx + 1}. ${item.productName}`
  );

  const lines = [
    'Halo Admin KomplekMart, bantu proses orderan saya:',
    ...itemLines,
    `Metode Pembayaran: ${payload.paymentMethod}`
  ];

  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function openAdminOrderWhatsApp(url: string): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
