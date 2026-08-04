import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { usePosStore } from './store/posStore'
import { LoginPage } from './pages/LoginPage'
import { HomePage } from './pages/HomePage'
import { DropPickupPage } from './pages/DropPickupPage'
import { NewCustomerPage } from './pages/NewCustomerPage'
import { NewOrderPage } from './pages/NewOrderPage'
import { PrintPage } from './pages/PrintPage'
import {
  EditTicketPage,
  Last20Page,
  PaymentHistoryPage,
  PickupOrderPage,
  QuickDropPage,
  RackingPage,
  SalesItemPage,
  TicketHistoryPage,
  TicketSearchPage,
} from './pages/MiscPages'
import {
  InstantPage,
  ManagementPage,
  MarketingPage,
  MessagePage,
  OperationsPage,
  QuotePage,
  SchedulePage,
  ShippingPage,
  SuppliesPage,
} from './pages/OpsAndBackOffice'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const staff = usePosStore((s) => s.currentStaff)
  const loc = useLocation()
  if (!staff) return <Navigate to="/login" replace state={{ from: loc }} />
  return <>{children}</>
}

export default function App() {
  const hydrate = usePosStore((s) => s.hydrate)
  const hydrated = usePosStore((s) => s.hydrated)

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  if (!hydrated) {
    return (
      <div className="pos-shell text-cream font-bold tracking-widest">Loading NICKS POS…</div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/home"
        element={
          <RequireAuth>
            <HomePage />
          </RequireAuth>
        }
      />
      <Route
        path="/drop-pickup"
        element={
          <RequireAuth>
            <DropPickupPage />
          </RequireAuth>
        }
      />
      <Route
        path="/new-customer"
        element={
          <RequireAuth>
            <NewCustomerPage />
          </RequireAuth>
        }
      />
      <Route
        path="/new-order"
        element={
          <RequireAuth>
            <NewOrderPage />
          </RequireAuth>
        }
      />
      <Route
        path="/edit-ticket"
        element={
          <RequireAuth>
            <EditTicketPage />
          </RequireAuth>
        }
      />
      <Route
        path="/pickup-order"
        element={
          <RequireAuth>
            <PickupOrderPage />
          </RequireAuth>
        }
      />
      <Route
        path="/quick-drop"
        element={
          <RequireAuth>
            <QuickDropPage />
          </RequireAuth>
        }
      />
      <Route
        path="/ticket-search"
        element={
          <RequireAuth>
            <TicketSearchPage />
          </RequireAuth>
        }
      />
      <Route
        path="/sales"
        element={
          <RequireAuth>
            <SalesItemPage />
          </RequireAuth>
        }
      />
      <Route
        path="/racking"
        element={
          <RequireAuth>
            <RackingPage />
          </RequireAuth>
        }
      />
      <Route
        path="/operations"
        element={
          <RequireAuth>
            <OperationsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/schedule"
        element={
          <RequireAuth>
            <SchedulePage />
          </RequireAuth>
        }
      />
      <Route
        path="/message"
        element={
          <RequireAuth>
            <MessagePage />
          </RequireAuth>
        }
      />
      <Route
        path="/management"
        element={
          <RequireAuth>
            <ManagementPage />
          </RequireAuth>
        }
      />
      <Route
        path="/marketing"
        element={
          <RequireAuth>
            <MarketingPage />
          </RequireAuth>
        }
      />
      <Route
        path="/quote"
        element={
          <RequireAuth>
            <QuotePage />
          </RequireAuth>
        }
      />
      <Route
        path="/instant"
        element={
          <RequireAuth>
            <InstantPage />
          </RequireAuth>
        }
      />
      <Route
        path="/supplies"
        element={
          <RequireAuth>
            <SuppliesPage />
          </RequireAuth>
        }
      />
      <Route
        path="/shipping"
        element={
          <RequireAuth>
            <ShippingPage />
          </RequireAuth>
        }
      />
      <Route
        path="/last-20"
        element={
          <RequireAuth>
            <Last20Page />
          </RequireAuth>
        }
      />
      <Route
        path="/payment-history"
        element={
          <RequireAuth>
            <PaymentHistoryPage />
          </RequireAuth>
        }
      />
      <Route
        path="/ticket-history"
        element={
          <RequireAuth>
            <TicketHistoryPage />
          </RequireAuth>
        }
      />
      <Route
        path="/print/:ticketId"
        element={
          <RequireAuth>
            <PrintPage />
          </RequireAuth>
        }
      />
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  )
}
