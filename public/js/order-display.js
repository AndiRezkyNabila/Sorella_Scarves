const rupiah = new Intl.NumberFormat('id-ID');
export const money = value => `Rp${rupiah.format(value)}`;
export const when = value => new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'medium' });
export const statuses = { pending: 'Menunggu pembayaran', paid: 'Lunas', shipped: 'Dikirim', completed: 'Selesai', expired: 'Kedaluwarsa', cancelled: 'Dibatalkan' };

export function deliveryDates(order) {
	return [['Dikirim', order.shippedAt], ['Diterima', order.receivedAt]]
		.filter(([, timestamp]) => timestamp != null).map(([label, timestamp]) => [label, when(timestamp)]);
}