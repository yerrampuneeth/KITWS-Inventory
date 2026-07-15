import React, { useState } from 'react';
import { Search, PlusCircle, Trash2, Edit3, Save, X, UploadCloud, Link as LinkIcon, Loader2, FileCheck } from 'lucide-react';
import { Purchase, StockItem } from '../types';
import { uploadScannedBill } from '../lib/googleApi';

interface PurchasesTabProps {
  purchases: Purchase[];
  stockItems: StockItem[];
  onAddPurchase: (purchase: Purchase) => Promise<void>;
  onUpdatePurchase: (purchase: Purchase) => Promise<void>;
  onDeletePurchase: (rowIndex: number) => Promise<void>;
  showAlert: (message: string, title?: string) => Promise<boolean>;
  showConfirm: (message: string, title?: string) => Promise<boolean>;
}

export default function PurchasesTab({
  purchases,
  stockItems,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
  showAlert,
  showConfirm,
}: PurchasesTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  
  // Form Fields State
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [supplierName, setSupplierName] = useState('');
  const [purchaseOrderNo, setPurchaseOrderNo] = useState('');
  const [invoiceNoAndDate, setInvoiceNoAndDate] = useState('');
  const [articleName, setArticleName] = useState('');
  const [quantity, setQuantity] = useState<number>(0);
  const [rate, setRate] = useState<number>(0);
  const [miscCharges, setMiscCharges] = useState<number>(0);
  const [ledger, setLedger] = useState('');
  const [remarks, setRemarks] = useState('');

  // Drag and Drop Upload State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedBillUrl, setUploadedBillUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  // Computed Values
  const amount = Number((quantity * rate).toFixed(2)) || 0;
  const total = Number((amount + miscCharges).toFixed(2)) || 0;

  // Handle Form Reset
  const resetForm = () => {
    setDate(new Date().toISOString().split('T')[0]);
    setSupplierName('');
    setPurchaseOrderNo('');
    setInvoiceNoAndDate('');
    setArticleName('');
    setQuantity(0);
    setRate(0);
    setMiscCharges(0);
    setLedger('');
    setRemarks('');
    setUploadedBillUrl('');
    setUploadedFileName('');
    setEditingIndex(null);
  };

  // Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!supplierName.trim()) {
      await showAlert('Supplier name is required', 'Input Required');
      return;
    }
    if (!articleName.trim()) {
      await showAlert('Article name is required', 'Input Required');
      return;
    }
    if (quantity <= 0) {
      await showAlert('Quantity must be greater than 0', 'Input Required');
      return;
    }
    if (rate <= 0) {
      await showAlert('Rate must be greater than 0', 'Input Required');
      return;
    }

    // Compile remarks including file attachment if exists
    let finalRemarks = remarks;
    if (uploadedBillUrl) {
      const fileLabel = uploadedFileName ? `[Bill Attached: ${uploadedFileName}]` : '[Bill Attached]';
      finalRemarks = remarks 
        ? `${remarks} ${fileLabel} ${uploadedBillUrl}`
        : `${fileLabel} ${uploadedBillUrl}`;
    }

    const purchaseData: Purchase = {
      date,
      supplierName: supplierName.trim(),
      purchaseOrderNo: purchaseOrderNo.trim(),
      invoiceNoAndDate: invoiceNoAndDate.trim(),
      articleName,
      quantity,
      rate,
      amount,
      miscCharges,
      total,
      ledger: ledger.trim(),
      remarks: finalRemarks,
    };

    try {
      if (editingIndex !== null) {
        // Find existing purchase rowIndex
        const original = purchases[editingIndex];
        const confirmed = await showConfirm(
          `Do you want to apply changes to Purchase Bill from "${original.supplierName}"? This updates your Google Sheet.`,
          'Confirm Update'
        );
        if (!confirmed) return;

        await onUpdatePurchase({
          ...purchaseData,
          rowIndex: original.rowIndex,
        });
        setEditingIndex(null);
      } else {
        await onAddPurchase(purchaseData);
      }
      resetForm();
      setIsFormOpen(false);
    } catch (err: any) {
      await showAlert(`Operation failed: ${err.message}`, 'Error');
    }
  };

  // Enter Editing Mode
  const handleEdit = (index: number) => {
    const p = purchases[index];
    setEditingIndex(index);
    setDate(p.date);
    setSupplierName(p.supplierName);
    setPurchaseOrderNo(p.purchaseOrderNo);
    setInvoiceNoAndDate(p.invoiceNoAndDate);
    setArticleName(p.articleName);
    setQuantity(p.quantity);
    setRate(p.rate);
    setMiscCharges(p.miscCharges);
    setLedger(p.ledger);

    // If there is an attached bill in the remarks, separate it for the UI
    const urlMatch = p.remarks.match(/https:\/\/drive\.google\.com[^\s]+/);
    if (urlMatch) {
      setUploadedBillUrl(urlMatch[0]);
      setUploadedFileName('Attached Scanned Bill');
      // Strip URL and label from input field
      const strippedRemarks = p.remarks
        .replace(/https:\/\/drive\.google\.com[^\s]+/, '')
        .replace(/\[Bill Attached:[^\]]+\]/, '')
        .replace(/\[Bill Attached\]/, '')
        .trim();
      setRemarks(strippedRemarks);
    } else {
      setRemarks(p.remarks);
      setUploadedBillUrl('');
      setUploadedFileName('');
    }

    setIsFormOpen(true);
  };

  // Delete Record
  const handleDelete = async (index: number) => {
    const p = purchases[index];
    if (!p.rowIndex) return;

    const confirmed = await showConfirm(
      `CRITICAL ACTION: Are you sure you want to permanently delete the purchase bill from "${p.supplierName}" (Article: ${p.articleName})? This cannot be undone and will update your Google Sheet.`,
      'Confirm Deletion'
    );
    if (!confirmed) return;

    try {
      await onDeletePurchase(p.rowIndex);
    } catch (err: any) {
      await showAlert(`Delete failed: ${err.message}`, 'Error');
    }
  };

  // Handle Drag & Drop Scanned Bill Upload
  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    setUploadedFileName(file.name);
    try {
      const url = await uploadScannedBill(file);
      setUploadedBillUrl(url);
    } catch (err: any) {
      await showAlert(`Failed to upload bill to Google Drive: ${err.message}`, 'Upload Failed');
      setUploadedFileName('');
      setUploadedBillUrl('');
    } finally {
      setIsUploading(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const onDragLeave = () => {
    setIsDragOver(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  // Filtering Purchases
  const filteredPurchases = purchases.filter(p => {
    const query = searchTerm.toLowerCase();
    return (
      p.supplierName.toLowerCase().includes(query) ||
      p.articleName.toLowerCase().includes(query) ||
      p.invoiceNoAndDate.toLowerCase().includes(query) ||
      p.purchaseOrderNo.toLowerCase().includes(query) ||
      p.ledger.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6" id="kitsw-purchases-tab">
      
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-850 tracking-tight">Daily Purchase Register</h2>
          <p className="text-xs text-slate-500 leading-relaxed">Record incoming supplier bills, update stock ledgers, and manage invoices.</p>
        </div>

        {!isFormOpen && (
          <button
            onClick={() => { resetForm(); setIsFormOpen(true); }}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white text-sm font-semibold transition shrink-0 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Add Purchase Bill</span>
          </button>
        )}
      </div>

      {/* Slide-out or Dropdown Bill Entry Form */}
      {isFormOpen && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold tracking-tight text-slate-800 uppercase font-mono">
              {editingIndex !== null ? '✏️ Edit Purchase Bill Row' : '📋 Register New Purchase Bill'}
            </h3>
            <button
              onClick={() => { resetForm(); setIsFormOpen(false); }}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Row 1 */}
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Transaction Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Name of the Supplier</label>
              <input
                type="text"
                required
                placeholder="e.g. Shah Brothers, JK Traders"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Purchase Order No.</label>
              <input
                type="text"
                placeholder="e.g. PO/229, PO/104"
                value={purchaseOrderNo}
                onChange={(e) => setPurchaseOrderNo(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

            {/* Row 2 */}
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Supplier Bill/Invoice No & Date</label>
              <input
                type="text"
                required
                placeholder="e.g. 21/05/2019 or Bill-409"
                value={invoiceNoAndDate}
                onChange={(e) => setInvoiceNoAndDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Name of the Article</label>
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
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ledger Folio No.</label>
              <input
                type="text"
                required
                placeholder="e.g. 158, 120 (Page in Stock Register)"
                value={ledger}
                onChange={(e) => setLedger(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            {/* Pricing calculations */}
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Quantity Purchased</label>
              <input
                type="number"
                min="1"
                required
                value={quantity || ''}
                onChange={(e) => setQuantity(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Rate per Unit (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={rate || ''}
                onChange={(e) => setRate(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Amount (Qty × Rate)</label>
              <div className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 text-sm font-mono font-semibold">
                ₹{amount.toFixed(2)}
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Miscellaneous Charges (₹)</label>
              <input
                type="number"
                step="0.01"
                value={miscCharges || ''}
                onChange={(e) => setMiscCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            {/* Total Display */}
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-emerald-600 mb-1">Total (Amount + Misc)</label>
              <div className="w-full bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-emerald-700 text-sm font-mono font-bold shadow-sm">
                ₹{total.toFixed(2)}
              </div>
            </div>

            {/* Remarks */}
            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Transaction Remarks</label>
              <input
                type="text"
                placeholder="Additional notes or context"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

            {/* Google Drive Drag-and-Drop Bill Uploader */}
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Scanned Bill (Upload to Drive)</label>
              
              <div
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={`relative border-2 border-dashed rounded-lg p-3 flex flex-col items-center justify-center transition text-center cursor-pointer ${
                  isDragOver 
                    ? 'border-indigo-500 bg-indigo-50/40' 
                    : uploadedBillUrl 
                    ? 'border-emerald-300 bg-emerald-50/30' 
                    : 'border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-slate-100/50'
                }`}
              >
                <input
                  type="file"
                  id="bill-upload-file"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  onChange={onFileInputChange}
                  accept="image/*,application/pdf"
                />

                {isUploading ? (
                  <div className="flex flex-col items-center space-y-1">
                    <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                    <span className="text-[10px] text-slate-500 font-mono">Uploading to Drive...</span>
                  </div>
                ) : uploadedBillUrl ? (
                  <div className="flex flex-col items-center space-y-1">
                    <FileCheck className="w-5 h-5 text-emerald-600" />
                    <span className="text-[10px] text-emerald-700 font-bold truncate max-w-[150px]" title={uploadedFileName}>
                      Bill Attached ✅
                    </span>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setUploadedBillUrl(''); setUploadedFileName(''); }}
                      className="text-[9px] text-rose-500 hover:underline hover:text-rose-600 font-bold"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-1">
                    <UploadCloud className="w-5 h-5 text-slate-400" />
                    <span className="text-[10px] text-slate-600">Drag bill or <span className="text-indigo-600 font-semibold">browse</span></span>
                    <span className="text-[8px] text-slate-400">PDF, JPG, PNG (Stores in Drive)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Submit & Cancel Buttons */}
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
                <span>{editingIndex !== null ? 'Save Changes' : 'Record Bill'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Purchases Search & Table Panel */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        
        {/* Search Header */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by supplier, article, PO, invoice or ledger folio..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-4 py-1.5 text-slate-700 text-xs focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-sans transition"
            />
          </div>

          <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">
            Records: <span className="font-bold text-slate-800">{filteredPurchases.length}</span> / {purchases.length}
          </span>
        </div>

        {/* Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] uppercase tracking-wider text-slate-500 font-mono font-bold border-b border-slate-200">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Supplier Name</th>
                <th className="py-3 px-4">P.O. No.</th>
                <th className="py-3 px-4">Bill / Invoice Info</th>
                <th className="py-3 px-4 font-semibold">Article</th>
                <th className="py-3 px-4 font-semibold text-right">Qty</th>
                <th className="py-3 px-4 font-semibold text-right">Rate</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold text-right">Misc</th>
                <th className="py-3 px-4 font-semibold text-right text-emerald-400">Total</th>
                <th className="py-3 px-4 font-semibold">Ledger</th>
                <th className="py-3 px-4 font-semibold">Remarks</th>
                <th className="py-3 px-4 font-semibold text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={13} className="text-center py-10 text-slate-400 font-mono text-xs italic">
                    No purchase records found. Click "Add Purchase Bill" to log transactions.
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((p, idx) => {
                  // Find raw index in the main purchases array
                  const rawIdx = purchases.findIndex(orig => orig.rowIndex === p.rowIndex);
                  
                  // Extract attached drive links from remarks to show attachment badges
                  const urlMatch = p.remarks.match(/https:\/\/drive\.google\.com[^\s]+/);
                  const cleanRemarks = p.remarks
                    .replace(/https:\/\/drive\.google\.com[^\s]+/, '')
                    .replace(/\[Bill Attached:[^\]]+\]/, '')
                    .replace(/\[Bill Attached\]/, '')
                    .trim();

                  return (
                    <tr key={p.rowIndex || idx} className="hover:bg-slate-50/40 transition">
                      <td className="py-3 px-4 font-mono font-bold whitespace-nowrap text-slate-800">{p.date}</td>
                      <td className="py-3 px-4 font-semibold whitespace-nowrap max-w-[150px] truncate text-slate-700" title={p.supplierName}>{p.supplierName}</td>
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">{p.purchaseOrderNo || '-'}</td>
                      <td className="py-3 px-4 whitespace-nowrap max-w-[150px] truncate text-slate-600" title={p.invoiceNoAndDate}>{p.invoiceNoAndDate}</td>
                      <td className="py-3 px-4 font-bold whitespace-nowrap text-slate-800">{p.articleName}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">{p.quantity}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 font-medium">₹{p.rate.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 font-medium">₹{p.amount.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 font-medium">₹{p.miscCharges.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 bg-emerald-50/30 whitespace-nowrap">₹{p.total.toFixed(2)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/40">
                          {p.ledger}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-[180px] truncate text-slate-500" title={cleanRemarks}>
                        {cleanRemarks || '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-center space-x-1.5">
                          {urlMatch && (
                            <a
                              href={urlMatch[0]}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded bg-emerald-50 border border-emerald-100 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 transition shadow-sm"
                              title="Open attached bill from Google Drive"
                            >
                              <LinkIcon className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <button
                            onClick={() => handleEdit(rawIdx)}
                            className="p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition shadow-sm"
                            title="Edit purchase row"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDelete(rawIdx)}
                            className="p-1.5 rounded bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition shadow-sm"
                            title="Delete purchase row"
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
