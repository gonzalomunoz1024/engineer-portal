import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui/EmptyState'

export function NotFound({ message }: { message?: string }) {
  return (
    <div className="mx-auto max-w-md py-24">
      <EmptyState icon="search" title="Nothing here" message={message ?? 'The page may have moved or not been published yet.'} />
      <div className="text-center">
        <Link to="/workspace" className="text-footnote font-medium text-accent hover:underline">
          Go home
        </Link>
      </div>
    </div>
  )
}
