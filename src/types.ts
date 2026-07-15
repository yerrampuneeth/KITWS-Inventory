export interface Purchase {
  date: string;
  supplierName: string;
  purchaseOrderNo: string;
  invoiceNoAndDate: string;
  articleName: string;
  quantity: number;
  rate: number;
  amount: number;
  miscCharges: number;
  total: number;
  ledger: string;
  remarks: string;
  rowIndex?: number; // Row number in Google Sheet for editing
}

export interface Issue {
  indentNo: string;
  date: string;
  department: string; // CSE, CSM, ECE, or Student Sale
  articleName: string;
  quantityIndented: number;
  quantitySupplied: number;
  ledger: string; // Stock Register Page
  rate: number; // relevant for sales
  amount: number; // rate * quantitySupplied
  remarks: string;
  rowIndex?: number; // Row number in Google Sheet for editing
}

export interface StockItem {
  name: string;
  category: string;
  minStockLimit: number; // for low stock alerts
  description: string;
  rowIndex?: number;
}

export interface YearSheet {
  year: string;
  spreadsheetId: string;
}

export interface DashboardStats {
  totalItems: number;
  availableStock: number;
  totalPurchasesAmount: number;
  totalSalesAmount: number;
  totalDepartments: number;
}
