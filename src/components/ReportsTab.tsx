import { useState } from 'react';
import { FileText, Printer, FileSpreadsheet, Layers, Filter } from 'lucide-react';
import { Purchase, Issue, StockItem } from '../types';

interface ReportsTabProps {
  purchases: Purchase[];
  issues: Issue[];
  stockItems: StockItem[];
  selectedYear: string;
}

export default function ReportsTab({
  purchases,
  issues,
  stockItems,
  selectedYear,
}: ReportsTabProps) {
  const [reportType, setReportType] = useState<'monthly' | 'yearly' | 'comparative'>('monthly');
  const [selectedMonth, setSelectedMonth] = useState('07'); // Default July
  const [selectedArticle, setSelectedArticle] = useState('');

  const monthsList = [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];

  // --- FILTERS ---
  // Monthly filter
  const getMonthlyPurchases = () => {
    return purchases.filter(p => {
      if (!p.date) return false;
      const [year, month] = p.date.split('-');
      return month === selectedMonth;
    });
  };

  const getMonthlyIssues = () => {
    return issues.filter(i => {
      if (!i.date) return false;
      const [year, month] = i.date.split('-');
      return month === selectedMonth;
    });
  };

  // Comparative purchases (compare same item bought from different suppliers)
  const getComparativePurchases = () => {
    if (!selectedArticle) return purchases;
    return purchases.filter(p => p.articleName === selectedArticle);
  };

  // Print Report trigger
  const handlePrint = () => {
    window.print();
  };

  // Compute reports content based on type
  const reportPurchases = reportType === 'monthly' 
    ? getMonthlyPurchases() 
    : reportType === 'yearly' 
    ? purchases 
    : getComparativePurchases();

  const reportIssues = reportType === 'monthly' 
    ? getMonthlyIssues() 
    : reportType === 'yearly' 
    ? issues 
    : [];

  const totalReportPurchasesAmount = reportPurchases.reduce((sum, p) => sum + p.total, 0);
  const totalReportIssuesAmount = reportIssues.reduce((sum, i) => sum + i.amount, 0);

  return (
    <div className="space-y-6 animate-fade-in" id="kitsw-reports-tab">
      
      {/* Control Panel (Hidden on Print) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 print:hidden space-y-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-850 tracking-tight">Ledger Reports & Comparative Statement</h2>
          <p className="text-xs text-slate-500 leading-relaxed">Generate clean ledger transcripts of stock purchases and department indents for printing or archiving.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2">
          {/* Selector 1: Report Type */}
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Select Report Framework</label>
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setReportType('monthly')}
                className={`flex-1 text-center py-1.5 rounded-md text-xs font-bold transition ${
                  reportType === 'monthly' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setReportType('yearly')}
                className={`flex-1 text-center py-1.5 rounded-md text-xs font-bold transition ${
                  reportType === 'yearly' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Yearly
              </button>
              <button
                type="button"
                onClick={() => setReportType('comparative')}
                className={`flex-1 text-center py-1.5 rounded-md text-xs font-bold transition ${
                  reportType === 'comparative' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Comparative
              </button>
            </div>
          </div>

          {/* Selector 2: Month (for monthly) */}
          {reportType === 'monthly' && (
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Select Ledger Month</label>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-xs font-semibold transition"
              >
                {monthsList.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          )}

          {/* Selector 3: Article (for comparative) */}
          {reportType === 'comparative' && (
            <div className="md:col-span-4 animate-fade-in">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Select Article to Compare</label>
              <select
                value={selectedArticle}
                onChange={(e) => setSelectedArticle(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-xs font-semibold transition"
              >
                <option value="">-- All Articles --</option>
                {stockItems.map(item => (
                  <option key={item.name} value={item.name}>{item.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Print Trigger Column */}
          <div className="md:col-span-4 flex items-end">
            <button
              onClick={handlePrint}
              className="w-full flex items-center justify-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Sheet Frame */}
      <div className="bg-white text-slate-900 border border-slate-200 rounded-xl shadow-md p-8 print:p-0 print:border-0 print:shadow-none font-sans relative overflow-hidden">
        
        {/* Ledger Watermark */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-[0.02]">
          <Layers className="w-96 h-96 text-emerald-900" />
        </div>

        {/* College Header */}
        <div className="text-center space-y-1.5 pb-6 border-b-2 border-slate-800 relative">
          <h1 className="text-xl font-black uppercase tracking-tight text-slate-900 font-serif">
            KAKATIYA INSTITUTE OF TECHNOLOGY & SCIENCE, WARANGAL
          </h1>
          <p className="text-xs font-semibold text-slate-700 font-mono">
            YERRAGATTUGUTTA, BHEEMARAM, HANUMAKONDA, TELANGANA 506015
          </p>
          <div className="bg-slate-800 text-white text-xs px-4 py-1 inline-block rounded-md font-mono font-bold uppercase tracking-wider shadow-sm">
            {reportType === 'monthly' && `DAILY PURCHASE & ISSUE REGISTER - ${monthsList.find(m => m.value === selectedMonth)?.label} ${selectedYear}`}
            {reportType === 'yearly' && `ANNUAL STOCK AUDIT TRANSCRIPT - YEAR ${selectedYear}`}
            {reportType === 'comparative' && `COMPARATIVE RATE STATEMENT - ${selectedArticle || 'ALL ARTICLES'}`}
          </div>
        </div>

        {/* Report Metadata details */}
        <div className="grid grid-cols-2 text-xs text-slate-600 font-mono py-4 border-b border-slate-200">
          <div>
            <p><strong>System State:</strong> LIVE Google Drive Sync</p>
            <p><strong>Authorized Administrator:</strong> KITSW Stores Officer (Admin)</p>
          </div>
          <div className="text-right">
            <p><strong>Working Year:</strong> {selectedYear}</p>
            <p><strong>Date Generated:</strong> {new Date().toLocaleDateString('en-IN')}</p>
          </div>
        </div>

        {/* Purchases section */}
        {reportType !== 'comparative' ? (
          <div className="space-y-6 pt-6">
            <div>
              <h3 className="text-sm font-extrabold text-slate-950 uppercase tracking-wider font-mono border-l-4 border-indigo-600 pl-2">
                Section A: Incoming Purchases (Stock Register Additions)
              </h3>
              
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 font-mono">
                      <th className="py-2 px-2 border border-slate-200">Date</th>
                      <th className="py-2 px-2 border border-slate-200">Supplier Name</th>
                      <th className="py-2 px-2 border border-slate-200">PO No.</th>
                      <th className="py-2 px-2 border border-slate-200">Bill/Invoice Info</th>
                      <th className="py-2 px-2 border border-slate-200">Article</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Qty</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Rate</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Amount</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Misc</th>
                      <th className="py-2 px-2 border border-slate-200 text-right bg-emerald-50">Total</th>
                      <th className="py-2 px-2 border border-slate-200">Ledger Folio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reportPurchases.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="text-center py-6 text-slate-500 font-medium font-mono italic">
                          No purchase bills found for this filter period.
                        </td>
                      </tr>
                    ) : (
                      reportPurchases.map((p, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2 px-2 border border-slate-200 font-mono whitespace-nowrap">{p.date}</td>
                          <td className="py-2 px-2 border border-slate-200 whitespace-nowrap">{p.supplierName}</td>
                          <td className="py-2 px-2 border border-slate-200 font-mono whitespace-nowrap">{p.purchaseOrderNo || '-'}</td>
                          <td className="py-2 px-2 border border-slate-200 whitespace-nowrap">{p.invoiceNoAndDate}</td>
                          <td className="py-2 px-2 border border-slate-200 font-semibold">{p.articleName}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono font-bold">{p.quantity}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono">₹{p.rate.toFixed(2)}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono">₹{p.amount.toFixed(2)}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono">₹{p.miscCharges.toFixed(2)}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono font-bold bg-emerald-50">₹{p.total.toFixed(2)}</td>
                          <td className="py-2 px-2 border border-slate-200 font-mono text-center font-bold text-amber-700">{p.ledger}</td>
                        </tr>
                      ))
                    )}
                    {reportPurchases.length > 0 && (
                      <tr className="bg-slate-50 font-bold border-t-2 border-slate-300">
                        <td colSpan={5} className="py-3 px-2 text-right uppercase tracking-wider font-mono">Total Expenditures (A):</td>
                        <td className="py-3 px-2 text-right font-mono">{reportPurchases.reduce((sum, p) => sum + p.quantity, 0)}</td>
                        <td colSpan={3} className="border-r border-slate-200"></td>
                        <td className="py-3 px-2 text-right font-mono text-emerald-800 bg-emerald-100">₹{totalReportPurchasesAmount.toFixed(2)}</td>
                        <td></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Issues Section */}
            <div className="pt-4">
              <h3 className="text-sm font-extrabold text-slate-950 uppercase tracking-wider font-mono border-l-4 border-indigo-600 pl-2">
                Section B: Stock Issues & Departmental Indents
              </h3>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 font-mono">
                      <th className="py-2 px-2 border border-slate-200">Date</th>
                      <th className="py-2 px-2 border border-slate-200">Indent / Sale No</th>
                      <th className="py-2 px-2 border border-slate-200">Department Name</th>
                      <th className="py-2 px-2 border border-slate-200">Article</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Qty Indented</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Qty Supplied</th>
                      <th className="py-2 px-2 border border-slate-200 text-right">Rate</th>
                      <th className="py-2 px-2 border border-slate-200 text-right bg-indigo-50">Total Bill</th>
                      <th className="py-2 px-2 border border-slate-200">Stock Folio</th>
                      <th className="py-2 px-2 border border-slate-200">Remarks / Roll No</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reportIssues.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="text-center py-6 text-slate-500 font-medium font-mono italic">
                          No departmental issues found for this filter period.
                        </td>
                      </tr>
                    ) : (
                      reportIssues.map((i, idx) => (
                        <tr key={idx} className="hover:bg-slate-5/50">
                          <td className="py-2 px-2 border border-slate-200 font-mono whitespace-nowrap">{i.date}</td>
                          <td className="py-2 px-2 border border-slate-200 font-mono whitespace-nowrap">{i.indentNo}</td>
                          <td className="py-2 px-2 border border-slate-200">
                            <span className="font-semibold uppercase">{i.department}</span>
                          </td>
                          <td className="py-2 px-2 border border-slate-200 font-semibold">{i.articleName}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono">{i.quantityIndented}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono font-bold">{i.quantitySupplied}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono">₹{i.rate.toFixed(2)}</td>
                          <td className="py-2 px-2 border border-slate-200 text-right font-mono font-bold bg-indigo-50">₹{i.amount.toFixed(2)}</td>
                          <td className="py-2 px-2 border border-slate-200 font-mono text-center font-bold text-amber-700">{i.ledger}</td>
                          <td className="py-2 px-2 border border-slate-200 whitespace-nowrap truncate max-w-[120px]">{i.remarks || '-'}</td>
                        </tr>
                      ))
                    )}
                    {reportIssues.length > 0 && (
                      <tr className="bg-slate-50 font-bold border-t-2 border-slate-300">
                        <td colSpan={4} className="py-3 px-2 text-right uppercase tracking-wider font-mono">Total Issues (B):</td>
                        <td className="py-3 px-2 text-right font-mono">{reportIssues.reduce((sum, i) => sum + i.quantityIndented, 0)}</td>
                        <td className="py-3 px-2 text-right font-mono">{reportIssues.reduce((sum, i) => sum + i.quantitySupplied, 0)}</td>
                        <td className="border-r border-slate-200"></td>
                        <td className="py-3 px-2 text-right font-mono text-indigo-800 bg-indigo-100">₹{totalReportIssuesAmount.toFixed(2)}</td>
                        <td colSpan={2}></td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* COMPARATIVE STATEMENT SPECIFIC VIEW */
          <div className="space-y-6 pt-6">
            <div>
              <h3 className="text-sm font-extrabold text-slate-950 uppercase tracking-wider font-mono border-l-4 border-indigo-600 pl-2">
                Comparative Rate & Expense Analysis (Supplier Bids Comparison)
              </h3>
              <p className="text-xs text-slate-500 mt-1 font-mono">
                Cross-references the unit rates and amounts offered by different suppliers for <strong>{selectedArticle || 'All Catalog Articles'}</strong>.
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 font-mono">
                      <th className="py-2 px-3 border border-slate-200">Date</th>
                      <th className="py-2 px-3 border border-slate-200">Supplier Name</th>
                      <th className="py-2 px-3 border border-slate-200">Article Name</th>
                      <th className="py-2 px-3 border border-slate-200 text-right">Quantity</th>
                      <th className="py-2 px-3 border border-slate-200 text-right bg-rose-50/50">Unit Rate (₹)</th>
                      <th className="py-2 px-3 border border-slate-200 text-right">Base Amount</th>
                      <th className="py-2 px-3 border border-slate-200 text-right">Misc Charges</th>
                      <th className="py-2 px-3 border border-slate-200 text-right bg-rose-50 font-bold">Total Bill Paid</th>
                      <th className="py-2 px-3 border border-slate-200">Invoice Ref</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {reportPurchases.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-6 text-slate-500 font-medium font-mono italic">
                          No purchase bills found for article comparison. Select another article.
                        </td>
                      </tr>
                    ) : (
                      reportPurchases.map((p, idx) => {
                        // Find if this is the cheapest unit rate for the item
                        const identicalItems = reportPurchases.filter(item => item.articleName === p.articleName);
                        const minRate = Math.min(...identicalItems.map(item => item.rate));
                        const isCheapest = p.rate === minRate && identicalItems.length > 1;

                        return (
                          <tr key={idx} className={`hover:bg-slate-50/50 ${isCheapest ? 'bg-emerald-50/40 font-semibold' : ''}`}>
                            <td className="py-2.5 px-3 border border-slate-200 font-mono">{p.date}</td>
                            <td className="py-2.5 px-3 border border-slate-200">
                              <span className="font-bold">{p.supplierName}</span>
                              {isCheapest && <span className="text-[9px] bg-emerald-600 text-white rounded px-1.5 py-0.5 ml-2 uppercase tracking-wide font-mono">Best Rate</span>}
                            </td>
                            <td className="py-2.5 px-3 border border-slate-200 font-semibold text-slate-900">{p.articleName}</td>
                            <td className="py-2.5 px-3 border border-slate-200 text-right font-mono">{p.quantity}</td>
                            <td className={`py-2.5 px-3 border border-slate-200 text-right font-mono font-bold ${isCheapest ? 'text-emerald-700' : 'text-slate-900'}`}>
                              ₹{p.rate.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 border border-slate-200 text-right font-mono">₹{p.amount.toFixed(2)}</td>
                            <td className="py-2.5 px-3 border border-slate-200 text-right font-mono">₹{p.miscCharges.toFixed(2)}</td>
                            <td className="py-2.5 px-3 border border-slate-200 text-right font-mono font-bold bg-rose-50/40">₹{p.total.toFixed(2)}</td>
                            <td className="py-2.5 px-3 border border-slate-200 font-mono text-slate-500">{p.invoiceNoAndDate}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Comparative Summary cards */}
              {reportPurchases.length > 1 && selectedArticle && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                  <div className="text-xs">
                    <h4 className="font-bold text-slate-900 uppercase">Rate Variation Analysis:</h4>
                    <p className="text-slate-600 mt-1 font-mono">
                      Lowest Rate paid: <strong>₹{Math.min(...reportPurchases.map(p => p.rate)).toFixed(2)}</strong> per unit.
                    </p>
                    <p className="text-slate-600 font-mono">
                      Highest Rate paid: <strong>₹{Math.max(...reportPurchases.map(p => p.rate)).toFixed(2)}</strong> per unit.
                    </p>
                  </div>
                  <div className="text-xs text-right sm:text-left">
                    <h4 className="font-bold text-slate-900 uppercase">Vendor Distribution:</h4>
                    <p className="text-slate-600 mt-1 font-mono">
                      Registered suppliers: <strong>{new Set(reportPurchases.map(p => p.supplierName)).size} vendors</strong>
                    </p>
                    <p className="text-slate-600 font-mono">
                      Cumulative weight purchased: <strong>{reportPurchases.reduce((sum, p) => sum + p.quantity, 0)} units</strong>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Traditional Audit signatures line (No manual signature box, but official sign-offs) */}
        <div className="mt-16 grid grid-cols-3 text-center text-xs font-mono font-bold text-slate-800 border-t border-slate-300 pt-10">
          <div>
            <p className="border-b border-slate-400 pb-2 mx-6"></p>
            <p className="mt-1 uppercase">Prepared by Stores Assistant</p>
          </div>
          <div>
            <p className="border-b border-slate-400 pb-2 mx-6"></p>
            <p className="mt-1 uppercase">Verified by Stores Superintendent</p>
          </div>
          <div>
            <p className="border-b border-slate-400 pb-2 mx-6"></p>
            <p className="mt-1 uppercase">Officer In-Charge Inventory</p>
          </div>
        </div>

      </div>

    </div>
  );
}
