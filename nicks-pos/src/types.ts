export type StaffRole = 'owner' | 'manager' | 'employee'
export type ServiceCode = 'R' | 'A' | 'S' | 'D'
export type TicketStatus = 'open' | 'in_progress' | 'ready' | 'picked_up' | 'void' | 'quote'
export type PayMethod = 'cash' | 'card' | 'other' | 'none'
export type StoreId = 'nicks' | 'novelty'

export interface Staff {
  id: string
  name: string
  role: StaffRole
  pin: string
}

export interface Customer {
  id: string
  accountNo: string
  firstName: string
  lastName: string
  phone: string
  email: string
  address: string
  city: string
  province: string
  postalCode: string
  memo: string
  membershipTier: 'none' | 'silver' | 'gold'
  membershipId: string
  shinesRemaining: number
  reconRemaining: number
  quoteOnly?: boolean
  createdAt: string
}

export interface TicketLine {
  id: string
  category: ServiceCode
  itemType: string
  color: string
  material: string
  description: string
  qty: number
  price: number
  notes: string
}

export interface Payment {
  id: string
  amount: number
  method: PayMethod
  at: string
}

export interface Ticket {
  id: string
  ticketNo: string
  customerId: string
  status: TicketStatus
  storeId: StoreId
  dropDate: string
  readyDate: string
  rackNo: string
  technician: string
  lines: TicketLine[]
  payments: Payment[]
  discount: number
  upCharge: number
  instantService: boolean
  notes: string
  createdAt: string
  updatedAt: string
}

export interface SalesProduct {
  id: string
  category: string
  name: string
  price: number
  upc: string
  onHand: number
  minStock: number
  cost: number
}

export interface CartLine {
  id: string
  productId?: string
  name: string
  qty: number
  price: number
}

export interface ScheduleEntry {
  id: string
  date: string
  time: string
  text: string
}

export interface InternalMessage {
  id: string
  sender: string
  title: string
  body: string
  date: string
}

export interface Vendor {
  id: string
  name: string
  email: string
  phone: string
}

export interface PurchaseOrder {
  id: string
  vendorId: string
  status: 'draft' | 'sent' | 'received'
  items: { productId: string; qty: number; cost: number }[]
  createdAt: string
}

export interface StockTransfer {
  id: string
  fromStore: StoreId
  toStore: StoreId
  productId: string
  qty: number
  createdAt: string
}

export interface Shipment {
  id: string
  ticketId: string
  trackingNo: string
  carrier: 'UPS'
  weightLbs: number
  rate: number
  createdAt: string
}

export interface PettyCashEntry {
  id: string
  date: string
  reference: string
  amount: number
  clerk: string
  type: 'expense' | 'receive'
}
