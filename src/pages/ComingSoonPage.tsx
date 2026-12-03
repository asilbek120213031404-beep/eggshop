import { PageHeader } from '../components/PageHeader'

export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} />
      <p className="card text-sm text-muted">Bu sahifa hali tayyor emas.</p>
    </div>
  )
}
