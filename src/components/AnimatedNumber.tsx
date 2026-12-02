import { animate, useMotionValue, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'

/** Zählt weich zum neuen Wert hoch/runter – schreibt direkt ins DOM (kein Re-Render pro Frame). */
export function AnimatedNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const mv = useMotionValue(value)
  const reduce = useReducedMotion()
  const formatRef = useRef(format)
  formatRef.current = format

  useEffect(() => {
    const unsub = mv.on('change', (v) => {
      if (ref.current) ref.current.textContent = formatRef.current(v)
    })
    return unsub
  }, [mv])

  useEffect(() => {
    if (reduce) {
      mv.set(value)
      return
    }
    const controls = animate(mv, value, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [value, mv, reduce])

  return (
    <span ref={ref} className={`tnum ${className ?? ''}`}>
      {format(mv.get())}
    </span>
  )
}
