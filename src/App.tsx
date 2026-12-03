import { Suspense, lazy } from 'react'
import type { ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/authContext'
import { SignOutButton } from './components/SignOutButton'
import { OwnerLayout } from './layout/OwnerLayout'
import { MORE_PATH, OWNER_NAV } from './layout/ownerNav'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { CouriersPage } from './pages/CouriersPage'
import { CourierApp } from './pages/courier/CourierApp'
import { DashboardPage } from './pages/DashboardPage'
import { HistoryPage } from './pages/HistoryPage'
import { LoginPage } from './pages/LoginPage'
import { MorePage } from './pages/MorePage'
import { ReportsPage } from './pages/reports/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { DocPage } from './pages/warehouse/DocPage'
import { NewDocPage } from './pages/warehouse/NewDocPage'
import { EditProductPage } from './pages/warehouse/ProductPage'
import { StockInPage } from './pages/warehouse/StockInPage'
import { StorePage } from './pages/stores/StorePage'
import { EditStorePage, NewStorePage } from './pages/stores/StoreFormPage'
import { StoresPage } from './pages/stores/StoresPage'
import { WarehousePage } from './pages/warehouse/WarehousePage'

// Xarita kutubxonasi (Leaflet) faqat xarita ochilganda yuklanadi
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })))

const READY_PATHS = ['/dashboard', '/warehouse', '/couriers', '/map', '/stores', '/history', '/reports', '/settings']

function Message({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-4 text-center">
      {children}
    </main>
  )
}

function App() {
  const auth = useAuth()

  if (auth.status === 'loading') return <Message>Yuklanmoqda...</Message>
  if (auth.status === 'signedOut') return <LoginPage />

  if (auth.status === 'error') {
    return (
      <Message>
        <p role="alert">Profilni yuklab bo'lmadi. Internetni tekshirib, qayta urining.</p>
        <button type="button" onClick={auth.retry} className="btn btn-primary">
          Qayta urinish
        </button>
        <SignOutButton />
      </Message>
    )
  }

  if (auth.status === 'noAccess') {
    return (
      <Message>
        <p>Bu akkauntga ruxsat berilmagan yoki u bloklangan.</p>
        <SignOutButton />
      </Message>
    )
  }

  const { profile } = auth

  // Rolga qarab ajratish faqat qulaylik uchun: ma'lumotlarni bazadagi RLS himoya qiladi
  if (profile.role !== 'owner') return <CourierApp profile={profile} />

  return (
    <Routes>
      <Route element={<OwnerLayout fullName={profile.full_name} />}>
        <Route path="/warehouse" element={<WarehousePage />} />
        <Route path="/warehouse/in" element={<StockInPage />} />
        <Route path="/warehouse/out" element={<NewDocPage type="out" />} />
        <Route path="/warehouse/return" element={<NewDocPage type="return" />} />
        <Route path="/warehouse/docs/:id" element={<DocPage />} />
        {/* Yangi mahsulot kirim formasida ochiladi */}
        <Route path="/warehouse/products/new" element={<Navigate to="/warehouse/in" replace />} />
        <Route path="/warehouse/products/:id" element={<EditProductPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route
          path="/map"
          element={
            <Suspense fallback={<p className="text-sm text-muted">Yuklanmoqda...</p>}>
              <MapPage />
            </Suspense>
          }
        />
        <Route path="/couriers" element={<CouriersPage />} />
        <Route path="/stores" element={<StoresPage />} />
        <Route path="/stores/new" element={<NewStorePage />} />
        <Route path="/stores/:id" element={<StorePage />} />
        <Route path="/stores/:id/edit" element={<EditStorePage />} />
        <Route path="/settings" element={<SettingsPage profile={profile} />} />
        <Route path={MORE_PATH} element={<MorePage />} />
        {OWNER_NAV.filter((item) => !READY_PATHS.includes(item.path)).map(({ path, label }) => (
          <Route key={path} path={path} element={<ComingSoonPage title={label} />} />
        ))}

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}

export default App
