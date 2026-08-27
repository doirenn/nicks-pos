import React, { createContext, useContext, useState, useCallback } from 'react';

export interface TourStep {
  icon: string;
  title: string;
  description: string;
}

// Page-specific tour steps, keyed by route prefix
const ROUTE_TOURS: Record<string, TourStep[]> = {
  '/home': [
    {
      icon: '🏠',
      title: 'Home Dashboard',
      description: 'This is your main hub. Quick-action tiles let you jump straight into the most common tasks — dropping off a new order, looking up a customer, checking the schedule, and more. Tiles only show the actions available for your role.',
    },
    {
      icon: '🗂️',
      title: 'Quick-Action Tiles',
      description: 'Tap any tile to navigate instantly. "New Order" starts a drop-off, "Customer" opens the customer lookup, "Pickup" opens the ticket pickup screen, and "Racking" lets you assign rack numbers to finished tickets.',
    },
    {
      icon: '📅',
      title: 'At-a-Glance Info',
      description: 'The dashboard also shows today\'s date and time, your logged-in name, and any alerts that need attention — like tickets that are overdue or ready for pickup today.',
    },
  ],
  '/pos': [
    {
      icon: '🔍',
      title: 'Customer Lookup',
      description: 'Start here whenever a customer walks in. Search by last name, phone number, or account number. The results table shows their name, contact info, and account type so you can confirm the right person before proceeding.',
    },
    {
      icon: '➕',
      title: 'New vs. Existing Customer',
      description: 'If the customer is already in the system, select their row and choose "Drop Off" to start a new ticket. If they\'re new, click "New Customer" to register them first — you\'ll be guided through the registration form.',
    },
    {
      icon: '🎫',
      title: 'Viewing Past Tickets',
      description: 'After selecting a customer, you can view their full ticket history, check outstanding balances, and reprint old receipts — all without leaving this screen.',
    },
  ],
  '/new-customer': [
    {
      icon: '👤',
      title: 'Register a New Customer',
      description: 'Fill in the customer\'s name, address, and phone number. The account number is assigned automatically. Only the last name is required to save — all other fields can be filled in later.',
    },
    {
      icon: '📞',
      title: 'Contact Details',
      description: 'Entering a phone number allows staff to call or text when an order is ready. The address field is used for delivery orders and mailing statements.',
    },
    {
      icon: '💳',
      title: 'Account Type',
      description: 'Most walk-in customers are "Regular" (R). Business accounts, prepaid accounts, and charge accounts have different codes. If you\'re unsure, leave it as Regular — a manager can update it later.',
    },
  ],
  '/new-order': [
    {
      icon: '📝',
      title: 'Drop Off a New Order',
      description: 'Add each item the customer is leaving for repair or cleaning. Choose the category (e.g. Shoe Repair, Cleaning), enter the quantity, and select or type the service description.',
    },
    {
      icon: '💰',
      title: 'Pricing',
      description: 'Prices are pulled from the service catalogue automatically when you select a service. You can adjust the price manually if a special rate applies — the receipt will always show the final amount.',
    },
    {
      icon: '📅',
      title: 'Ready Date',
      description: 'Set the date the order will be ready for pickup. This drives the "Ready Today" list and customer notifications. The system defaults to 7 days out — adjust as needed per the job.',
    },
    {
      icon: '🏷️',
      title: 'Rack & Notes',
      description: 'Assign a rack number if you know where the item will be stored. Add any notes (colour, material, special instructions) that the technician needs to see on their work ticket.',
    },
    {
      icon: '🖨️',
      title: 'Print Receipt & Label',
      description: 'When you save the order a bag label (6 cm × 3.5 cm, two side-by-side copies) and a two-part receipt print automatically. Both show the ticket number and a barcode for fast lookup.',
    },
  ],
  '/payment': [
    {
      icon: '💳',
      title: 'Process Payment',
      description: 'Choose the payment method: Cash, Card, or Cheque. Enter the amount tendered and the system calculates change automatically. Multiple payment methods can be split across one ticket.',
    },
    {
      icon: '🧾',
      title: 'Receipt on Completion',
      description: 'After confirming payment the system marks the ticket as Paid and prints the customer copy of the receipt. The store copy is retained in the system and can be reprinted any time.',
    },
  ],
  '/ticket-search': [
    {
      icon: '🔎',
      title: 'Ticket Search',
      description: 'Find any ticket by ticket number, customer name, phone, or rack number. This is the fastest way to look up an order when a customer calls to check status or when you need to make changes.',
    },
    {
      icon: '✏️',
      title: 'Edit & Void',
      description: 'Select a ticket to view its full detail. From there you can edit items, adjust the price, reprint the receipt or label, or void the ticket if the order was cancelled. Voids require confirmation.',
    },
    {
      icon: '📋',
      title: 'Status Badges',
      description: 'Each ticket shows its current status — OPEN (dropped off, in progress), READY (finished, waiting for pickup), PICKED UP (completed), or VOID. Filter by status to see just the tickets you need.',
    },
  ],
  '/racking': [
    {
      icon: '🗄️',
      title: 'Assign Rack Numbers',
      description: 'When a finished order comes back from the technician, scan or type the ticket number here and assign a rack location. This tells staff exactly where to find the item when the customer arrives.',
    },
    {
      icon: '✅',
      title: 'Mark as Ready',
      description: 'Assigning a rack number automatically changes the ticket status from OPEN to READY and triggers the "Ready Today" count on the home dashboard, so the whole team knows it\'s done.',
    },
  ],
  '/pickup': [
    {
      icon: '📦',
      title: 'Customer Pickup',
      description: 'This screen handles handing orders back to customers. It shows the full ticket detail, piece count, rack location, and balance owing — everything you need to complete the transaction quickly.',
    },
    {
      icon: '💵',
      title: 'Collect Payment',
      description: 'If there\'s a balance owing, click "Pick Up" to start the payment flow. The ticket moves to PICKED UP status only after payment is confirmed.',
    },
    {
      icon: '↩️',
      title: 'Unpickup & Void',
      description: '"Unpickup" returns a ticket to READY status if it was marked picked up in error. "Void" cancels the ticket with a two-step confirmation to prevent accidents.',
    },
  ],
  '/operations': [
    {
      icon: '⏳',
      title: 'Work In Progress',
      description: 'See all open tickets currently in the shop. Filter by Today, Tomorrow, or All to prioritise what needs to go out. Each row shows the customer, rack, service, and ready date.',
    },
    {
      icon: '📊',
      title: 'Sales History',
      description: 'Review closed tickets and completed jobs. Use this to answer customer questions about past orders or to check what was processed on a particular day.',
    },
    {
      icon: '📦',
      title: 'Stock Management',
      description: 'Update inventory counts for supplies you use in the shop. The Low Stock tab highlights items that have fallen below their reorder threshold so you can place an order before you run out.',
    },
  ],
  '/supplies': [
    {
      icon: '🧰',
      title: 'Supplies Inventory',
      description: 'Track every supply item used in the shop — adhesives, dyes, laces, and more. Each item shows its current stock level, cost, and reorder threshold.',
    },
    {
      icon: '📥',
      title: 'Receive Stock',
      description: 'When a delivery arrives, select the item and click "Receive" to add the new quantity. The system logs who received the stock and when, so you always have a complete audit trail.',
    },
    {
      icon: '📉',
      title: 'Stock History',
      description: 'Click any supply item to see a full log of every stock change — receipts, usage, and adjustments — so you can spot discrepancies and plan future orders accurately.',
    },
  ],
  '/schedule': [
    {
      icon: '📅',
      title: 'Staff Schedule',
      description: 'View and manage the week\'s work schedule for all staff. Each staff member\'s shifts are displayed in a weekly grid. Managers can add, edit, and remove shifts.',
    },
    {
      icon: '➕',
      title: 'Adding Shifts',
      description: 'Click on a day cell to add a shift. Enter the start and end times, assign the staff member, and save. The schedule updates immediately for everyone.',
    },
  ],
  '/message': [
    {
      icon: '💬',
      title: 'Internal Messages',
      description: 'Leave notes and messages for other staff members — shift handover notes, customer callbacks, special instructions for technicians. Messages are visible to the whole team.',
    },
    {
      icon: '📌',
      title: 'Pinned Alerts',
      description: 'Important messages can be pinned to stay at the top of the list. Use this for urgent instructions that everyone needs to see before starting their shift.',
    },
  ],
  '/management': [
    {
      icon: '⚙️',
      title: 'Management Tools',
      description: 'This hub gives managers access to every administrative function in the system. Tiles lead to Closing, Inventory, Reports, Statements, Staff management, Supplies, and more.',
    },
    {
      icon: '🔒',
      title: 'Day-End Closing',
      description: 'Run the Closing tile at the end of each business day. Count cash by denomination, reconcile checks, and the system calculates shortages or surpluses automatically.',
    },
    {
      icon: '📦',
      title: 'Physical Inventory',
      description: 'Use the Inventory tile periodically to scan tickets physically in the store. The system compares scanned locations against expected rack numbers and flags missing or misplaced tickets.',
    },
    {
      icon: '💵',
      title: 'Petty Cash',
      description: 'Record small cash disbursements from the drawer — supplies, postage, miscellaneous expenses. Every entry is logged with the amount, description, and staff member responsible.',
    },
  ],
  '/reports': [
    {
      icon: '📊',
      title: 'Reports Library',
      description: 'Generate detailed reports across five categories: Sales, Counter, Customer, Delivery, and Tickets. Each report can be filtered by date range using the from/to date pickers.',
    },
    {
      icon: '📈',
      title: 'Sales Summary',
      description: 'The Sales Summary shows total revenue, ticket count, items sold, and average order value for any period. Run it daily for a quick end-of-day snapshot or weekly for trend analysis.',
    },
    {
      icon: '🧾',
      title: 'Payment Journal',
      description: 'The Payment Journal lists every transaction with payment method, amount, and timestamp. Use it to verify card terminal totals and reconcile the cash drawer.',
    },
  ],
  '/statement': [
    {
      icon: '📋',
      title: 'Customer Statements',
      description: 'Generate and print billing statements for customers with outstanding balances. Choose from Individual (one customer), Balance Due (all who owe money), All Customers, or Summary.',
    },
    {
      icon: '🖨️',
      title: 'Print Preview',
      description: 'Click "Preview" on any statement type to see exactly what will print before sending it. The print version is formatted for mailing — no app navigation or branding appears on the printed page.',
    },
  ],
  '/manager': [
    {
      icon: '👔',
      title: 'Manager Hub',
      description: 'The manager-exclusive area for performance tracking, process management, and business insights. Only users with the Manager role can access these screens.',
    },
    {
      icon: '📊',
      title: 'Graphs & Analytics',
      description: 'View revenue trends, ticket volume charts, and service breakdowns over any date range. Use these to identify busy periods, popular services, and growth patterns.',
    },
    {
      icon: '👥',
      title: 'Clerk Evaluation',
      description: 'Review per-staff ticket counts and revenue contributions for any period. Use the Manager Search → Clerk Evaluation tab to generate performance reports by employee.',
    },
  ],
  '/manager-search': [
    {
      icon: '🔍',
      title: 'Manager Search',
      description: 'A powerful multi-tab search tool for managers. Search customers by type, name, address, phone, or card. Each tab shows relevant results in the same results table format.',
    },
    {
      icon: '✏️',
      title: 'Edited Tickets',
      description: 'The Edited Tickets tab shows an audit trail of every ticket that has been modified after creation — who changed it, when, and what was changed. Essential for reviewing discrepancies.',
    },
    {
      icon: '👥',
      title: 'Clerk Evaluation',
      description: 'Select a date range and a staff member to see their ticket count and total revenue for that period. Use this for performance reviews and commission calculations.',
    },
    {
      icon: '💳',
      title: 'Credit Card History',
      description: 'Enter a 4-digit search code on the numeric keypad to look up credit card transactions. Results show the transaction date, amount, ticket number, and card type.',
    },
  ],
  '/staff': [
    {
      icon: '👥',
      title: 'Staff Management',
      description: 'Add, edit, and manage staff accounts. Each staff member has a name, role (Employee or Manager), and a 4-digit PIN for logging in at the POS terminal.',
    },
    {
      icon: '🔑',
      title: 'PINs & Roles',
      description: 'Staff log in using their PIN — no usernames or passwords. Manager role unlocks the Management hub, Manager Search, and other restricted areas. PINs should be kept confidential.',
    },
  ],
  '/utility': [
    {
      icon: '🔧',
      title: 'System Utility',
      description: 'Utility settings are for IT and manager use. Here you can configure printers, adjust the on-screen display, manage backups, and run database maintenance tasks.',
    },
    {
      icon: '🖨️',
      title: 'Printer Setup',
      description: 'Configure the receipt printer (80mm) and label printer (60mm) from the Printer tile. Make sure paper is loaded correctly — the system uses ESC/POS commands for direct printing.',
    },
  ],
  '/closing': [
    {
      icon: '🔒',
      title: 'Day-End Closing',
      description: 'Run this every evening before the last person leaves. Count all bills and coins in the drawer, enter the totals, and the system compares them against what the POS recorded for the day.',
    },
    {
      icon: '💵',
      title: 'Counting Cash',
      description: 'Enter the number of each bill and coin denomination — not the dollar amount, just the count. The system multiplies automatically. Bills and coins are totalled separately then combined.',
    },
    {
      icon: '⚖️',
      title: 'Shortage & Surplus',
      description: 'The reconciliation panel shows the expected cash (opening balance + cash sales) vs. what you counted. Green means balanced, red means there\'s a shortage, yellow means a surplus. Investigate before submitting.',
    },
    {
      icon: '✅',
      title: 'Submit & Print',
      description: 'Click "Submit Day-End Closing" to record the result. Print the closing report for your records. The report shows all totals and the final shortage/surplus figure.',
    },
  ],
  '/petty-cash': [
    {
      icon: '💵',
      title: 'Petty Cash Log',
      description: 'Every time cash is taken from the drawer for a small expense, record it here. Common entries include cleaning supplies, postage stamps, and small tool purchases.',
    },
    {
      icon: '➕',
      title: 'Adding an Entry',
      description: 'Click "+ Add Entry", type a clear description of what was purchased, enter the amount, and select the staff member responsible. This creates a permanent record tied to that date and person.',
    },
    {
      icon: '📅',
      title: 'Filtering by Date',
      description: 'Use the date filter to see just the entries for a specific day — handy when reconciling petty cash at the end of the week or checking a particular day\'s expenses.',
    },
  ],
  '/inventory': [
    {
      icon: '📦',
      title: 'Physical Inventory',
      description: 'Periodically scan every ticket physically in the store to verify that the system matches reality. This helps find misplaced orders before a customer comes to pick them up.',
    },
    {
      icon: '📟',
      title: 'Scanning Tickets',
      description: 'Type or scan the ticket number into the field at the top. Optionally enter the rack where you found it. The system automatically checks whether it matches the expected rack.',
    },
    {
      icon: '🚨',
      title: 'Status Codes',
      description: 'Tickets get one of four statuses: ✅ In Store (found on correct rack), ⚠️ Wrong Rack (found but in wrong location), ❓ Unknown (scanned but status unclear), 🚨 Missing (not found anywhere).',
    },
    {
      icon: '📝',
      title: 'Write-Offs',
      description: 'If a ticket is confirmed missing after a thorough search, use the Write-Off button to flag it. A manager should authorise all write-offs — they are permanent and cannot be undone.',
    },
  ],
  '/edit-ticket': [
    {
      icon: '✏️',
      title: 'Edit Ticket',
      description: 'Modify an existing ticket — add or remove items, adjust quantities, change the price, update the ready date, or edit notes. All changes are logged in the audit trail.',
    },
    {
      icon: '💾',
      title: 'Saving Changes',
      description: 'Click Save when done. If the ticket has already been paid, editing it will flag it as modified and the audit log will record who made the change and when.',
    },
  ],
  '/customer-detail': [
    {
      icon: '👤',
      title: 'Customer Detail',
      description: 'A complete view of one customer\'s account — their contact details, account type, full ticket history, and balance owing. Use this screen to update their information or review past orders.',
    },
    {
      icon: '🎫',
      title: 'Ticket History',
      description: 'Every ticket ever created for this customer is listed here with date, status, total, and rack number. Click any ticket to open it and see the full detail or reprint documents.',
    },
  ],
  '/sales-item': [
    {
      icon: '🛍️',
      title: 'Sales Items & Retail',
      description: 'Manage the catalogue of services and retail products available for sale. Each item has a name, category, price, and stock count. Items here appear in the drop-off order form.',
    },
    {
      icon: '➕',
      title: 'Adding Items',
      description: 'Click "New Item" to add a new service or product. Enter the name, assign it to a category (e.g. Shoe Repair, Cleaning), set the default price, and save. It\'s immediately available on new orders.',
    },
  ],
};

// Fallback general tour shown on unknown routes
const GENERAL_TOUR: TourStep[] = [
  {
    icon: '👟',
    title: 'Welcome to Best Foot Forward POS',
    description: 'This system manages every aspect of the shoe repair shop — customer drop-offs, pickups, payments, scheduling, and management reporting. The top navigation bar lets you jump between the main sections quickly.',
  },
  {
    icon: '🔐',
    title: 'Logging In',
    description: 'Each staff member logs in with their 4-digit PIN. Your role (Employee or Manager) determines which screens you can access. Managers have additional access to reports, closing, and search tools.',
  },
  {
    icon: '🏠',
    title: 'Home Dashboard',
    description: 'After logging in you land on the Home screen. Use the quick-action tiles to drop off a new order, look up a customer, process a pickup, or navigate to any other part of the system.',
  },
  {
    icon: '🎫',
    title: 'Ticket Lifecycle',
    description: 'Every order goes through the same journey: Drop Off → Racking (when finished) → Pickup → Payment. You can track where any ticket is in this process from Ticket Search at any time.',
  },
  {
    icon: '❓',
    title: 'Getting Help',
    description: 'Click the ? button in the top navigation bar on any screen to open a page-specific tour like this one. Each tour explains what the screen does and walks you through the key actions step by step.',
  },
];

// ─── Context ──────────────────────────────────────────────────────────────────

interface TourContextValue {
  isOpen: boolean;
  steps: TourStep[];
  currentIndex: number;
  startTour: (route: string) => void;
  closeTour: () => void;
  goNext: () => void;
  goPrev: () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const startTour = useCallback((route: string) => {
    // Find the best matching tour by checking route prefixes (longest match wins)
    const match = Object.keys(ROUTE_TOURS)
      .filter(prefix => route.startsWith(prefix))
      .sort((a, b) => b.length - a.length)[0];

    setSteps(match ? ROUTE_TOURS[match] : GENERAL_TOUR);
    setCurrentIndex(0);
    setIsOpen(true);
  }, []);

  const closeTour = useCallback(() => setIsOpen(false), []);
  const goNext = useCallback(() => setCurrentIndex(i => i + 1), []);
  const goPrev = useCallback(() => setCurrentIndex(i => i - 1), []);

  return (
    <TourContext.Provider value={{ isOpen, steps, currentIndex, startTour, closeTour, goNext, goPrev }}>
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used inside TourProvider');
  return ctx;
}
