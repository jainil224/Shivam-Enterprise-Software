import {
  ShoppingCart,
  Truck,
  ShoppingBag,
  FileSpreadsheet,
  AlertCircle,
  FileMinus,
  FilePlus,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Coins,
  Scale,
  LineChart,
  PieChart,
  Landmark,
  ClipboardList,
  FileCheck,
  Package,
  LucideIcon
} from 'lucide-react';

export interface ShortcutItem {
  id: string;
  title: string;
  description: string;
  category: 'Sales' | 'Purchase' | 'Vouchers' | 'Reports' | 'Orders' | 'Manufacturing';
  icon: LucideIcon;
  plannedPhase: string;
  implemented: boolean;
  route?: string;
  hotkey?: string;
  /**
   * Extra path prefix used only for usage tracking. Modules with several routes
   * (for example the debit note book selector, entry form and register) do not
   * all live under the card's landing route.
   */
  matchPrefix?: string;
}

export const DASHBOARD_SHORTCUTS: ShortcutItem[] = [
  // --- Sales & Dispatch ---
  {
    id: 'sales',
    title: 'Sales',
    description: 'Yarn sales invoices, rate master, GST invoices and customer delivery bills.',
    category: 'Sales',
    icon: ShoppingCart,
    plannedPhase: 'Phase 7 (Sales & Invoicing)',
    implemented: false,
  },
  {
    id: 'delivery_challan',
    title: 'Delivery Challan',
    description: 'Outgoing delivery notes, yarn delivery challans and dispatch memos.',
    category: 'Sales',
    icon: Truck,
    plannedPhase: 'Phase 20 (Delivery Challan)',
    implemented: true,
    route: '/manufacturing/delivery-challan/books',
    matchPrefix: '/manufacturing/delivery-challan',
  },
  {
    id: 'credit_note',
    title: 'Credit Note',
    description: 'Sales return adjustments, rate differences and customer credit vouchers.',
    category: 'Sales',
    icon: FileMinus,
    plannedPhase: 'Phase 7 (Sales & Invoicing)',
    implemented: false,
  },
  {
    id: 'sales_order',
    title: 'Sales Order',
    description: 'Advance sales bookings, buyer order confirmations and yarn delivery commitments.',
    category: 'Orders',
    icon: ClipboardList,
    plannedPhase: 'Phase 13 (Sales & Purchase Orders)',
    implemented: true,
    route: '/transactions/sales-orders',
  },

  // --- Purchases ---
  {
    id: 'purchase',
    title: 'Purchase',
    description: 'Raw yarn and texturised polyester purchase inward entries and bills.',
    category: 'Purchase',
    icon: ShoppingBag,
    plannedPhase: 'Phase 11 (Purchase & Inward)',
    implemented: true,
    route: '/transactions/purchase',
  },
  {
    id: 'general_purchase',
    title: 'General Purchase',
    description: 'Consumables, packaging paper tubes, cartons and mill supply purchases.',
    category: 'Purchase',
    icon: FileSpreadsheet,
    plannedPhase: 'Phase 8 (Purchase & Inward)',
    implemented: false,
  },
  {
    id: 'debit_note',
    title: 'Debit Note',
    description: 'Purchase returns, supplier weight deductions, interest and purchase adjustments.',
    category: 'Purchase',
    icon: FilePlus,
    plannedPhase: 'Phase 14 (Debit Note Module)',
    implemented: true,
    route: '/transactions/debit-notes/books',
    matchPrefix: '/transactions/debit-notes',
  },
  {
    id: 'item_master',
    title: 'Item Master',
    description: 'Yarn, raw material and fabric item definitions with HSN codes, units, GST rates and default pricing.',
    category: 'Orders',
    icon: Package,
    plannedPhase: 'Phase 13 (Sales & Purchase Orders)',
    implemented: true,
    route: '/masters/items',
  },
  {
    id: 'purchase_order',
    title: 'Purchase Order',
    description: 'Raw material procurement orders and yarn purchase contracts.',
    category: 'Orders',
    icon: FileCheck,
    plannedPhase: 'Phase 13 (Sales & Purchase Orders)',
    implemented: true,
    route: '/transactions/purchase-orders',
  },

  // --- Banking & Cash Vouchers ---
  {
    id: 'bank_receipt',
    title: 'Bank Receipt',
    description: 'Customer RTGS, NEFT, cheque receipts and bank account ledger credits.',
    category: 'Vouchers',
    icon: ArrowDownLeft,
    plannedPhase: 'Phase 12 (Bank Receipt & Payment Vouchers)',
    implemented: true,
    route: '/transactions/bank-receipts',
  },
  {
    id: 'bank_payment',
    title: 'Bank Payment',
    description: 'Supplier RTGS/cheque payouts, expenses and bank disbursements.',
    category: 'Vouchers',
    icon: ArrowUpRight,
    plannedPhase: 'Phase 12 (Bank Receipt & Payment Vouchers)',
    implemented: true,
    route: '/transactions/bank-payments',
  },
  {
    id: 'ledger_accounts',
    title: 'Ledger & Bank Accounts',
    description: 'Chart of accounts, bank account ledgers, opening balances and live balances.',
    category: 'Vouchers',
    icon: Landmark,
    plannedPhase: 'Phase 12 (Ledger & Bank Account Master)',
    implemented: true,
    route: '/masters/ledger-accounts',
  },
  {
    id: 'cash_payment',
    title: 'Cash Payment',
    description: 'Factory petty cash payments, driver advances and daily labor wages.',
    category: 'Vouchers',
    icon: Wallet,
    plannedPhase: 'Phase 9 (Accounting & Financial Vouchers)',
    implemented: false,
  },
  {
    id: 'cash_receipt',
    title: 'Cash Receipt',
    description: 'Cash collections, customer advances and contra cash inward vouchers.',
    category: 'Vouchers',
    icon: Coins,
    plannedPhase: 'Phase 9 (Accounting & Financial Vouchers)',
    implemented: false,
  },

  // --- Accounts & Financial Reports ---
  {
    id: 'bill_base_report',
    title: 'Sale/Pur Bill Base Report',
    description: 'Bill base sale and purchase report with grouping, print preview, PDF and Excel export.',
    category: 'Reports',
    icon: FileSpreadsheet,
    plannedPhase: 'Phase 15 (Sales & Purchase Reports)',
    implemented: true,
    route: '/reports/sales-purchase/bill-base',
  },
  {
    id: 'bank_reconciliation',
    title: 'Bank Reconciliation',
    description: 'Bank book reconciliation with clearing dates, statement balance and A4 statement PDF.',
    category: 'Reports',
    icon: Landmark,
    plannedPhase: 'Phase 16 (Bank Reconciliation)',
    implemented: true,
    route: '/reports/bank-reconciliation',
  },
  {
    id: 'outstanding',
    title: 'Outstanding',
    description: 'Party-wise receivables (debtors) and payables (creditors) aging balances.',
    category: 'Reports',
    icon: AlertCircle,
    plannedPhase: 'Phase 9 (Accounting & Financial Reports)',
    implemented: false,
  },
  {
    id: 'trial_balance',
    title: 'Trial Balance',
    description: 'Detailed and group-wise trial balance verifying debits and credits.',
    category: 'Reports',
    icon: Scale,
    plannedPhase: 'Phase 9 (Accounting & Financial Reports)',
    implemented: false,
  },
  {
    id: 'trading_account',
    title: 'Trading Account',
    description: 'Direct manufacturing costs, yarn consumption and gross profit calculations.',
    category: 'Reports',
    icon: LineChart,
    plannedPhase: 'Phase 9 (Accounting & Financial Reports)',
    implemented: false,
  },
  {
    id: 'profit_loss',
    title: 'Profit & Loss',
    description: 'Periodic net profit analysis, operational overheads and business P&L.',
    category: 'Reports',
    icon: PieChart,
    plannedPhase: 'Phase 9 (Accounting & Financial Reports)',
    implemented: false,
  },
  {
    id: 'balance_sheet',
    title: 'Balance Sheet',
    description: 'Comprehensive financial position statement, assets and liabilities.',
    category: 'Reports',
    icon: Landmark,
    plannedPhase: 'Phase 9 (Accounting & Financial Reports)',
    implemented: false,
  },
];

// -------------------------------------------------------------
// Manufacturing Menu Hierarchy
// -------------------------------------------------------------
export interface MenuItem {
  title: string;
  description?: string;
  plannedPhase?: string;
  implemented?: boolean;
  route?: string;
  action?: string;
  children?: MenuItem[];
}

export const MANUFACTURING_MENU_ITEMS: MenuItem[] = [
  {
    title: '1. Production Receive',
    description: 'Yarn production receive entries, carton tagging, and daily receipts.',
    children: [
      {
        title: 'Entry',
        description: 'Select a production book and begin a new production receive challan.',
        plannedPhase: 'Phase 6 & 7 (Production Receive Entry)',
        implemented: true,
        route: '/manufacturing/production-receive/books',
      },
      {
        title: 'Challan Register (List-F5)',
        description: 'View, search, edit, cancel and print all saved production challans.',
        plannedPhase: 'Phase 8 & 9 (Challan Register & Printing)',
        implemented: true,
        route: '/manufacturing/production-receive/records',
      },
      {
        title: 'Production Reports',
        description: 'Machine-wise, operator-wise, and date-wise production summary.',
        plannedPhase: 'Phase 6 (Production Receive & Challan Printing)',
        implemented: false,
      },
      {
        title: 'Cartoon Stock Report',
        description: 'Inventory of finished yarn cartons by quality and grade.',
        plannedPhase: 'Phase 6 (Production Receive & Challan Printing)',
        implemented: false,
      },
      {
        title: 'Machine Master',
        description: 'Configuration of twisting, texturising, and winding machines.',
        plannedPhase: 'Phase 5 (Master Management)',
        implemented: false,
      },
      {
        title: 'Item Production',
        description: 'Yarn quality production statistics and spool output analysis.',
        plannedPhase: 'Phase 6 (Production Receive & Challan Printing)',
        implemented: false,
      },
      {
        title: 'Cartoon Mistakes',
        description: 'Defective carton logs, weight variances, and quality error tracking.',
        plannedPhase: 'Phase 6 (Production Receive & Challan Printing)',
        implemented: false,
      },
      {
        title: 'Re-Pack Issue',
        description: 'Issue of downgraded or returned cartons for re-sorting and packing.',
        plannedPhase: 'Phase 6 (Production Receive & Challan Printing)',
        implemented: false,
      },
      {
        title: 'Re-Pack Receive',
        description: 'Receipt of freshly repacked cartons back into active warehouse inventory.',
        plannedPhase: 'Phase 6 (Production Receive & Challan Printing)',
        implemented: false,
      },
    ],
  },
  {
    title: '1A. Delivery Challan',
    description: 'Create delivery challans from production receive cartons, with print/PDF.',
    children: [
      {
        title: 'Entry',
        description: 'Select delivery challan book and create a delivery challan from production receive.',
        plannedPhase: 'Phase 20 (Delivery Challan)',
        implemented: true,
        route: '/manufacturing/delivery-challan/books',
      },
      {
        title: 'Delivery Challan Register',
        description: 'View, search, edit, cancel and print saved delivery challans.',
        plannedPhase: 'Phase 20 (Delivery Challan)',
        implemented: true,
        route: '/manufacturing/delivery-challan/records',
      },
    ],
  },
  {
    title: '2. Beam Entry / Report',
    description: 'Warping beam inward, yarn length, tension registers, and beam production logs.',
    plannedPhase: 'Phase 10 (Advanced Manufacturing & Weaving)',
    implemented: false,
  },
  {
    title: '3. Job and Inventory',
    description: 'Third-party job work orders, outside twisting job cards, and contractor ledger.',
    plannedPhase: 'Phase 10 (Job Work & Outward Manufacturing)',
    implemented: false,
  },
  {
    title: '4. Consumption',
    description: 'Raw yarn to finished yarn batch conversion, yield ratios, and wastage analysis.',
    plannedPhase: 'Phase 10 (Manufacturing Consumption & Yield)',
    implemented: false,
  },
  {
    title: '5. Stock',
    description: 'Comprehensive raw yarn, WIP, and finished carton warehouse inventory.',
    plannedPhase: 'Phase 10 (Warehouse Stock Management)',
    implemented: false,
  },
  {
    title: '6. Stock Settings',
    description: 'Minimum stock level thresholds, reorder points, and warehouse bins.',
    plannedPhase: 'Phase 10 (Inventory Configuration)',
    implemented: false,
  },
  {
    title: '7. Salary Module',
    description: 'Machine operator piece-rate wages, attendance, and monthly salary rolls.',
    plannedPhase: 'Phase 11 (Payroll & Operator Wages)',
    implemented: false,
  },
];

// -------------------------------------------------------------
// Report Menu Hierarchy
// Mirrors the reference report menu: Report > Final Reports > Sale/Pur Details.
// Only entries with a real route are selectable; the rest stay labelled as planned.
// -------------------------------------------------------------
export const REPORT_MENU_ITEMS: MenuItem[] = [
  {
    title: '1. Day Book Register',
    description: 'Register reports built directly from posted vouchers and bank postings.',
    children: [
      {
        title: '1. Sale/Pur Details',
        description: 'Bill base sale and purchase register with grouping, print and Excel export.',
        plannedPhase: 'Phase 15',
        implemented: true,
        route: '/reports/sales-purchase/bill-base',
      },
      {
        title: '2. Account Details',
        description: 'Ledger account wise posting register with opening and closing balances.',
        plannedPhase: 'Phase 17',
        implemented: true,
        route: '/reports/account-ledger',
      },
      {
        title: '3. Bank Book',
        description: 'Bank book register with receipts, payments and running balance.',
        plannedPhase: 'Phase 17',
        implemented: true,
        route: '/reports/bank-book',
      },
      {
        title: '4. Cash Book',
        description: 'Cash book register with receipts, payments and running balance.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: '5. Bank Reconciliation',
        description: 'Reconcile real bank postings against the bank statement with clearing dates.',
        plannedPhase: 'Phase 16',
        implemented: true,
        route: '/reports/bank-reconciliation',
      },
    ],
  },
  {
    title: 'Final Reports',
    description: 'Final statutory and management reports built from posted documents.',
    children: [
      {
        title: 'Sale/Pur Details',
        description: 'Bill base sale and purchase reporting with grouping, print and Excel export.',
        children: [
          {
            title: 'Sale/Pur Bill Base',
            description: 'Read-only bill base report for purchase bills and purchase/sales debit notes.',
            plannedPhase: 'Phase 15',
            implemented: true,
            route: '/reports/sales-purchase/bill-base',
          },
          {
            title: 'Sale/Pur Bill Base - Item Wise',
            description: 'Item wise bill base report. Requires stored item lines on every source document.',
            plannedPhase: 'Phase 16',
            implemented: false,
          },
          {
            title: 'Sale/Pur Bill Base - Quality Wise',
            description: 'Quality wise bill base report. Requires a quality field on every source document.',
            plannedPhase: 'Phase 16',
            implemented: false,
          },
        ],
      },
      {
        title: 'Outstanding',
        description: 'Party-wise receivables and payables with aging buckets.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Trial Balance',
        description: 'Group-wise and detailed trial balance verifying debits and credits.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Trading Account',
        description: 'Direct costs, yarn consumption and gross profit calculation.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Profit & Loss',
        description: 'Periodic net profit analysis and operational overheads.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Balance Sheet',
        description: 'Financial position statement with assets and liabilities.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Party Account Ledger',
        description: 'Party wise ledger movement with opening and closing balance.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Day Book & Cash Book',
        description: 'Date wise voucher register and cash book.',
        plannedPhase: 'Phase 9',
        implemented: false,
      },
      {
        title: 'Account Wise Balance',
        description: 'Account wise opening, period Debit/Credit and closing balance from posted ledgers.',
        plannedPhase: 'Phase 19',
        implemented: true,
        route: '/reports/final-reports/account-wise-balance',
      },
    ],
  },
];

// -------------------------------------------------------------
// Bank Slip / Receipt Menu Hierarchy (Phase 18)
// Mirrors TRANSACTION > 4. Bank Slip / Receipt from the reference.
// Return Cheque is intentionally absent: the module does not exist in
// this build, so no dead menu item is created for it.
// -------------------------------------------------------------
export const BANK_SLIP_MENU_ITEMS: MenuItem[] = [
  {
    title: '1. Cheque Receipt',
    description: 'Multi-row cheque receipt entry with bill-wise outstanding adjustment.',
    plannedPhase: 'Phase 18',
    implemented: true,
    route: '/transactions/bank-receipts/books',
  },
  {
    title: '3. Reports',
    description: 'Bank Receipt register and reports for saved cheque receipts.',
    plannedPhase: 'Phase 12 & 18',
    implemented: true,
    route: '/transactions/bank-receipts',
  },
];

// -------------------------------------------------------------
// Route -> dashboard module resolution (usage tracking)
// -------------------------------------------------------------
const pathMatchesPrefix = (pathname: string, prefix: string): boolean =>
  pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`);

/**
 * Resolves the dashboard module a pathname belongs to. Used to record
 * "Frequently Used" counters from real navigation, no matter which menu
 * (dashboard card, top navigation, deep link) triggered it.
 */
export const findShortcutByPath = (pathname: string): ShortcutItem | undefined => {
  let bestMatch: ShortcutItem | undefined;
  let bestLength = -1;

  for (const item of DASHBOARD_SHORTCUTS) {
    if (!item.implemented) continue;
    const prefixes = [item.route, item.matchPrefix].filter(
      (prefix): prefix is string => typeof prefix === 'string' && prefix.length > 0
    );

    for (const prefix of prefixes) {
      if (!pathMatchesPrefix(pathname, prefix)) continue;
      if (prefix.length > bestLength) {
        bestMatch = item;
        bestLength = prefix.length;
      }
    }
  }

  return bestMatch;
};
