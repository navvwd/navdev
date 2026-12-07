import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { NAV_SHORTCUTS } from '../lib/constants'
import { useUI } from './useUI'
import { anyModalOpen } from '../lib/modalCount'

function typing(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  if (!el) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

export function useShortcuts() {
  const nav = useNavigate()
  const { openTask, setSearchOpen, setFocusOpen, setShortcutsOpen } = useUI()
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return
      if (anyModalOpen()) return
      const k = e.key
      if (k === '/') {
        e.preventDefault()
        setSearchOpen(true)
      } else if (k === 'n' || k === 'N') {
        e.preventDefault()
        openTask()
      } else if (k === 'f' || k === 'F') {
        e.preventDefault()
        setFocusOpen(true)
      } else if (k === '?') {
        setShortcutsOpen(true)
      } else if (NAV_SHORTCUTS[k]) {
        nav(NAV_SHORTCUTS[k])
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [nav, openTask, setSearchOpen, setFocusOpen, setShortcutsOpen])
}
