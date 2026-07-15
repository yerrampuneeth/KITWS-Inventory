import React, { useState } from 'react';
import { LogOut, Calendar, Database, RefreshCw, FolderOpen, User } from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import { YearSheet } from '../types';

interface NavbarProps {
  user: FirebaseUser | null;
  selectedYear: string;
  yearSheets: YearSheet[];
  loadingSheets: boolean;
  onYearChange: (year: string) => void;
  onCreateYearSheet: (year: string) => void;
  onLogout: () => void;
  onRefresh: () => void;
}

export default function Navbar({
  user,
  selectedYear,
  yearSheets,
  loadingSheets,
  onYearChange,
  onCreateYearSheet,
  onLogout,
  onRefresh,
}: NavbarProps) {
  const [customYear, setCustomYear] = useState('');
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);

  const handleCreateYear = (e: React.FormEvent) => {
    e.preventDefault();
    const yearNum = customYear.trim();
    if (!yearNum || !/^\d{4}$/.test(yearNum)) {
      alert('Please enter a valid 4-digit year (e.g., 2026)');
      return;
    }
    if (yearSheets.some(s => s.year === yearNum)) {
      alert(`Sheet for year ${yearNum} already exists!`);
      return;
    }
    onCreateYearSheet(yearNum);
    setCustomYear('');
    setIsCreatingCustom(false);
  };

  return (
    <header className="bg-slate-900 text-white shadow-md border-b border-slate-800" id="kitsw-navbar">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo / Brand */}
          <div className="flex items-center space-x-3">
            <div className="bg-emerald-600 text-white p-2 rounded-lg flex items-center justify-center font-bold">
              K
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">KITSW Store</h1>
              <p className="text-[10px] text-slate-400 font-mono">Kakatiya Inst of Tech & Science</p>
            </div>
          </div>

          {/* User & Year Selector */}
          {user && (
            <div className="flex items-center space-x-4">
              {/* Google Drive Status Link */}
              <div className="hidden md:flex items-center space-x-1.5 text-xs text-slate-300 bg-slate-800/80 px-2.5 py-1.5 rounded-full border border-slate-700/60 font-mono">
                <FolderOpen className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                <span>Drive: <span className="text-emerald-400 font-bold">Connected</span></span>
              </div>

              {/* Year Dropdown & Creation */}
              <div className="flex items-center bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700">
                <Calendar className="w-4 h-4 text-slate-400 mr-2" />
                {loadingSheets ? (
                  <span className="text-xs text-slate-400">Loading sheets...</span>
                ) : (
                  <div className="flex items-center space-x-2">
                    <select
                      value={selectedYear}
                      onChange={(e) => onYearChange(e.target.value)}
                      className="bg-transparent text-sm font-semibold text-white focus:outline-none cursor-pointer pr-2"
                    >
                      {yearSheets.map((sheet) => (
                        <option key={sheet.year} value={sheet.year} className="bg-slate-800 text-white">
                          Year {sheet.year}
                        </option>
                      ))}
                      {yearSheets.length === 0 && (
                        <option value="" className="bg-slate-800 text-white">
                          No sheets found
                        </option>
                      )}
                    </select>

                    <button
                      onClick={() => setIsCreatingCustom(true)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-medium ml-2 pl-2 border-l border-slate-700"
                      title="Add sheet for another year"
                    >
                      + New Year
                    </button>
                  </div>
                )}
              </div>

              {/* Reload Button */}
              <button
                onClick={onRefresh}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition border border-slate-700"
                title="Force refresh data from Google Sheets"
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              {/* Profile Panel & Logout */}
              <div className="flex items-center space-x-2 border-l border-slate-800 pl-4">
                <div className="hidden sm:block text-right">
                  <div className="text-xs font-semibold max-w-[120px] truncate">{user.displayName || 'Admin'}</div>
                  <div className="text-[9px] text-slate-400 truncate max-w-[120px]">{user.email}</div>
                </div>
                {user.photoURL ? (
                  <img src={user.photoURL} alt="Admin" className="w-8 h-8 rounded-full border border-slate-700" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-700 text-white flex items-center justify-center font-bold text-xs">
                    <User className="w-4 h-4" />
                  </div>
                )}
                
                <button
                  onClick={onLogout}
                  className="p-1.5 rounded-lg bg-red-950/40 text-red-400 hover:bg-red-900/40 hover:text-red-300 transition border border-red-900/30 ml-2"
                  title="Sign out of Admin Session"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal for adding custom year sheet */}
      {isCreatingCustom && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl max-w-sm w-full p-6 shadow-2xl relative">
            <h3 className="text-lg font-bold text-white mb-2 flex items-center">
              <Database className="w-5 h-5 text-emerald-500 mr-2" />
              Create Year-wise Sheet
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              All inventory data for each year is kept in its own dedicated Google Sheet under your Google Drive.
            </p>

            <form onSubmit={handleCreateYear} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Enter Year (4 digits)
                </label>
                <input
                  type="text"
                  maxLength={4}
                  placeholder="e.g. 2027"
                  value={customYear}
                  onChange={(e) => setCustomYear(e.target.value.replace(/\D/g, ''))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500 text-sm font-mono"
                  autoFocus
                />
              </div>

              <div className="flex justify-end space-x-2 text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingCustom(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition"
                >
                  Create Google Sheet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
