import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/ui/Misc'

export default function NotFound() {
  return (
    <EmptyState
      icon={<Compass />}
      title="This page doesn’t exist"
      message="The link may be outdated."
      action={
        <Link to="/" className="text-sm font-medium text-accent hover:underline">
          Back to Overview
        </Link>
      }
    />
  )
}
