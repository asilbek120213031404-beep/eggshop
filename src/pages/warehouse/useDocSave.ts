import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { SaveDocResult } from '../../lib/warehouse'

type Save = () => Promise<SaveDocResult>

/**
 * Chekni saqlaydi. Natija noma'lum bo'lsa (internet uzilgan), forma qulflanadi va
 * faqat o'sha so'rovning o'zi qayta yuboriladi: shu sabab chek ikki marta yozilmaydi.
 * `save` ichidagi requestId forma ochiq turganda o'zgarmasligi shart.
 */
export function useDocSave(onRejected?: (code: string) => void) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<Save | null>(null)

  async function send(save: Save) {
    setError('')
    setBusy(true)
    const result = await save()
    setBusy(false)

    if (result.status === 'saved') {
      // replace: "Orqaga" tugmasi to'ldirilgan formaga qaytarmaydi
      navigate(`/warehouse/docs/${result.id}`, { replace: true })
    } else if (result.status === 'unknown') {
      // Funksiyani state'ga saqlash uchun o'ralgan
      setPending(() => save)
    } else {
      setPending(null)
      setError(result.message)
      onRejected?.(result.code)
    }
  }

  return { busy, error, setError, pending, send, locked: busy || pending !== null }
}
