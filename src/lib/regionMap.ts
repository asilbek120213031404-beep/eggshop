import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { SAMARKAND_BORDER } from './samarkandRegion'

// Faqat Samarqand viloyatini ko'rsatadigan Leaflet xaritasi (Ega xaritasi va do'kon joyini tanlash).
// Tashqarisi yopiladi, undan chiqib bo'lmaydi, viloyatdan tashqaridagi kataklar yuklanmaydi.

export const REGION = L.latLngBounds(SAMARKAND_BORDER)
// Chegaradan biroz kengroq: chekkadagi joylar ham ekran o'rtasiga keltirilsin
const REGION_LIMIT = REGION.pad(0.15)
// Yopuvchi qatlamning tashqi to'rtburchagi (chegaradan ancha keng)
const MASK_OUTER: L.LatLngTuple[] = [
  [30, 55],
  [30, 80],
  [50, 80],
  [50, 55],
]

/** Mavzu ranglari (yorug'/qorong'i) CSS o'zgaruvchilaridan olinadi */
export function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim() || '#0f766e'
}

/**
 * Xaritani yaratadi. Qaytgan funksiya xaritani va kuzatuvchini o'chiradi (useEffect tozalashi uchun).
 * Animatsiyalar o'chiq: ilovada CSS transition'lar o'chirilgan (index.css), Leaflet esa
 * zoom animatsiyasi tugashini kutib qolib ketadi.
 */
export function createRegionMap(container: HTMLElement): { map: L.Map; dispose: () => void } {
  const map = L.map(container, {
    zoomControl: true,
    attributionControl: true,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
    inertia: false,
    maxBounds: REGION_LIMIT,
    maxBoundsViscosity: 1,
    // Yarim qadam: butun viloyat oynani yaxshiroq to'ldiradi
    zoomSnap: 0.5,
  }).fitBounds(REGION, { animate: false })
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    bounds: REGION_LIMIT,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map)
  // Tashqi hudud yopiladi (kataklar ustida, belgilar ostida), chegara chizig'i ko'rsatiladi
  map.createPane('region-mask').style.zIndex = '350'
  L.polygon([MASK_OUTER, SAMARKAND_BORDER], {
    pane: 'region-mask',
    stroke: false,
    fillColor: themeColor('canvas'),
    fillOpacity: 1,
    interactive: false,
  }).addTo(map)
  L.polygon(SAMARKAND_BORDER, {
    pane: 'region-mask',
    color: themeColor('line-strong'),
    weight: 2,
    fill: false,
    interactive: false,
  }).addTo(map)

  // Butun viloyatdan uzoqlashtirib bo'lmaydi
  const limitZoom = () => map.setMinZoom(map.getBoundsZoom(REGION))
  limitZoom()
  // Konteyner o'lchami keyin aniqlansa (telefon, yon panel), xarita qayta o'lchanadi
  const observer = new ResizeObserver(() => {
    map.invalidateSize()
    limitZoom()
  })
  observer.observe(container)

  return {
    map,
    dispose: () => {
      observer.disconnect()
      map.remove()
    },
  }
}
