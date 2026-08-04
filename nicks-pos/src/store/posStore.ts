import { create } from 'zustand'
import {
  SEED_CUSTOMERS,
  SEED_MESSAGES,
  SEED_PETTY,
  SEED_PRODUCTS,
  SEED_SCHEDULE,
  SEED_TICKETS,
  SEED_VENDORS,
  STAFF,
} from '../data/seed'
import { loadPersisted, savePersisted } from '../lib/idb'
import {
  nextTicketNo,
  rackHintFromTicketNo,
  setTicketSeqFromExisting,
  ticketTotals,
  todayISO,
} from '../lib/tickets'
import type {
  CartLine,
  Customer,
  InternalMessage,
  PettyCashEntry,
  PurchaseOrder,
  SalesProduct,
  ScheduleEntry,
  Shipment,
  Staff,
  StockTransfer,
  StoreId,
  Ticket,
  TicketLine,
  Vendor,
} from '../types'

export interface PersistedSlice {
  customers: Customer[]
  tickets: Ticket[]
  products: SalesProduct[]
  schedule: ScheduleEntry[]
  messages: InternalMessage[]
  vendors: Vendor[]
  purchaseOrders: PurchaseOrder[]
  transfers: StockTransfer[]
  shipments: Shipment[]
  pettyCash: PettyCashEntry[]
  accountSeq: number
}

interface PosState extends PersistedSlice {
  hydrated: boolean
  staff: Staff[]
  currentStaff: Staff | null
  storeId: StoreId
  selectedCustomerId: string | null
  selectedTicketId: string | null
  cart: CartLine[]
  cartTaxable: boolean
  hydrate: () => Promise<void>
  persist: () => void
  login: (staffId: string, pin: string) => boolean
  logout: () => void
  setStore: (id: StoreId) => void
  selectCustomer: (id: string | null) => void
  selectTicket: (id: string | null) => void
  searchCustomers: (q: string) => Customer[]
  createCustomer: (partial: Omit<Customer, 'id' | 'accountNo' | 'createdAt'>) => Customer
  updateCustomer: (id: string, patch: Partial<Customer>) => void
  createTicket: (input: {
    customerId: string
    lines: Omit<TicketLine, 'id'>[]
    readyDate: string
    technician: string
    instantService?: boolean
    status?: Ticket['status']
    prepay?: number
    quote?: boolean
  }) => Ticket
  updateTicket: (id: string, patch: Partial<Ticket>) => void
  addPayment: (ticketId: string, amount: number, method: Ticket['payments'][0]['method']) => void
  assignRack: (ticketId: string, rackNo: string) => void
  markReady: (ticketId: string) => void
  pickupTicket: (ticketId: string) => void
  voidTicket: (ticketId: string) => void
  convertQuote: (ticketId: string, customerId: string) => void
  addCartItem: (line: Omit<CartLine, 'id'>) => void
  updateCartQty: (id: string, qty: number) => void
  removeCartLine: (id: string) => void
  clearCart: () => void
  setCartTaxable: (v: boolean) => void
  completeRetailSale: () => void
  adjustStock: (productId: string, delta: number) => void
  addSchedule: (entry: Omit<ScheduleEntry, 'id'>) => void
  deleteSchedule: (id: string) => void
  addMessage: (msg: Omit<InternalMessage, 'id'>) => void
  deleteMessage: (id: string) => void
  addPetty: (entry: Omit<PettyCashEntry, 'id'>) => void
  createPO: (vendorId: string, items: PurchaseOrder['items']) => PurchaseOrder
  receivePO: (id: string) => void
  createTransfer: (t: Omit<StockTransfer, 'id' | 'createdAt'>) => void
  createShipment: (ticketId: string, weightLbs: number) => Shipment
  applyMembershipCredit: (customerId: string, kind: 'shine' | 'recon') => boolean
}

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

const defaultPersisted = (): PersistedSlice => ({
  customers: SEED_CUSTOMERS,
  tickets: SEED_TICKETS,
  products: SEED_PRODUCTS,
  schedule: SEED_SCHEDULE,
  messages: SEED_MESSAGES,
  vendors: SEED_VENDORS,
  purchaseOrders: [],
  transfers: [],
  shipments: [],
  pettyCash: SEED_PETTY,
  accountSeq: 17652,
})

function persistable(s: PersistedSlice): PersistedSlice {
  return {
    customers: s.customers,
    tickets: s.tickets,
    products: s.products,
    schedule: s.schedule,
    messages: s.messages,
    vendors: s.vendors,
    purchaseOrders: s.purchaseOrders,
    transfers: s.transfers,
    shipments: s.shipments,
    pettyCash: s.pettyCash,
    accountSeq: s.accountSeq,
  }
}

export const usePosStore = create<PosState>((set, get) => ({
  ...defaultPersisted(),
  hydrated: false,
  staff: STAFF,
  currentStaff: null,
  storeId: 'nicks',
  selectedCustomerId: 'c1',
  selectedTicketId: 't1',
  cart: [],
  cartTaxable: true,

  hydrate: async () => {
    const data = await loadPersisted(defaultPersisted())
    setTicketSeqFromExisting(data.tickets)
    set({ ...data, hydrated: true })
  },

  persist: () => {
    const s = get()
    void savePersisted(persistable(s))
  },

  login: (staffId, pin) => {
    const staff = get().staff.find((x) => x.id === staffId)
    if (!staff || staff.pin !== pin) return false
    set({ currentStaff: staff })
    return true
  },

  logout: () => set({ currentStaff: null }),

  setStore: (id) => {
    set({ storeId: id })
    get().persist()
  },

  selectCustomer: (id) => set({ selectedCustomerId: id }),
  selectTicket: (id) => set({ selectedTicketId: id }),

  searchCustomers: (q) => {
    const query = q.trim().toLowerCase().replace(/\D/g, '') || q.trim().toLowerCase()
    if (!query) return get().customers
    return get().customers.filter((c) => {
      const phone = c.phone.replace(/\D/g, '')
      const name = `${c.lastName} ${c.firstName}`.toLowerCase()
      return (
        phone.includes(query.replace(/\D/g, '')) ||
        name.includes(q.trim().toLowerCase()) ||
        c.accountNo.includes(q.trim()) ||
        c.membershipId.toLowerCase().includes(q.trim().toLowerCase())
      )
    })
  },

  createCustomer: (partial) => {
    const accountSeq = get().accountSeq
    const customer: Customer = {
      ...partial,
      id: uid('c'),
      accountNo: String(accountSeq),
      createdAt: todayISO(),
    }
    set({
      customers: [...get().customers, customer],
      accountSeq: accountSeq + 1,
      selectedCustomerId: customer.id,
    })
    get().persist()
    return customer
  },

  updateCustomer: (id, patch) => {
    set({
      customers: get().customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    })
    get().persist()
  },

  createTicket: (input) => {
    const ticketNo = nextTicketNo()
    const now = new Date().toISOString()
    const lines: TicketLine[] = input.lines.map((l) => ({ ...l, id: uid('l') }))
    const ticket: Ticket = {
      id: uid('t'),
      ticketNo,
      customerId: input.customerId,
      status: input.quote ? 'quote' : input.status ?? (input.instantService ? 'picked_up' : 'open'),
      storeId: get().storeId,
      dropDate: todayISO(),
      readyDate: input.readyDate,
      rackNo: rackHintFromTicketNo(ticketNo),
      technician: input.technician || get().currentStaff?.name || '',
      lines,
      payments:
        input.prepay && input.prepay > 0
          ? [{ id: uid('pay'), amount: input.prepay, method: 'card', at: now }]
          : [],
      discount: 0,
      upCharge: 0,
      instantService: !!input.instantService,
      notes: '',
      createdAt: now,
      updatedAt: now,
    }

    // Membership credits for shine/recon lines
    for (const line of lines) {
      if (line.category === 'S' && line.price === 0) {
        get().applyMembershipCredit(input.customerId, 'shine')
      }
    }

    set({
      tickets: [ticket, ...get().tickets],
      selectedTicketId: ticket.id,
      selectedCustomerId: input.customerId,
    })
    get().persist()
    return ticket
  },

  updateTicket: (id, patch) => {
    set({
      tickets: get().tickets.map((t) =>
        t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t,
      ),
    })
    get().persist()
  },

  addPayment: (ticketId, amount, method) => {
    const now = new Date().toISOString()
    set({
      tickets: get().tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              payments: [...t.payments, { id: uid('pay'), amount, method, at: now }],
              updatedAt: now,
            }
          : t,
      ),
    })
    get().persist()
  },

  assignRack: (ticketId, rackNo) => {
    get().updateTicket(ticketId, { rackNo, status: 'in_progress' })
  },

  markReady: (ticketId) => get().updateTicket(ticketId, { status: 'ready' }),

  pickupTicket: (ticketId) => {
    const t = get().tickets.find((x) => x.id === ticketId)
    if (!t) return
    const { total } = ticketTotals(t)
    const paid = t.payments.reduce((s, p) => s + p.amount, 0)
    const balance = Math.round((total - paid) * 100) / 100
    if (balance > 0) {
      get().addPayment(ticketId, balance, 'card')
    }
    get().updateTicket(ticketId, { status: 'picked_up' })
  },

  voidTicket: (ticketId) => get().updateTicket(ticketId, { status: 'void' }),

  convertQuote: (ticketId, customerId) => {
    get().updateTicket(ticketId, {
      customerId,
      status: 'open',
    })
    get().updateCustomer(customerId, { quoteOnly: false })
  },

  addCartItem: (line) => {
    set({ cart: [...get().cart, { ...line, id: uid('cart') }] })
  },

  updateCartQty: (id, qty) => {
    set({
      cart: get().cart.map((l) => (l.id === id ? { ...l, qty: Math.max(1, qty) } : l)),
    })
  },

  removeCartLine: (id) => set({ cart: get().cart.filter((l) => l.id !== id) }),
  clearCart: () => set({ cart: [] }),
  setCartTaxable: (v) => set({ cartTaxable: v }),

  completeRetailSale: () => {
    for (const line of get().cart) {
      if (line.productId) get().adjustStock(line.productId, -line.qty)
    }
    set({ cart: [] })
    get().persist()
  },

  adjustStock: (productId, delta) => {
    set({
      products: get().products.map((p) =>
        p.id === productId ? { ...p, onHand: Math.max(0, p.onHand + delta) } : p,
      ),
    })
    get().persist()
  },

  addSchedule: (entry) => {
    set({ schedule: [...get().schedule, { ...entry, id: uid('sch') }] })
    get().persist()
  },

  deleteSchedule: (id) => {
    set({ schedule: get().schedule.filter((s) => s.id !== id) })
    get().persist()
  },

  addMessage: (msg) => {
    set({ messages: [{ ...msg, id: uid('m') }, ...get().messages] })
    get().persist()
  },

  deleteMessage: (id) => {
    set({ messages: get().messages.filter((m) => m.id !== id) })
    get().persist()
  },

  addPetty: (entry) => {
    set({ pettyCash: [{ ...entry, id: uid('pc') }, ...get().pettyCash] })
    get().persist()
  },

  createPO: (vendorId, items) => {
    const po: PurchaseOrder = {
      id: uid('po'),
      vendorId,
      status: 'sent',
      items,
      createdAt: new Date().toISOString(),
    }
    set({ purchaseOrders: [po, ...get().purchaseOrders] })
    get().persist()
    return po
  },

  receivePO: (id) => {
    const po = get().purchaseOrders.find((p) => p.id === id)
    if (!po) return
    for (const item of po.items) get().adjustStock(item.productId, item.qty)
    set({
      purchaseOrders: get().purchaseOrders.map((p) =>
        p.id === id ? { ...p, status: 'received' } : p,
      ),
    })
    get().persist()
  },

  createTransfer: (t) => {
    set({
      transfers: [
        { ...t, id: uid('tr'), createdAt: new Date().toISOString() },
        ...get().transfers,
      ],
    })
    get().adjustStock(t.productId, -t.qty)
    get().persist()
  },

  createShipment: (ticketId, weightLbs) => {
    const rate = Math.round((8.5 + weightLbs * 1.25) * 100) / 100
    const shipment: Shipment = {
      id: uid('sh'),
      ticketId,
      trackingNo: `1Z999${Date.now().toString().slice(-9)}`,
      carrier: 'UPS',
      weightLbs,
      rate,
      createdAt: new Date().toISOString(),
    }
    set({ shipments: [shipment, ...get().shipments] })
    get().persist()
    return shipment
  },

  applyMembershipCredit: (customerId, kind) => {
    const c = get().customers.find((x) => x.id === customerId)
    if (!c) return false
    if (kind === 'shine' && c.shinesRemaining > 0) {
      get().updateCustomer(customerId, { shinesRemaining: c.shinesRemaining - 1 })
      return true
    }
    if (kind === 'recon' && c.reconRemaining > 0) {
      get().updateCustomer(customerId, { reconRemaining: c.reconRemaining - 1 })
      return true
    }
    return false
  },
}))
