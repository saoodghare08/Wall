import { redirect } from 'next/navigation'

export default function AddAccountPage() {
  redirect('/accounts?add=1')
}
