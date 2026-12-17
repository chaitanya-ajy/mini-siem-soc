import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils"

export function NumberTicker({
  value,
  startValue = 0,
  direction = "up",
  delay = 0,
  className,
  decimalPlaces = 0,
  ...props
}) {
  const ref = useRef(null)
  const [isInView, setIsInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || isInView) return

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsInView(true)
        observer.disconnect()
      }
    }, { rootMargin: "0px" })
    observer.observe(element)
    return () => observer.disconnect()
  }, [isInView])

  useEffect(() => {
    if (!isInView || !ref.current) return

    let frameId
    let timeoutId
    const from = direction === "down" ? Number(value) : Number(startValue)
    const to = direction === "down" ? Number(startValue) : Number(value)
    const format = (number) => Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    }).format(Number(number.toFixed(decimalPlaces)))
    const startAnimation = () => {
      const startedAt = performance.now()
      const duration = 650
      const tick = (now) => {
        const progress = Math.min((now - startedAt) / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 4)
        if (ref.current) ref.current.textContent = format(from + (to - from) * eased)
        if (progress < 1) frameId = requestAnimationFrame(tick)
      }
      frameId = requestAnimationFrame(tick)
    }
    timeoutId = window.setTimeout(startAnimation, delay * 1000)
    return () => {
      window.clearTimeout(timeoutId)
      if (frameId) cancelAnimationFrame(frameId)
    }
  }, [isInView, delay, value, direction, startValue, decimalPlaces])

  return (
    <span
      ref={ref}
      className={cn(
        "inline-block tracking-wider text-black tabular-nums dark:text-white",
        className
      )}
      {...props}
    >
      {direction === "down" ? value : startValue}
    </span>
  )
}
