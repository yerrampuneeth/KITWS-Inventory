import React, { useState } from 'react';
import { Search, PlusCircle, Trash2, Edit3, Save, X, AlertCircle, RefreshCw } from 'lucide-react';
import { Issue, StockItem, Purchase } from '../types';

interface IndentsTabProps {
  issues: Issue[];
  purchases: Purchase[];
  stockItems: StockItem[];
  onAddIssue: (issue: Issue) => Promise<void>;
  onUpdateIssue: (issue: Issue) => Promise<void>;
  onDeleteIssue: (rowIndex: number) => Promise<void>;
  showAlert: (message: string, title?: string) => Promise<boolean>;
  showConfirm: (message: string, title?: string) => Promise<boolean>;
}

export default function IndentsTab({
  issues,
  purchases,
  stockItems,
  onAddIssue,
  onUpdateIssue,
  onDeleteIssue,
  showAlert,
  showConfirm,
}: IndentsTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // Form Fields State
  const [indentNo, setIndentNo] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [department, setDepartment] = useState('CSE');
  const [articleName, setArticleName] = useState('');
  const [quantityIndented, setQuantityIndented] = useState<number>(0);
  const [quantitySupplied, setQuantitySupplied] = useState<number>(0);
  const [ledger, setLedger] = useState('');
  const [rate, setRate] = useState<number>(0);
  const [remarks, setRemarks] = useState('');

  // Computed fields
  const amount = Number((quantitySupplied * rate).toFixed(2)) || 0;

  // Calculate Real-Time stock available for the selected article
  const getAvailableStock = (article: string): number => {
    if (!article) return 0;
    
    // Sum purchases
    const totalPurchased = purchases
      .filter(p => p.articleName.trim().toLowerCase() === article.trim().toLowerCase())
      .reduce((sum, p) => sum + p.quantity, 0);

    // Sum other issues (exclude the one currently being edited so we don't double-subtract)
    const totalIssued = issues
      .filter((i, idx) => {
        const isSameArticle = i.articleName.trim().toLowerCase() === article.trim().toLowerCase();
        const isCurrentlyEditing = editingIndex !== null && issues[editingIndex].rowIndex === i.rowIndex;
        return isSameArticle && !isCurrentlyEditing;
      })
      .reduce((sum, i) => sum + i.quantitySupplied, 0);

    return Math.max(0, totalPurchased - totalIssued);
  };

  const currentAvailableStock = getAvailableStock(articleName);
  const isOverdrawing = quantitySupplied > currentAvailableStock;

  // Form Reset
  const resetForm = () => {
    setIndentNo('');
    setDate(new Date().toISOString().split('T')[0]);
    setDepartment('CSE');
    setArticleName('');
    setQuantityIndented(0);
    setQuantitySupplied(0);
    setLedger('');
    setRate(0);
    setRemarks('');
    setEditingIndex(null);
  };

  // Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!articleName) {
      await showAlert('Please select an article', 'Input Required');
      return;
    }
    if (quantitySupplied <= 0) {
      await showAlert('Quantity supplied must be greater than 0', 'Input Required');
      return;
    }
    if (isOverdrawing) {
      const proceed = await showConfirm(
        `WARNING: You are issuing ${quantitySupplied} units, but there are only ${currentAvailableStock} units currently available in stock. Do you want to proceed anyway?`,
        'Stock Under-allocation'
      );
      if (!proceed) return;
    }

    const issueData: Issue = {
      indentNo: indentNo.trim() || `IND-${Date.now().toString().slice(-4)}`,
      date,
      department,
      articleName,
      quantityIndented: quantityIndented || quantitySupplied, // fallback to supplied if empty
      quantitySupplied,
      ledger: ledger.trim(),
      rate,
      amount,
      remarks: remarks.trim(),
    };

    try {
      if (editingIndex !== null) {
        const original = issues[editingIndex];
        const confirmed = await showConfirm(
          `Do you want to update Indent record "${original.indentNo}"? This updates your Google Sheet.`,
          'Confirm Update'
        );
        if (!confirmed) return;

        await onUpdateIssue({
          ...issueData,
          rowIndex: original.rowIndex,
        });
        setEditingIndex(null);
      } else {
        await onAddIssue(issueData);
      }
      resetForm();
      setIsFormOpen(false);
    } catch (err: any) {
      await showAlert(`Operation failed: ${err.message}`, 'Error');
    }
  };

  // Edit Mode
  const handleEdit = (index: number) => {
    const i = issues[index];
    setEditingIndex(index);
    setIndentNo(i.indentNo);
    setDate(i.date);
    setDepartment(i.department);
    setArticleName(i.articleName);
    setQuantityIndented(i.quantityIndented);
    setQuantitySupplied(i.quantitySupplied);
    setLedger(i.ledger);
    setRate(i.rate);
    setRemarks(i.remarks);
    setIsFormOpen(true);
  };

  // Delete Mode
  const handleDelete = async (index: number) => {
    const i = issues[index];
    if (!i.rowIndex) return;

    const confirmed = await showConfirm(
      `CRITICAL ACTION: Are you sure you want to permanently delete Indent "${i.indentNo}" (issued to ${i.department})? This updates your Google Sheet.`,
      'Confirm Deletion'
    );
    if (!confirmed) return;

    try {
      await onDeleteIssue(i.rowIndex);
    } catch (err: any) {
      await showAlert(`Delete failed: ${err.message}`, 'Error');
    }
  };

  // Filter List
  const filteredIssues = issues.filter(i => {
    const query = searchTerm.toLowerCase();
    return (
      i.indentNo.toLowerCase().includes(query) ||
      i.department.toLowerCase().includes(query) ||
      i.articleName.toLowerCase().includes(query) ||
      i.ledger.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6" id="kitsw-indents-tab">
      
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-850 tracking-tight">Department-wise Indent & Sales</h2>
          <p className="text-xs text-slate-500 leading-relaxed">Track and manage items issued to departments (CSE, CSM, ECE) or records sold to students.</p>
        </div>

        {!isFormOpen && (
          <button
            onClick={() => { resetForm(); setIsFormOpen(true); }}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white text-sm font-semibold transition shrink-0 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Issue Stock Item</span>
          </button>
        )}
      </div>

      {/* Issuance Form */}
      {isFormOpen && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold tracking-tight text-slate-800 uppercase font-mono">
              {editingIndex !== null ? '✏️ Edit Indent Row' : '📝 Issue Stock & Sales Entry'}
            </h3>
            <button
              onClick={() => { resetForm(); setIsFormOpen(false); }}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5">
            
            {/* Fields */}
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Indent / Sale Book No.</label>
              <input
                type="text"
                placeholder="e.g. IND/28, SALE/2026"
                value={indentNo}
                onChange={(e) => setIndentNo(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Issue Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Department / Destination</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              >
                <option value="CSE">CSE (Computer Science)</option>
                <option value="CSM">CSM (CSE - AI & ML)</option>
                <option value="ECE">ECE (Electronics & Comm)</option>
                <option value="Student Sale">Student Cash Sale (Records & Sheets)</option>
                <option value="Office Store">Central Admin Office</option>
                <option value="Mechanical">Mechanical Eng</option>
                <option value="Civil">Civil Eng</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Stock Register Page (Ledger)</label>
              <input
                type="text"
                required
                placeholder="e.g. 26, 11"
                value={ledger}
                onChange={(e) => setLedger(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Select Article Name</label>
              <select
                required
                value={articleName}
                onChange={(e) => setArticleName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              >
                <option value="">-- Choose Stock Item --</option>
                {stockItems.map(item => (
                  <option key={item.name} value={item.name}>{item.name} ({item.category})</option>
                ))}
              </select>

              {/* Real-time stock status HUD */}
              {articleName && (
                <div className={`mt-2 p-2 rounded-lg text-xs font-mono border flex items-center justify-between ${
                  isOverdrawing 
                    ? 'bg-rose-50 text-rose-700 border-rose-200' 
                    : currentAvailableStock === 0 
                    ? 'bg-rose-50 text-rose-700 border-rose-100'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                }`}>
                  <span>Real-time Available Stock:</span>
                  <span className="font-bold">{currentAvailableStock} units</span>
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Quantity Indented</label>
              <input
                type="number"
                min="0"
                value={quantityIndented || ''}
                onChange={(e) => setQuantityIndented(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Quantity Issued</label>
              <input
                type="number"
                min="1"
                required
                value={quantitySupplied || ''}
                onChange={(e) => setQuantitySupplied(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            {/* Price section - enabled automatically for Student Sales */}
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Charge Rate per Item (₹) {department !== 'Student Sale' && <span className="text-[10px] text-slate-400 font-normal">(Optional)</span>}
              </label>
              <input
                type="number"
                step="0.01"
                value={rate || ''}
                onChange={(e) => setRate(Math.max(0, parseFloat(e.target.value) || 0))}
                placeholder={department === 'Student Sale' ? 'Required for sale' : '0'}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Total Bill/Charges</label>
              <div className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 text-sm font-mono font-semibold">
                ₹{amount.toFixed(2)}
              </div>
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks / Note</label>
              <input
                type="text"
                placeholder="Remarks, student Roll No, or issuer name"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

            {/* Buttons */}
            <div className="md:col-span-12 flex justify-end space-x-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => { resetForm(); setIsFormOpen(false); }}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center space-x-1.5 px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition shadow-md"
              >
                <Save className="w-4 h-4" />
                <span>{editingIndex !== null ? 'Save Changes' : 'Record Issue'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter and Table List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        
        {/* Search header */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by indent no, department, article or ledger page..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-4 py-1.5 text-slate-700 text-xs focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-sans transition"
            />
          </div>

          <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">
            Issues: <span className="font-bold text-slate-800">{filteredIssues.length}</span> / {issues.length}
          </span>
        </div>

        {/* Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] uppercase tracking-wider text-slate-500 font-mono font-bold border-b border-slate-200">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Indent No</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Article</th>
                <th className="py-3 px-4 text-right">Qty Indented</th>
                <th className="py-3 px-4 text-right">Qty Supplied</th>
                <th className="py-3 px-4">Ledger Folio</th>
                <th className="py-3 px-4 text-right">Charges Rate</th>
                <th className="py-3 px-4 text-right">Total Bill</th>
                <th className="py-3 px-4">Remarks</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredIssues.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center py-10 text-slate-400 font-mono italic">
                    No items have been issued yet. Click "Issue Stock Item" to log indents.
                  </td>
                </tr>
              ) : (
                filteredIssues.map((i, idx) => {
                  const rawIdx = issues.findIndex(orig => orig.rowIndex === i.rowIndex);
                  
                  return (
                    <tr key={i.rowIndex || idx} className="hover:bg-slate-50/40 transition">
                      <td className="py-3 px-4 font-mono font-bold whitespace-nowrap text-slate-800">{i.date}</td>
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">{i.indentNo}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          i.department === 'Student Sale' 
                            ? 'bg-rose-50 text-rose-700 border-rose-200' 
                            : i.department === 'CSE' 
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : i.department === 'CSM'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : i.department === 'ECE'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}>
                          {i.department}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">{i.articleName}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500">{i.quantityIndented}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">{i.quantitySupplied}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/40">
                          {i.ledger}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500">₹{i.rate.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-indigo-700 bg-indigo-50/30 whitespace-nowrap">₹{i.amount.toFixed(2)}</td>
                      <td className="py-3 px-4 max-w-[150px] truncate text-slate-500" title={i.remarks}>{i.remarks || '-'}</td>
                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => handleEdit(rawIdx)}
                            className="p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition shadow-sm"
                            title="Edit indent row"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDelete(rawIdx)}
                            className="p-1.5 rounded bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition shadow-sm"
                            title="Delete indent row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
