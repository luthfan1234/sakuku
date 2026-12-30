import { toCsv } from '#lib/domain/csv.js';
import { today } from '#lib/domain/date.js';
import { getDb } from '#lib/server/db/index.js';
import { searchTransactions } from '#lib/server/transactions.js';

const TYPE = { expense: 'Pengeluaran', income: 'Pemasukan', transfer: 'Transfer', adjustment: 'Penyesuaian' };

export const GET = () =>
	new Response(
		toCsv(
			['Tanggal', 'Jenis', 'Nominal', 'Kategori', 'Akun', 'Ke akun', 'Dana', 'Catatan'],
			searchTransactions(getDb()).map((t) => [
				t.occurredOn, TYPE[t.type], t.amount, t.category, t.account, t.toAccount, t.goal, t.note
			])
		),
		{
			headers: {
				'content-type': 'text/csv; charset=utf-8',
				'content-disposition': `attachment; filename="keuangan-${today()}.csv"`
			}
		}
	);
