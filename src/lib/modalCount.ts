/** Tracks how many dialogs are open (not merely animating out), so global shortcuts know when to stay quiet. */
let count = 0
export const modalOpened = () => {
  count++
  return () => {
    count = Math.max(0, count - 1)
  }
}
export const anyModalOpen = () => count > 0
