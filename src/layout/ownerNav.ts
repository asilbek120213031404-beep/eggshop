import {
  ChartColumn,
  History,
  LayoutDashboard,
  Map,
  Package,
  Settings,
  Store,
  Truck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
  /** Telefondagi pastki menyuda chiqadigan qisqa nom. Bo'lmasa, bo'lim "Yana" ichida turadi. */
  shortLabel?: string
}

export const OWNER_NAV: NavItem[] = [
  { path: '/dashboard', label: 'Boshqaruv paneli', icon: LayoutDashboard, shortLabel: 'Panel' },
  { path: '/warehouse', label: 'Ombor va mahsulotlar', icon: Package, shortLabel: 'Ombor' },
  { path: '/couriers', label: 'Kuryerlar', icon: Truck, shortLabel: 'Kuryerlar' },
  { path: '/map', label: 'Xarita (GPS)', icon: Map, shortLabel: 'Xarita' },
  { path: '/stores', label: "Do'konlar", icon: Store },
  { path: '/history', label: 'Harakatlar tarixi', icon: History },
  { path: '/reports', label: 'Hisobotlar', icon: ChartColumn },
  { path: '/settings', label: 'Sozlamalar', icon: Settings },
]

export const MORE_PATH = '/more'
export const MORE_NAV = OWNER_NAV.filter((item) => !item.shortLabel)
