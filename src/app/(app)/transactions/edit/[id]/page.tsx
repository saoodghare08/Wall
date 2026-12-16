import { redirect } from 'next/navigation'

export default async function EditTransactionPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/transactions?editTx=${encodeURIComponent(id)}`)
}
