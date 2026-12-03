import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { createRegionMap } from '../lib/regionMap'
import { isInRegion } from '../lib/samarkandRegion'

export interface Point {
  lat: number
  lng: number
}

export interface Focus extends Point {
  zoom: number
}

interface LocationPickerProps {
  value: Point | null
  /** Xaritaga bosilganda yoki belgi surilganda */
  onPick: (point: Point) => void
  /** O'zgarganda xarita shu joyga yaqinlashadi (GPS natijasi) */
  focus: Focus | null
}

const round = (n: number) => Number(n.toFixed(6))

const pinIcon = L.divIcon({
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  html: '<span class="block size-8 rounded-full border-4 border-white bg-brand shadow-lg ring-4 ring-brand/30"></span>',
})

/**
 * Do'kon joyini xaritadan tanlash (faqat Samarqand viloyati).
 * Xaritaga bosish belgini qo'yadi, belgini sudrab surish mumkin.
 */
export function LocationPicker({ value, onPick, focus }: LocationPickerProps) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const onPickRef = useRef(onPick)
  const valueRef = useRef(value)
  useEffect(() => {
    onPickRef.current = onPick
    valueRef.current = value
  }, [onPick, value])

  useEffect(() => {
    if (!box.current) return
    const { map: instance, dispose } = createRegionMap(box.current)
    instance.on('click', (e: L.LeafletMouseEvent) => {
      // Viloyatdan tashqariga (yopilgan joyga) bosish e'tiborsiz qoldiriladi
      if (isInRegion(e.latlng.lat, e.latlng.lng)) onPickRef.current({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) })
    })
    map.current = instance
    return () => {
      dispose()
      map.current = null
      marker.current = null
    }
  }, [])

  // Belgi tanlangan joyda turadi
  useEffect(() => {
    const instance = map.current
    if (!instance) return
    if (!value) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (!marker.current) {
      const m = L.marker([value.lat, value.lng], { icon: pinIcon, draggable: true, autoPan: true, title: "Do'kon joyi" })
      m.on('dragend', () => {
        const p = m.getLatLng()
        if (isInRegion(p.lat, p.lng)) onPickRef.current({ lat: round(p.lat), lng: round(p.lng) })
        // Viloyatdan tashqariga surilsa, oldingi joyiga qaytadi
        else if (valueRef.current) m.setLatLng([valueRef.current.lat, valueRef.current.lng])
      })
      marker.current = m.addTo(instance)
    }
    marker.current.setLatLng([value.lat, value.lng])
  }, [value])

  // GPS joyi kelganda xarita o'sha joyga yaqinlashadi
  useEffect(() => {
    if (focus) map.current?.setView([focus.lat, focus.lng], focus.zoom, { animate: false })
  }, [focus])

  return (
    <div
      ref={box}
      className="isolate h-72 w-full overflow-hidden rounded-xl border border-line"
      aria-label="Do'kon joyini tanlash xaritasi"
    />
  )
}
