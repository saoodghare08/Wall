import { redirect } from 'next/navigation'

export default function ImportTransactionsPage() {
  redirect('/transactions?importTx=1')
}
