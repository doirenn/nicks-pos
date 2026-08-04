import type {
  Customer,
  InternalMessage,
  PettyCashEntry,
  SalesProduct,
  ScheduleEntry,
  Staff,
  Ticket,
  Vendor,
} from '../types'
import { addDaysISO, todayISO } from '../lib/tickets'

export const STAFF: Staff[] = [
  { id: 's1', name: 'David Goel', role: 'owner', pin: '2000' },
  { id: 's2', name: 'Manager', role: 'manager', pin: '2000' },
  { id: 's3', name: 'Employee', role: 'employee', pin: '2000' },
]

export const SEED_CUSTOMERS: Customer[] = [
  {
    id: 'c1',
    accountNo: '17650',
    firstName: 'David',
    lastName: 'Goel',
    phone: '4168954745',
    email: 'david@example.com',
    address: '500 Yonge St',
    city: 'Toronto',
    province: 'ON',
    postalCode: 'M4Y1X9',
    memo: 'VIP — monthly shine plan',
    membershipTier: 'gold',
    membershipId: 'GOL-17650-01',
    shinesRemaining: 3,
    reconRemaining: 1,
    createdAt: todayISO(),
  },
  {
    id: 'c2',
    accountNo: '17651',
    firstName: 'Jane',
    lastName: 'Smith',
    phone: '4165550199',
    email: 'jane@example.com',
    address: '119 Yonge St',
    city: 'Toronto',
    province: 'ON',
    postalCode: 'M5C1W4',
    memo: '',
    membershipTier: 'silver',
    membershipId: 'SIL-1234-02',
    shinesRemaining: 1,
    reconRemaining: 0,
    createdAt: todayISO(),
  },
]

export const SEED_TICKETS: Ticket[] = [
  {
    id: 't1',
    ticketNo: 'NSR-246001',
    customerId: 'c1',
    status: 'ready',
    storeId: 'nicks',
    dropDate: todayISO(),
    readyDate: addDaysISO(3),
    rackNo: '1',
    technician: 'Sam',
    lines: [
      {
        id: 'l1',
        category: 'D',
        itemType: "Men's Dress",
        color: 'Black',
        material: 'Leather',
        description: 'Clean, Recondition & Polish',
        qty: 1,
        price: 35,
        notes: '',
      },
    ],
    payments: [],
    discount: 0,
    upCharge: 0,
    instantService: false,
    notes: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

const CATEGORIES = [
  'Brushes',
  'Shoe Polish',
  'Cleaner',
  'Conditioner',
  'Waterproofers',
  'Laces',
  'Boot Trees',
  'Stretchers',
  'Shoe Horns',
  'Insoles',
  'Foot Aids',
  'Dye',
  'Key Cut',
]

function productsFor(cat: string, i: number): SalesProduct[] {
  const names =
    cat === 'Brushes'
      ? ['Professional Brush', 'Suede Brush Wire', 'Horsehair Brush', 'Crepe Brush']
      : cat === 'Shoe Polish'
        ? ['Black Cream Polish', 'Brown Cream Polish', 'Neutral Cream', 'Edge Dressing']
        : [`${cat} Item A`, `${cat} Item B`, `${cat} Item C`]
  return names.map((name, j) => ({
    id: `p-${i}-${j}`,
    category: cat,
    name,
    price: 8.99 + j * 2 + (i % 3),
    upc: `40000${i}${j}${j}`,
    onHand: 12 - j,
    minStock: 3,
    cost: 3.5 + j,
  }))
}

export const SEED_PRODUCTS: SalesProduct[] = CATEGORIES.flatMap((c, i) => productsFor(c, i))

export const SEED_SCHEDULE: ScheduleEntry[] = [
  { id: 'sch1', date: todayISO(), time: '10:00 AM', text: 'Pickup reminder: Zhao, Yiling' },
  { id: 'sch2', date: todayISO(), time: '2:00 PM', text: 'Vendor delivery — polish stock' },
]

export const SEED_MESSAGES: InternalMessage[] = [
  {
    id: 'm1',
    sender: 'David Goel',
    title: 'Weekend hours reminder',
    body: 'Saturday open 10–4. No appointments after 3:30.',
    date: todayISO(),
  },
]

export const SEED_VENDORS: Vendor[] = [
  { id: 'v1', name: 'Saphir Canada', email: 'orders@saphir.example', phone: '4165550100' },
  { id: 'v2', name: 'Local Leather Supply', email: 'sales@lls.example', phone: '4165550101' },
]

export const SEED_PETTY: PettyCashEntry[] = [
  {
    id: 'pc1',
    date: todayISO(),
    reference: 'Coffee / supplies',
    amount: -12.5,
    clerk: 'Manager',
    type: 'expense',
  },
]

export { CATEGORIES as SALES_CATEGORIES }
