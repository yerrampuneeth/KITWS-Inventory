import React, { useState } from 'react';
import { Search, PlusCircle, Trash2, Edit3, Save, X, Package, ShieldAlert, BarChart3 } from 'lucide-react';
import { StockItem, Purchase, Issue } from '../types';

interface InventoryTabProps {
  stockItems: StockItem[];
  purchases: Purchase[];
  issues: Issue[];
  onAddStockItem: (item: StockItem) => Promise<void>;
  onUpdateStockItem: (item: StockItem) => Promise<void>;
  onDeleteStockItem: (rowIndex: number) => Promise<void>;
  showAlert: (message: string, title?: string) => Promise<boolean>;
  showConfirm: (message: string, title?: string) => Promise<boolean>;
}

export default function InventoryTab({
  stockItems,
  purchases,
  issues,
  onAddStockItem,
  onUpdateStockItem,
  onDeleteStockItem,
  showAlert,
  showConfirm,
}: InventoryTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  // Form Fields State
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Stationery');
  const [customCategory, setCustomCategory] = useState('');
  const [minStockLimit, setMinStockLimit] = useState<number>(10);
  const [description, setDescription] = useState('');

  // Reset Form
  const resetForm = () => {
    setName('');
    setCategory('Stationery');
    setCustomCategory('');
    setMinStockLimit(10);
    setDescription('');
    setEditingIndex(null);
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      await showAlert('Item name is required', 'Input Required');
      return;
    }
    const finalCategory = category === 'Custom' ? customCategory.trim() : category;
    if (!finalCategory) {
      await showAlert('Category is required', 'Input Required');
      return;
    }

    const itemData: StockItem = {
      name: name.trim(),
      category: finalCategory,
      minStockLimit,
      description: description.trim(),
    };

    try {
      if (editingIndex !== null) {
        const original = stockItems[editingIndex];
        const confirmed = await showConfirm(
          `Do you want to update Article "${original.name}"? This updates the catalog inside your Google Sheet.`,
          'Confirm Update'
        );
        if (!confirmed) return;

        await onUpdateStockItem({
          ...itemData,
          rowIndex: original.rowIndex,
        });
        setEditingIndex(null);
      } else {
        // Prevent duplicate article name
        if (stockItems.some(i => i.name.trim().toLowerCase() === name.trim().toLowerCase())) {
          await showAlert(`An article named "${name}" already exists in the catalog!`, 'Duplicate Article');
          return;
        }
        await onAddStockItem(itemData);
      }
      resetForm();
      setIsFormOpen(false);
    } catch (err: any) {
      await showAlert(`Operation failed: ${err.message}`, 'Error');
    }
  };

  // Edit Mode
  const handleEdit = (index: number) => {
    const item = stockItems[index];
    setEditingIndex(index);
    setName(item.name);
    
    // Check if category is standard
    const standardCategories = ['Stationery', 'Electrical', 'Sanitation', 'Drawing Sheets', 'Records', 'Paints'];
    if (standardCategories.includes(item.category)) {
      setCategory(item.category);
      setCustomCategory('');
    } else {
      setCategory('Custom');
      setCustomCategory(item.category);
    }

    setMinStockLimit(item.minStockLimit);
    setDescription(item.description);
    setIsFormOpen(true);
  };

  // Delete Item
  const handleDelete = async (index: number) => {
    const item = stockItems[index];
    if (!item.rowIndex) return;

    const confirmed = await showConfirm(
      `CRITICAL ACTION: Are you sure you want to permanently delete article "${item.name}" from the catalog? This will delete the catalog row from your Google Sheet.`,
      'Confirm Deletion'
    );
    if (!confirmed) return;

    try {
      await onDeleteStockItem(item.rowIndex);
    } catch (err: any) {
      await showAlert(`Delete failed: ${err.message}`, 'Error');
    }
  };

  // Real-Time Stock Calculation mapping
  const getStockSummary = (article: string) => {
    const totalPurchased = purchases
      .filter(p => p.articleName.trim().toLowerCase() === article.trim().toLowerCase())
      .reduce((sum, p) => sum + p.quantity, 0);

    const totalIssued = issues
      .filter(i => i.articleName.trim().toLowerCase() === article.trim().toLowerCase())
      .reduce((sum, i) => sum + i.quantitySupplied, 0);

    const stock = totalPurchased - totalIssued;
    return {
      purchased: totalPurchased,
      issued: totalIssued,
      stock: Math.max(0, stock),
    };
  };

  // Filter Items
  const filteredItems = stockItems.filter(item => {
    const query = searchTerm.toLowerCase();
    return (
      item.name.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query)
    );
  });

  return (
    <div className="space-y-6" id="kitsw-inventory-tab">
      
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-850 tracking-tight">Article Master Catalog</h2>
          <p className="text-xs text-slate-500 leading-relaxed">Register warehouse items, view current physical stocks in real-time, and manage low stock thresholds.</p>
        </div>

        {!isFormOpen && (
          <button
            onClick={() => { resetForm(); setIsFormOpen(true); }}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-white text-sm font-semibold transition shrink-0 shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Register New Article</span>
          </button>
        )}
      </div>

      {/* Catalog Entry Form */}
      {isFormOpen && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-md space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold tracking-tight text-slate-800 uppercase font-mono">
              {editingIndex !== null ? '✏️ Edit Catalog Item' : '📦 Register New Stock Article'}
            </h3>
            <button
              onClick={() => { resetForm(); setIsFormOpen(false); }}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Article Name</label>
              <input
                type="text"
                required
                placeholder="e.g. engineering drawing sheets, 9V Mike Battery"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              >
                <option value="Stationery">Stationery</option>
                <option value="Electrical">Electrical</option>
                <option value="Sanitation">Sanitation</option>
                <option value="Drawing Sheets">Drawing Sheets</option>
                <option value="Records">Records</option>
                <option value="Paints">Paints</option>
                <option value="Custom">-- Custom Category --</option>
              </select>
            </div>

            {category === 'Custom' && (
              <div className="md:col-span-3 animate-fade-in">
                <label className="block text-xs font-semibold text-slate-600 mb-1">Enter Category Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sports, Labs"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
                />
              </div>
            )}

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Low Stock Limit (Warning)</label>
              <input
                type="number"
                min="0"
                required
                value={minStockLimit || ''}
                onChange={(e) => setMinStockLimit(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm font-mono transition"
              />
            </div>

            <div className="md:col-span-12">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
              <input
                type="text"
                placeholder="Brief description of article size, type or package specs"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white text-sm transition"
              />
            </div>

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
                <span>{editingIndex !== null ? 'Save Changes' : 'Register Article'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Catalog Listing */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        
        {/* Search header */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search catalog by article name, category or specs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-4 py-1.5 text-slate-700 text-xs focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-sans transition"
            />
          </div>

          <span className="text-[10px] font-mono text-slate-500 font-bold uppercase tracking-wider">
            Catalogued: <span className="font-bold text-slate-800">{filteredItems.length}</span> / {stockItems.length}
          </span>
        </div>

        {/* Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] uppercase tracking-wider text-slate-500 font-mono font-bold border-b border-slate-200">
                <th className="py-3 px-4">Article Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description / Specs</th>
                <th className="py-3 px-4 text-right">Total Purchased</th>
                <th className="py-3 px-4 text-right">Total Issued</th>
                <th className="py-3 px-4 text-right">Physical Stock</th>
                <th className="py-3 px-4 text-right">Min stock limit</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-10 text-slate-400 font-mono italic">
                    No articles found matching the search criteria.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => {
                  const rawIdx = stockItems.findIndex(orig => orig.rowIndex === item.rowIndex);
                  const stats = getStockSummary(item.name);
                  
                  // Status checks
                  const isOutOfStock = stats.stock === 0;
                  const isLowStock = stats.stock <= item.minStockLimit && !isOutOfStock;

                  let badgeColor = 'bg-emerald-50 text-emerald-700 border border-emerald-100';
                  let statusText = 'Healthy';

                  if (isOutOfStock) {
                    badgeColor = 'bg-rose-50 text-rose-700 border border-rose-100';
                    statusText = 'Out of Stock';
                  } else if (isLowStock) {
                    badgeColor = 'bg-amber-50 text-amber-700 border border-amber-100';
                    statusText = 'Low Stock';
                  }

                  return (
                    <tr key={item.rowIndex || idx} className="hover:bg-slate-50/40 transition">
                      <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">{item.name}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded text-[10px] bg-slate-50 text-slate-600 border border-slate-200 font-bold uppercase tracking-wider">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-[200px] truncate text-slate-500" title={item.description}>
                        {item.description || '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 font-medium">{stats.purchased}</td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 font-medium">{stats.issued}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-sm">
                        <span className={isOutOfStock ? 'text-rose-600' : isLowStock ? 'text-amber-600' : 'text-emerald-600'}>
                          {stats.stock}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500">{item.minStockLimit}</td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeColor}`}>
                          {statusText}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => handleEdit(rawIdx)}
                            className="p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition shadow-sm"
                            title="Edit item catalog specs"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDelete(rawIdx)}
                            className="p-1.5 rounded bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 hover:text-rose-700 transition shadow-sm"
                            title="Delete item from catalog"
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
