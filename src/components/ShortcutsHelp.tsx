import { useUI } from '../hooks/useUI'
import { Modal } from './ui/Modal'

const ROWS: [string, string][] = [
  ['⌘K  /  Ctrl K  /  /', 'Search & actions'],
  ['N', 'New task'],
  ['F', 'Focus timer'],
  ['1 – 8', 'Go to Overview … Settings'],
  ['?', 'Show this help'],
  ['Esc', 'Close dialogs'],
]

export function ShortcutsHelp() {
  const { shortcutsOpen, setShortcutsOpen } = useUI()
  return (
    <Modal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts" size="sm">
      <ul className="divide-y divide-line">
        {ROWS.map(([k, v]) => (
          <li key={k} className="flex items-center justify-between gap-4 py-2.5 text-[14.5px]">
            <span className="text-muted">{v}</span>
            <kbd className="rounded-lg border border-line-strong bg-fill px-2 py-0.5 font-sans text-[12.5px]">{k}</kbd>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
