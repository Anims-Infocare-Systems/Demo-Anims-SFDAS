import { useRef, useState } from 'react'

/** Keep a synchronous lock even before React commits the disabled button. */
export function useSubmission() {
  const locked = useRef(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  async function run(action: () => void | Promise<void>) {
    if (locked.current) return
    locked.current = true
    setFailure('')
    try {
      const result = action()
      if (result) {
        setPending(true)
      }
      await result
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Unable to complete this action. Please try again.')
    } finally {
      locked.current = false
      setPending(false)
    }
  }
  return { pending, failure, run }
}
