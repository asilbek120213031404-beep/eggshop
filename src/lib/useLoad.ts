import { useCallback, useEffect, useState } from 'react'

/**
 * Ma'lumotni yuklaydi. `load` render'lar orasida o'zgarmasligi kerak
 * (modul funksiyasi yoki useCallback). Yuklanguncha `data` undefined bo'ladi,
 * qayta yuklash xato bersa, avvalgi `data` saqlanib qoladi.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    async function run() {
      try {
        const result = await load()
        if (!active) return
        setData(result)
        setFailed(false)
      } catch (error) {
        console.error("Ma'lumotni yuklashda xato:", error)
        if (active) setFailed(true)
      }
    }

    void run()
    return () => {
      active = false
    }
  }, [load, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  return { data, failed, reload }
}
