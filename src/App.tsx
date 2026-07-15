import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { 
  FolderOpen, 
  Layers, 
  Database, 
  AlertCircle, 
  CheckCircle2, 
  RefreshCw, 
  BookOpen, 
  ArrowRight,
  ShieldCheck,
  Building,
  LayoutDashboard,
  ShoppingBag,
  ArrowUpRight,
  User as UserIcon,
  LogOut,
  Calendar
} from 'lucide-react';

import { 
  initAuth, 
  googleSignIn, 
  logoutUser, 
  listInventorySheetsInDrive, 
  createYearInventorySheet, 
  fetchPurchases, 
  addPurchase, 
  updatePurchase, 
  saveAllPurchases, 
  fetchIssues, 
  addIssue, 
  updateIssue, 
  saveAllIssues, 
  fetchStockItems, 
  addStockItem, 
  updateStockItem, 
  saveAllStockItems,
  getAccessToken,
  setCachedAccessToken
} from './lib/googleApi';

import { Purchase, Issue, StockItem, YearSheet } from './types';
import Dashboard from './components/Dashboard';
import PurchasesTab from './components/PurchasesTab';
import IndentsTab from './components/IndentsTab';
import InventoryTab from './components/InventoryTab';
import ReportsTab from './components/ReportsTab';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [emailInput, setEmailInput] = useState(() => {
    return localStorage.getItem('kitsw_saved_email') || 'yerrampuneeth@gmail.com';
  });

  // Sheets and working year states
  const [yearSheets, setYearSheets] = useState<YearSheet[]>([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState('');
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [isInitializingNewSheet, setIsInitializingNewSheet] = useState(false);

  // Core records state
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Navigation states
  const [activeTab, setActiveTab] = useState<'dashboard' | 'purchases' | 'indents' | 'inventory' | 'reports'>('dashboard');

  // Status/Alert overlays
  const [syncStatus, setSyncStatus] = useState<'syncing' | 'synced' | 'error' | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Custom year creation sheet modal
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [customYear, setCustomYear] = useState('');

  // Custom non-blocking modal dialog states for alerts & confirmations (iframe-safe)
  const [dialog, setDialog] = useState<{
    type: 'alert' | 'confirm';
    title: string;
    message: string;
    resolve: (value: boolean) => void;
  } | null>(null);

  const showAlert = (message: string, title: string = 'Notice'): Promise<boolean> => {
    return new Promise((resolve) => {
      setDialog({
        type: 'alert',
        title,
        message,
        resolve,
      });
    });
  };

  const showConfirm = (message: string, title: string = 'Confirm Action'): Promise<boolean> => {
    return new Promise((resolve) => {
      setDialog({
        type: 'confirm',
        title,
        message,
        resolve,
      });
    });
  };

  // 1. Initialize Auth Session on Mount
  useEffect(() => {
    // Check if we can recover the auth state
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setNeedsAuth(false);
        loadSheetsAndSetup(accessToken);
      },
      () => {
        setNeedsAuth(true);
        setUser(null);
        setToken(null);
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Load inventory spreadsheets from user's Google Drive
  const loadSheetsAndSetup = async (accessToken: string) => {
    setLoadingSheets(true);
    setSyncStatus('syncing');
    try {
      const sheets = await listInventorySheetsInDrive();
      setYearSheets(sheets);

      if (sheets.length > 0) {
        // Choose the most recent year by default
        const currentYearStr = new Date().getFullYear().toString();
        const matchingSheet = sheets.find(s => s.year === currentYearStr) || sheets[0];
        
        setSelectedYear(matchingSheet.year);
        setActiveSpreadsheetId(matchingSheet.spreadsheetId);
        
        // Fetch all data for this sheet
        await loadAllSheetData(matchingSheet.spreadsheetId);
      } else {
        // No sheets exist. Prompt creation of current year sheet
        const currentYearStr = new Date().getFullYear().toString();
        await handleCreateYearSheet(currentYearStr);
      }
      setSyncStatus('synced');
    } catch (err: any) {
      console.error('Error in loadSheetsAndSetup:', err);
      setErrorMessage(`Failed to connect with Google Drive: ${err.message}`);
      setSyncStatus('error');
    } finally {
      setLoadingSheets(false);
    }
  };

  // 3. Fetch all purchases, indents, and items in parallel
  const loadAllSheetData = async (spreadsheetId: string) => {
    setLoadingData(true);
    setSyncStatus('syncing');
    try {
      const [fetchedPurchases, fetchedIssues, fetchedItems] = await Promise.all([
        fetchPurchases(spreadsheetId),
        fetchIssues(spreadsheetId),
        fetchStockItems(spreadsheetId),
      ]);

      setPurchases(fetchedPurchases);
      setIssues(fetchedIssues);
      setStockItems(fetchedItems);
      setSyncStatus('synced');
    } catch (err: any) {
      console.error('Error fetching sheet data:', err);
      setErrorMessage(`Could not read spreadsheet data: ${err.message}`);
      setSyncStatus('error');
    } finally {
      setLoadingData(false);
    }
  };

  // 4. Triggered when switching working years
  const handleYearChange = async (year: string) => {
    const sheet = yearSheets.find(s => s.year === year);
    if (!sheet) return;

    setSelectedYear(year);
    setActiveSpreadsheetId(sheet.spreadsheetId);
    await loadAllSheetData(sheet.spreadsheetId);
  };

  // 5. Automated year-wise Google Sheet builder
  const handleCreateYearSheet = async (year: string) => {
    setIsInitializingNewSheet(true);
    setSyncStatus('syncing');
    try {
      const spreadsheetId = await createYearInventorySheet(year);
      
      const newSheet: YearSheet = { year, spreadsheetId };
      const updatedSheets = [newSheet, ...yearSheets].sort((a, b) => b.year.localeCompare(a.year));
      
      setYearSheets(updatedSheets);
      setSelectedYear(year);
      setActiveSpreadsheetId(spreadsheetId);
      
      await loadAllSheetData(spreadsheetId);
      setSyncStatus('synced');
    } catch (err: any) {
      await showAlert(`Failed to create inventory spreadsheet for ${year}: ${err.message}`, 'Error');
      setSyncStatus('error');
    } finally {
      setIsInitializingNewSheet(false);
    }
  };

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const yearNum = customYear.trim();
    if (!yearNum || !/^\d{4}$/.test(yearNum)) {
      await showAlert('Please enter a valid 4-digit year (e.g., 2026)', 'Invalid Year');
      return;
    }
    if (yearSheets.some(s => s.year === yearNum)) {
      await showAlert(`Sheet for year ${yearNum} already exists!`, 'Duplicate');
      return;
    }
    await handleCreateYearSheet(yearNum);
    setCustomYear('');
    setIsCreatingCustom(false);
  };

  // 6. Force reload
  const handleRefresh = async () => {
    if (!activeSpreadsheetId) return;
    await loadAllSheetData(activeSpreadsheetId);
  };

  // 7. Google Sign-in flow
  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsLoggingIn(true);
    setErrorMessage('');
    try {
      localStorage.setItem('kitsw_saved_email', emailInput);
      const result = await googleSignIn(emailInput);
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        await loadSheetsAndSetup(result.accessToken);
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setErrorMessage(`Authentication failed: ${err.message}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    const confirmed = await showConfirm('Do you want to log out of your KITSW stores admin session?', 'Log Out?');
    if (confirmed) {
      await logoutUser();
      setUser(null);
      setToken(null);
      setNeedsAuth(true);
      setYearSheets([]);
      setPurchases([]);
      setIssues([]);
      setStockItems([]);
    }
  };

  // --- TRANS-MUTATION FLOWS (Google Sheets Writers) ---

  // Purchases Add/Update/Delete
  const handleAddPurchase = async (newP: Purchase) => {
    setSyncStatus('syncing');
    await addPurchase(activeSpreadsheetId, newP);
    // Reload local data to reflect row indices and new sums
    await loadAllSheetData(activeSpreadsheetId);
  };

  const handleUpdatePurchase = async (updatedP: Purchase) => {
    setSyncStatus('syncing');
    await updatePurchase(activeSpreadsheetId, updatedP);
    await loadAllSheetData(activeSpreadsheetId);
  };

  const handleDeletePurchase = async (rowIndex: number) => {
    setSyncStatus('syncing');
    // Remove from local list and save remaining
    const updatedPurchases = purchases.filter(p => p.rowIndex !== rowIndex);
    await saveAllPurchases(activeSpreadsheetId, updatedPurchases);
    await loadAllSheetData(activeSpreadsheetId);
  };

  // Issues / Indents Add/Update/Delete
  const handleAddIssue = async (newI: Issue) => {
    setSyncStatus('syncing');
    await addIssue(activeSpreadsheetId, newI);
    await loadAllSheetData(activeSpreadsheetId);
  };

  const handleUpdateIssue = async (updatedI: Issue) => {
    setSyncStatus('syncing');
    await updateIssue(activeSpreadsheetId, updatedI);
    await loadAllSheetData(activeSpreadsheetId);
  };

  const handleDeleteIssue = async (rowIndex: number) => {
    setSyncStatus('syncing');
    const updatedIssues = issues.filter(i => i.rowIndex !== rowIndex);
    await saveAllIssues(activeSpreadsheetId, updatedIssues);
    await loadAllSheetData(activeSpreadsheetId);
  };

  // Stock Items Add/Update/Delete
  const handleAddStockItem = async (newItem: StockItem) => {
    setSyncStatus('syncing');
    await addStockItem(activeSpreadsheetId, newItem);
    await loadAllSheetData(activeSpreadsheetId);
  };

  const handleUpdateStockItem = async (updatedItem: StockItem) => {
    setSyncStatus('syncing');
    await updateStockItem(activeSpreadsheetId, updatedItem);
    await loadAllSheetData(activeSpreadsheetId);
  };

  const handleDeleteStockItem = async (rowIndex: number) => {
    setSyncStatus('syncing');
    const updatedItems = stockItems.filter(item => item.rowIndex !== rowIndex);
    await saveAllStockItems(activeSpreadsheetId, updatedItems);
    await loadAllSheetData(activeSpreadsheetId);
  };

  // --- RENDERS ---

  // Auth/Login View
  if (needsAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between" id="kitsw-auth-screen">
        
        {/* Header decoration */}
        <div className="w-full py-4 px-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-emerald-600 text-white w-8 h-8 rounded-lg flex items-center justify-center font-black">
              K
            </div>
            <div>
              <span className="text-sm font-extrabold tracking-tight">KITSW Stores</span>
              <p className="text-[9px] text-slate-500 font-mono">Kakatiya Inst of Tech & Science</p>
            </div>
          </div>
          <span className="text-xs text-slate-400 font-mono">Stores Administration v1.2</span>
        </div>

        {/* Center Card */}
        <div className="max-w-md w-full mx-auto px-4 py-8">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6 relative overflow-hidden">
            
            {/* Background ambient light */}
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="space-y-2 text-center">
              <span className="text-[10px] bg-emerald-950/60 text-emerald-400 border border-emerald-900/40 px-3 py-1 rounded-full font-mono font-bold uppercase tracking-wider">
                Authorized Single Admin Access
              </span>
              <h2 className="text-2xl font-black text-white tracking-tight pt-1">Inventory Store Login</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Log in using your college administrator mail ID. All inventory books and scanned vouchers are stored directly inside your college Google Drive.
              </p>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="p-3 bg-red-950/30 border border-red-900/50 rounded-lg flex items-start space-x-2 text-xs text-red-400">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Email login form */}
            <form onSubmit={handleLogin} className="space-y-4 pt-2">
              <div className="space-y-1.5 text-left">
                <label className="block text-[10px] font-bold text-slate-400 font-mono uppercase tracking-wider">
                  Admin Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="Enter your admin email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none transition font-mono"
                  disabled={isLoggingIn}
                />
              </div>

              {/* Google GSI Auth Button */}
              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full flex items-center justify-center space-x-3 bg-white hover:bg-slate-50 text-slate-900 font-semibold py-3 px-4 rounded-xl shadow-lg border border-slate-200 transition active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCw className="w-5 h-5 text-emerald-600 animate-spin" />
                    <span className="text-sm text-slate-600 font-mono">Contacting Google...</span>
                  </>
                ) : (
                  <>
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 shrink-0">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    </svg>
                    <span className="text-sm">Sign in with Google Mail</span>
                  </>
                )}
              </button>
            </form>

            {/* Architecture Explainer */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <h4 className="text-[10px] font-extrabold text-slate-400 font-mono uppercase tracking-wider">How does it work?</h4>
              
              <div className="flex items-start space-x-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p>
                  <strong>No Local Databases:</strong> Stores inventory records inside year-wise spreadsheets within your secure Google Drive.
                </p>
              </div>

              <div className="flex items-start space-x-2 text-xs text-slate-400">
                <Database className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p>
                  <strong>Automatic Building:</strong> The app instantly configures standard Sheets (Purchases, Issues, and Catalogs) with headers for you.
                </p>
              </div>
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="py-6 text-center text-xs text-slate-600 font-mono">
          Kakatiya Institute of Technology & Science, Warangal • All Rights Reserved
        </div>

      </div>
    );
  }

  // Active Authenticated App Layout
  return (
    <div className="flex h-screen w-full bg-slate-50 text-slate-900 font-sans overflow-hidden" id="kitsw-app-core">
      
      {/* Left Sidebar (Hidden on Print) */}
      <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 print:hidden select-none">
        
        {/* Brand/Logo Header */}
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-black text-sm">
            K
          </div>
          <div>
            <span className="font-bold text-base text-white tracking-tight block">KITSW Stores</span>
            <span className="text-[10px] text-slate-500 font-mono block -mt-1">Kakatiya Inst of Tech</span>
          </div>
        </div>

        {/* Sidebar Navigation */}
        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-all text-left ${
              activeTab === 'dashboard' 
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10' 
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>Dashboard Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('purchases')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-all text-left ${
              activeTab === 'purchases' 
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10' 
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>Purchase Entries</span>
          </button>

          <button
            onClick={() => setActiveTab('indents')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-all text-left ${
              activeTab === 'indents' 
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10' 
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <ArrowUpRight className="w-4 h-4 shrink-0" />
            <span>Department Indents</span>
          </button>

          <button
            onClick={() => setActiveTab('inventory')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-all text-left ${
              activeTab === 'inventory' 
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10' 
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Article Catalog</span>
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold transition-all text-left ${
              activeTab === 'reports' 
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/10' 
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>Reports & Comparative</span>
          </button>
        </nav>

        {/* Sidebar Bottom Metadata Info */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            <span>Drive Connection</span>
          </div>

          <div className="flex items-center gap-2.5 px-3 py-2 bg-slate-850/85 rounded-lg text-xs text-indigo-400 border border-slate-800 font-mono">
            <FolderOpen className="w-4 h-4 text-amber-500 animate-pulse shrink-0" />
            <span className="truncate">Active: {selectedYear} Sheet</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden min-w-0 bg-slate-50 text-slate-900">
        
        {/* Dynamic Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 print:hidden select-none">
          
          {/* Header Left: Tab Name & Working Year Switcher */}
          <div className="flex items-center gap-4 min-w-0">
            <h1 className="text-base font-bold text-slate-800 truncate">
              {activeTab === 'dashboard' && 'Admin Dashboard'}
              {activeTab === 'purchases' && 'Purchase Invoices'}
              {activeTab === 'indents' && 'Departmental Issues'}
              {activeTab === 'inventory' && 'Master Stock Catalog'}
              {activeTab === 'reports' && 'Ledger Records & PDF Audits'}
            </h1>
            <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0"></div>

            {/* Year selector */}
            <div className="hidden sm:flex items-center space-x-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              {loadingSheets ? (
                <span className="text-xs text-slate-500">Syncing...</span>
              ) : (
                <div className="flex items-center space-x-1.5">
                  <select
                    value={selectedYear}
                    onChange={(e) => handleYearChange(e.target.value)}
                    className="bg-transparent border-0 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer hover:text-indigo-600 transition"
                  >
                    {yearSheets.map((sheet) => (
                      <option key={sheet.year} value={sheet.year} className="bg-white text-slate-800 text-xs">
                        FY {sheet.year}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={() => setIsCreatingCustom(true)}
                    className="text-[10px] bg-slate-100 border border-slate-200 text-slate-600 hover:text-indigo-600 font-bold px-2 py-0.5 rounded transition"
                  >
                    + New
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Header Right: Sync Status HUD, Refresh Button, Profile and Logout */}
          <div className="flex items-center gap-4 shrink-0">
            {/* Sync HUD Status Badge */}
            <div className="hidden md:flex items-center gap-2 px-3 py-1 bg-slate-50 border border-slate-200 rounded-full text-xs font-mono">
              {syncStatus === 'syncing' ? (
                <>
                  <RefreshCw className="w-3 h-3 text-indigo-600 animate-spin" />
                  <span className="text-indigo-600 font-bold text-[10px]">Syncing G-Sheets...</span>
                </>
              ) : syncStatus === 'synced' ? (
                <>
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                  <span className="text-slate-600 text-[10px]">Synced: <strong className="text-slate-800 font-semibold">KITSW_Inv_{selectedYear}</strong></span>
                </>
              ) : (
                <>
                  <span className="w-1.5 h-1.5 bg-rose-500 rounded-full"></span>
                  <span className="text-rose-600 text-[10px] font-bold">Sync Error</span>
                </>
              )}
            </div>

            {/* Refresh Button */}
            <button
              onClick={handleRefresh}
              disabled={syncStatus === 'syncing'}
              className="p-2 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-indigo-600 hover:bg-slate-50 active:scale-95 disabled:opacity-50 transition shadow-sm"
              title="Force G-Drive sheet sync"
            >
              <RefreshCw className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin text-indigo-600' : ''}`} />
            </button>

            {/* Profile info / logout */}
            <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
              {user && (
                <>
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt="Profile" 
                      className="w-8 h-8 rounded-full border border-slate-200 shadow-sm shrink-0" 
                      referrerPolicy="no-referrer" 
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {(user.displayName || 'A').charAt(0)}
                    </div>
                  )}

                  <div className="hidden lg:block text-left min-w-0">
                    <span className="text-xs font-bold text-slate-800 block truncate leading-tight">
                      {user.displayName || 'Admin'}
                    </span>
                    <span className="text-[9px] text-slate-400 block truncate leading-tight font-mono">
                      {user.email}
                    </span>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="p-2 rounded-lg border border-rose-100 bg-rose-50/50 text-rose-600 hover:bg-rose-50 hover:text-rose-700 active:scale-95 transition shadow-sm"
                    title="Logout Authorized Session"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

          </div>
        </header>

        {/* Core Canvas Content Panel */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50 print:p-0">
          
          {loadingData || isInitializingNewSheet ? (
            <div className="flex flex-col items-center justify-center py-24 space-y-4">
              <RefreshCw className="w-10 h-10 text-indigo-600 animate-spin" />
              <div className="text-center">
                <h3 className="text-sm font-bold text-slate-800 font-mono">Syncing Google Drive Inventory</h3>
                <p className="text-xs text-slate-500 mt-1">Downloading tables and recalculating physical stock sheets...</p>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <Dashboard
                  purchases={purchases}
                  issues={issues}
                  stockItems={stockItems}
                  onTabChange={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === 'purchases' && (
                <PurchasesTab
                  purchases={purchases}
                  stockItems={stockItems}
                  onAddPurchase={handleAddPurchase}
                  onUpdatePurchase={handleUpdatePurchase}
                  onDeletePurchase={handleDeletePurchase}
                  showAlert={showAlert}
                  showConfirm={showConfirm}
                />
              )}

              {activeTab === 'indents' && (
                <IndentsTab
                  issues={issues}
                  purchases={purchases}
                  stockItems={stockItems}
                  onAddIssue={handleAddIssue}
                  onUpdateIssue={handleUpdateIssue}
                  onDeleteIssue={handleDeleteIssue}
                  showAlert={showAlert}
                  showConfirm={showConfirm}
                />
              )}

              {activeTab === 'inventory' && (
                <InventoryTab
                  stockItems={stockItems}
                  purchases={purchases}
                  issues={issues}
                  onAddStockItem={handleAddStockItem}
                  onUpdateStockItem={handleUpdateStockItem}
                  onDeleteStockItem={handleDeleteStockItem}
                  showAlert={showAlert}
                  showConfirm={showConfirm}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsTab
                  purchases={purchases}
                  issues={issues}
                  stockItems={stockItems}
                  selectedYear={selectedYear}
                />
              )}
            </>
          )}

        </div>

      </main>

      {/* Modal for adding custom year sheet */}
      {isCreatingCustom && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 shadow-2xl relative animate-fade-in">
            <h3 className="text-lg font-bold text-slate-900 mb-2 flex items-center font-sans tracking-tight">
              <Database className="w-5 h-5 text-indigo-600 mr-2" />
              Create Year-wise Sheet
            </h3>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              All inventory data for each working year is kept in its own dedicated Google Sheet under your Google Drive.
            </p>

            <form onSubmit={handleCreateYear} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Enter Year (4 digits)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  placeholder="e.g. 2027"
                  value={customYear}
                  onChange={(e) => setCustomYear(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-none focus:border-indigo-500 text-sm font-mono"
                  autoFocus
                />
              </div>

              <div className="flex justify-end space-x-2 text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingCustom(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-sm"
                >
                  Create Google Sheet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Global Iframe-Safe Dialog Modal (Custom replacement for alert/confirm) */}
      {dialog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-[100] p-4 animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 shadow-2xl relative animate-fade-in">
            <h3 className="text-sm font-bold text-slate-850 tracking-tight mb-2">
              {dialog.title}
            </h3>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed font-sans">
              {dialog.message}
            </p>
            <div className="flex justify-end space-x-2 text-xs">
              {dialog.type === 'confirm' && (
                <button
                  type="button"
                  onClick={() => {
                    dialog.resolve(false);
                    setDialog(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  dialog.resolve(true);
                  setDialog(null);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-sm cursor-pointer"
              >
                {dialog.type === 'confirm' ? 'Confirm' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
