import { useEffect, type ReactNode } from 'react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StoreProvider, useStore, saveLastRoute, loadLastRoute } from '@/store';
import { AppShell } from '@/components/AppShell';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
    mutations: { retry: 0 },
  },
});
import { KeyboardProvider } from '@/contexts/KeyboardContext';
import { TourProvider } from '@/contexts/TourContext';
import { TourOverlay } from '@/components/TourOverlay';
import Login from '@/pages/Login';
import Home from '@/pages/Home';
import Pos from '@/pages/Pos';
import Payment from '@/pages/Payment';
import NewCustomer from '@/pages/NewCustomer';
import NewOrder from '@/pages/NewOrder';
import TicketSearch from '@/pages/TicketSearch';
import Racking from '@/pages/Racking';
import Operations from '@/pages/Operations';
import SalesItem from '@/pages/SalesItem';
import Schedule from '@/pages/Schedule';
import Message from '@/pages/Message';
import Management from '@/pages/Management';
import Reports from '@/pages/Reports';
import ManagerSearch from '@/pages/ManagerSearch';
import ManagerHub from '@/pages/ManagerHub';
import ManagerGraphs from '@/pages/ManagerGraphs';
import ManagerProcess from '@/pages/ManagerProcess';
import ManagerOffice from '@/pages/ManagerOffice';
import ManagerForms from '@/pages/ManagerForms';
import Utility from '@/pages/Utility';
import Statement from '@/pages/Statement';
import Staff from '@/pages/Staff';
import EditTicket from '@/pages/EditTicket';
import CustomerDetail from '@/pages/CustomerDetail';
import Pickup from '@/pages/Pickup';
import Supplies from '@/pages/Supplies';
import Closing from '@/pages/Closing';
import PettyCash from '@/pages/PettyCash';
import Inventory from '@/pages/Inventory';
import DeliveryRoute from '@/pages/DeliveryRoute';
import PriceCodes from '@/pages/PriceCodes';

function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-bff-surface-2 w-full h-full p-8">
      <div className="max-w-lg w-full card border border-bff-border bg-white p-8 text-center shadow-sm">
        <div className="w-20 h-20 rounded-2xl bg-bff-surface-2 border border-bff-border flex items-center justify-center text-5xl mx-auto mb-5">🧭</div>
        <p className="text-xs font-black uppercase tracking-widest text-bff-muted mb-2">Navigation error</p>
        <h1 className="text-3xl font-bold mb-3 text-bff-nav">Screen not found</h1>
        <p className="mb-6 text-bff-muted font-medium leading-relaxed">
          That screen is not part of this POS installation, or the link may be outdated. Use one of the shortcuts below to continue.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => setLocation('/home')} className="btn-primary py-2.5">🏠 Home</button>
          <button onClick={() => setLocation('/ticket-search')} className="btn-secondary py-2.5">🔎 Ticket Search</button>
          <button onClick={() => setLocation('/pos')} className="btn-secondary py-2.5">👥 Customers</button>
          <button onClick={() => setLocation('/management')} className="btn-secondary py-2.5">⚙️ Management</button>
        </div>
      </div>
    </div>
  );
}

/**
 * Saves the current route to localStorage whenever it changes (excluding login).
 * On mount, if a user is already logged in and lands on the login screen, redirects
 * them to the last saved route so a page refresh restores their context.
 */
function SessionRestorer() {
  const [location, setLocation] = useLocation();
  const { currentUser } = useStore();

  // Save every navigation so we can restore it after a refresh
  useEffect(() => {
    saveLastRoute(location);
  }, [location]);

  // If the user is already in localStorage and the browser just loaded the login
  // page (e.g. after a refresh that landed on /), send them where they were.
  useEffect(() => {
    const onLoginPage = location === '/' || location === '/login';
    if (currentUser && onLoginPage) {
      setLocation(loadLastRoute());
    }
  }, []); // intentionally run once on mount only

  return null;
}

function Router() {
  return (
    <KeyboardProvider>
    <AppShell>
      <SessionRestorer />
      <Switch>
        <Route path="/" component={Login} />
        <Route path="/login" component={Login} />
        <Route path="/home" component={Home} />
        <Route path="/pos" component={Pos} />
        <Route path="/payment" component={Payment} />
        <Route path="/new-customer" component={NewCustomer} />
        <Route path="/new-order" component={NewOrder} />
        <Route path="/ticket-search" component={TicketSearch} />
        <Route path="/racking" component={Racking} />
        <Route path="/operations" component={Operations} />
        <Route path="/sales-item" component={SalesItem} />
        <Route path="/schedule" component={Schedule} />
        <Route path="/message" component={Message} />
        <Route path="/management" component={Management} />
        <Route path="/reports" component={Reports} />
        <Route path="/manager" component={ManagerHub} />
        <Route path="/manager-search" component={ManagerSearch} />
        <Route path="/manager/graphs" component={ManagerGraphs} />
        <Route path="/manager/process" component={ManagerProcess} />
        <Route path="/manager/office" component={ManagerOffice} />
        <Route path="/manager/forms" component={ManagerForms} />
        <Route path="/utility" component={Utility} />
        <Route path="/statement" component={Statement} />
        <Route path="/staff" component={Staff} />
        <Route path="/edit-ticket" component={EditTicket} />
        <Route path="/customer-detail" component={CustomerDetail} />
        <Route path="/pickup" component={Pickup} />
        <Route path="/supplies" component={Supplies} />
        <Route path="/closing" component={Closing} />
        <Route path="/petty-cash" component={PettyCash} />
        <Route path="/inventory" component={Inventory} />
        <Route path="/route" component={DeliveryRoute} />
        <Route path="/price-codes" component={PriceCodes} />
        <Route component={NotFound} />
      </Switch>
    </AppShell>
    </KeyboardProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <StoreProvider>
        <TourProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <TourOverlay />
        </TourProvider>
      </StoreProvider>
    </QueryClientProvider>
  );
}

export default App;
