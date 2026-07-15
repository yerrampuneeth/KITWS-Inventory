import { Package, TrendingUp, ShoppingBag, CreditCard, Building, AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import { Purchase, Issue, StockItem } from '../types';

interface DashboardProps {
  purchases: Purchase[];
  issues: Issue[];
  stockItems: StockItem[];
  onTabChange: (tab: 'purchases' | 'indents' | 'inventory' | 'reports') => void;
}

export default function Dashboard({
  purchases,
  issues,
  stockItems,
  onTabChange,
}: DashboardProps) {
  // 1. Calculate Real-Time Stock of each article
  const articleStockMap: { [key: string]: number } = {};
  
  // Start with purchases
  purchases.forEach(p => {
    const name = p.articleName.trim();
    articleStockMap[name] = (articleStockMap[name] || 0) + p.quantity;
  });

  // Subtract issues
  issues.forEach(i => {
    const name = i.articleName.trim();
    articleStockMap[name] = (articleStockMap[name] || 0) - i.quantitySupplied;
  });

  // Calculate Metrics
  const totalRegisteredItems = stockItems.length;
  
  let totalAvailableStockUnits = 0;
  Object.values(articleStockMap).forEach(stock => {
    if (stock > 0) totalAvailableStockUnits += stock;
  });

  const totalPurchasesAmount = purchases.reduce((sum, p) => sum + p.total, 0);
  const totalSalesAmount = issues.reduce((sum, i) => sum + i.amount, 0);

  // Unique departments count
  const departments = new Set(issues.map(i => i.department).filter(d => d && d !== ''));
  const totalDepartments = departments.size || 3; // default CSE, CSM, ECE if empty

  // Identify Low Stock Items
  const lowStockAlerts = stockItems.map(item => {
    const currentStock = articleStockMap[item.name.trim()] || 0;
    const isLow = currentStock <= item.minStockLimit;
    return {
      ...item,
      currentStock,
      isLow,
    };
  }).filter(item => item.isLow);

  // Group items by category for visual graph
  const categoryCount: { [key: string]: { count: number; stock: number } } = {};
  stockItems.forEach(item => {
    const cat = item.category || 'Uncategorized';
    if (!categoryCount[cat]) {
      categoryCount[cat] = { count: 0, stock: 0 };
    }
    categoryCount[cat].count += 1;
    categoryCount[cat].stock += (articleStockMap[item.name.trim()] || 0);
  });

  const categoryData = Object.entries(categoryCount).map(([name, val]) => ({
    name,
    count: val.count,
    stock: Math.max(0, val.stock),
  }));

  // Define Category colors
  const catColors: { [key: string]: string } = {
    'Stationery': 'bg-blue-500 text-blue-500 border-blue-500',
    'Electrical': 'bg-amber-500 text-amber-500 border-amber-500',
    'Sanitation': 'bg-teal-500 text-teal-500 border-teal-500',
    'Drawing Sheets': 'bg-rose-500 text-rose-500 border-rose-500',
    'Records': 'bg-indigo-500 text-indigo-500 border-indigo-500',
    'Paints': 'bg-emerald-500 text-emerald-500 border-emerald-500',
    'Uncategorized': 'bg-slate-500 text-slate-500 border-slate-500',
  };

  return (
    <div className="space-y-6" id="kitsw-dashboard">
      
      {/* Real-time Storage Information Banner */}
      <div className="bg-gradient-to-r from-indigo-50/40 to-blue-50/40 border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-100 p-2 rounded-lg text-indigo-600 border border-indigo-200">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-800">Zero Database Architecture</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              All inventory transactions and stocks are stored directly in your college Google Sheet and Drive. Computations occur in real-time.
            </p>
          </div>
        </div>
        <div className="text-xs font-mono font-bold bg-white text-slate-600 px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm shrink-0">
          Year-Wise Mode ACTIVE
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Metric 1 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-500">Total Items</span>
            <Package className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{totalRegisteredItems}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Master catalog entries</p>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-500">Available Stock</span>
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{totalAvailableStockUnits}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Total physical units</p>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-500">Total Purchases</span>
            <ShoppingBag className="w-5 h-5 text-amber-500" />
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">₹{totalPurchasesAmount.toLocaleString('en-IN')}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Working Year Total</p>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:shadow transition">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-500">Total Sales</span>
            <CreditCard className="w-5 h-5 text-rose-500" />
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">₹{totalSalesAmount.toLocaleString('en-IN')}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Records & drawing sheets</p>
          </div>
        </div>

        {/* Metric 5 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:shadow transition col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-bold uppercase tracking-wider font-mono text-slate-500">Departments</span>
            <Building className="w-5 h-5 text-sky-500" />
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-bold text-slate-900 tracking-tight">{totalDepartments}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Active indentees</p>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts & Category Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Low Stock Panel (7 Columns) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 shadow-sm rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h3 className="text-base font-bold text-slate-850">Low Stock Alerts</h3>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/50">
              {lowStockAlerts.length} Warnings
            </span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[300px] mt-4 space-y-3 pr-1">
            {lowStockAlerts.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs font-mono italic">
                🎉 Excellent! All stock levels are above threshold limits.
              </div>
            ) : (
              lowStockAlerts.map(item => {
                const percentage = item.minStockLimit > 0 
                  ? Math.min(100, Math.round((item.currentStock / item.minStockLimit) * 100))
                  : 0;

                return (
                  <div key={item.name} className="bg-slate-50/50 border border-slate-100 rounded-lg p-3 hover:border-slate-200 transition flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-slate-800 truncate">{item.name}</span>
                        <span className="text-[9px] bg-slate-200/80 px-2 py-0.5 rounded text-slate-600 uppercase font-mono tracking-wider font-bold">
                          {item.category}
                        </span>
                      </div>
                      
                      {/* Bar indicator */}
                      <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${item.currentStock === 0 ? 'bg-rose-500' : 'bg-amber-500'}`} 
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-bold text-slate-700">
                        Stock: <span className={item.currentStock === 0 ? 'text-rose-600 font-extrabold' : 'text-amber-600'}>{item.currentStock}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        Limit: {item.minStockLimit}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Category breakdown Panel (5 Columns) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 shadow-sm rounded-xl p-5 flex flex-col">
          <h3 className="text-base font-bold text-slate-850 pb-4 border-b border-slate-100">
            Category Stocks (Units)
          </h3>

          <div className="flex-1 flex flex-col justify-center space-y-4 mt-4">
            {categoryData.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-xs font-mono italic">
                No articles listed yet. Add items in the inventory tab!
              </div>
            ) : (
              categoryData.map(cat => {
                const maxStock = Math.max(...categoryData.map(c => c.stock), 1);
                const barWidth = Math.max(5, Math.round((cat.stock / maxStock) * 100));
                
                // Color bar based on category
                const isStationery = cat.name === 'Stationery';
                const isElectrical = cat.name === 'Electrical';
                const isSanitation = cat.name === 'Sanitation';
                const isDrawing = cat.name === 'Drawing Sheets';
                const isRecords = cat.name === 'Records';
                const isPaints = cat.name === 'Paints';

                const barColor = isStationery ? 'bg-blue-600' :
                                 isElectrical ? 'bg-amber-500' :
                                 isSanitation ? 'bg-teal-500' :
                                 isDrawing ? 'bg-rose-500' :
                                 isRecords ? 'bg-indigo-500' :
                                 isPaints ? 'bg-emerald-500' : 'bg-slate-400';

                return (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-semibold">{cat.name}</span>
                      <span className="font-mono font-bold text-slate-800">{cat.stock} units</span>
                    </div>
                    <div className="w-full bg-slate-100 h-3 rounded-md overflow-hidden relative">
                      <div 
                        className={`h-full rounded-md ${barColor} transition-all duration-550`} 
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Quick Actions Shortcuts */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-xl p-5">
        <h3 className="text-sm font-bold text-slate-700 mb-4 uppercase tracking-wider font-mono">Quick Workflows</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <button 
            onClick={() => onTabChange('purchases')}
            className="group flex items-center justify-between bg-slate-50 border border-slate-150 hover:border-indigo-500 hover:bg-indigo-50/10 p-4 rounded-xl text-left transition"
          >
            <div>
              <h4 className="text-xs font-bold text-slate-800">New Purchase Bill</h4>
              <p className="text-[10px] text-slate-500 mt-1">Record supplier bill, PO and ledger folio</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-450 group-hover:text-indigo-600 transition-transform group-hover:translate-x-1" />
          </button>

          <button 
            onClick={() => onTabChange('indents')}
            className="group flex items-center justify-between bg-slate-50 border border-slate-150 hover:border-indigo-500 hover:bg-indigo-50/10 p-4 rounded-xl text-left transition"
          >
            <div>
              <h4 className="text-xs font-bold text-slate-800">Department Indent</h4>
              <p className="text-[10px] text-slate-500 mt-1">Issue stock items to departments or rolls</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-450 group-hover:text-indigo-600 transition-transform group-hover:translate-x-1" />
          </button>

          <button 
            onClick={() => onTabChange('inventory')}
            className="group flex items-center justify-between bg-slate-50 border border-slate-150 hover:border-indigo-500 hover:bg-indigo-50/10 p-4 rounded-xl text-left transition"
          >
            <div>
              <h4 className="text-xs font-bold text-slate-800">Article Catalog</h4>
              <p className="text-[10px] text-slate-500 mt-1">Register new items and modify alerts</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-450 group-hover:text-indigo-600 transition-transform group-hover:translate-x-1" />
          </button>

          <button 
            onClick={() => onTabChange('reports')}
            className="group flex items-center justify-between bg-slate-50 border border-slate-150 hover:border-indigo-500 hover:bg-indigo-50/10 p-4 rounded-xl text-left transition"
          >
            <div>
              <h4 className="text-xs font-bold text-slate-800">Monthly/Yearly Reports</h4>
              <p className="text-[10px] text-slate-500 mt-1">Export PDF comparative or register logs</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-450 group-hover:text-indigo-600 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>

    </div>
  );
}
