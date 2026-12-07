import type { PayState } from '../../utils/stats'
import { Badge } from '../../components/ui/Misc'

export function PayBadge({ state }: { state: PayState | 'none' }) {
  if (state === 'paid') return <Badge tone="success">Paid</Badge>
  if (state === 'overdue') return <Badge tone="danger">Overdue</Badge>
  if (state === 'pending') return <Badge tone="warn">Pending</Badge>
  return <Badge>No invoices</Badge>
}
