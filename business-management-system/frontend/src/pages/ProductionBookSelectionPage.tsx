import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompany } from '../context/CompanyContext';
import { getProductionBooks } from '../services/api';
import { ProductionBook } from '../types';

export const ProductionBookSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeCompany, activeFinancialYear } = useCompany();

  const [books, setBooks] = useState<ProductionBook[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<ProductionBook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadBooks = useCallback(async () => {
    if (!activeCompany || !activeFinancialYear) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getProductionBooks({ includeInactive: false });
      const fyBooks = data.filter(
        (b) => b.companyId === activeCompany.id && b.financialYearId === activeFinancialYear.id && b.isActive
      );
      setBooks(fyBooks);
      setFilteredBooks(fyBooks);
    } catch (err: any) {
      setError(err.message || 'Failed to load production books.');
    } finally {
      setIsLoading(false);
    }
  }, [activeCompany, activeFinancialYear]);

  useEffect(() => { loadBooks(); }, [loadBooks]);
  useEffect(() => { searchInputRef.current?.focus(); }, []);

  useEffect(() => {
    const q = search.trim().toLowerCase();
    const res = books.filter((b) => !q || b.bookName.toLowerCase().includes(q) || b.prefix.toLowerCase().includes(q));
    setFilteredBooks(res);
    setSelectedIndex(0);
  }, [search, books]);

  const handleSelectBook = (book: ProductionBook) => {
    sessionStorage.setItem('bms_selected_production_book_id', book.id);
    sessionStorage.setItem('bms_selected_production_book_name', book.bookName);
    sessionStorage.setItem('bms_selected_production_book_prefix', book.prefix || '');
    navigate(`/manufacturing/production-receive/entry?bookId=${book.id}`);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredBooks.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredBooks[selectedIndex]) handleSelectBook(filteredBooks[selectedIndex]);
      } else if (e.key === 'F1') {
        e.preventDefault();
        navigate('/masters/production-books');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        navigate('/');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredBooks, selectedIndex, navigate]);

  const formatBalance = (val: string | number) => {
    const n = Number(val);
    if (isNaN(n) || n === 0) return '0.00 Cr';
    const absVal = Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return n >= 0 ? `${absVal} Cr` : `${absVal} Dr`;
  };

  return (
    <div className="min-h-screen bg-[#d8e6df] text-slate-800 flex flex-col font-sans select-none overflow-x-hidden">
      <div className="bg-[#3d7a72] text-white px-3 py-1 flex items-center justify-between shadow-xs border-b border-[#2d5c56]">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-bold tracking-wide">Select Production Receive Book</span>
        </div>
        <div className="flex items-center space-x-1">
          <button type="button" onClick={() => navigate('/')} className="p-1 hover:bg-[#2d5c56] rounded-xs transition-colors" title="Close / Exit">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center pt-16 px-4">
        <div className="w-full max-w-2xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="text-xs font-bold text-slate-800 tracking-wide">
              Please Select Production Receive Book
              {activeFinancialYear && (
                <span className="ml-2 font-normal text-slate-600">(FY: {activeFinancialYear.yearName})</span>
              )}
            </div>
            <button
              onClick={() => navigate('/masters/production-books')}
              className="px-3 py-1.5 bg-[#3d7a72] text-white rounded text-xs font-semibold hover:bg-[#2d5c56]"
            >
              + New Book
            </button>
          </div>

          <div className="mb-3">
            <input
              ref={searchInputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by prefix or book name..."
              className="w-full max-w-sm px-3 py-1.5 border border-slate-300 text-xs bg-white focus:outline-none focus:border-[#3d7a72]"
            />
          </div>

          <div className="border border-slate-400 bg-white shadow-sm">
            <div className="grid grid-cols-12 bg-[#d2e2d8] border-b border-slate-400 text-xs font-bold text-slate-800">
              <div className="col-span-2 px-3 py-1.5 border-r border-slate-300">Prefix</div>
              <div className="col-span-7 px-3 py-1.5 border-r border-slate-300">Production Book Name</div>
              <div className="col-span-3 px-3 py-1.5 text-right">Balance</div>
            </div>

            <div className="max-h-[45vh] overflow-y-auto divide-y divide-[#e2ede8]">
              {isLoading ? (
                <div className="py-12 text-center text-xs text-slate-500">Loading production books...</div>
              ) : error ? (
                <div className="py-12 text-center text-xs text-red-600 px-4">{error}</div>
              ) : filteredBooks.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 space-y-2">
                  <p>No production books found matching criteria.</p>
                  <button
                    onClick={() => navigate('/masters/production-books')}
                    className="px-3 py-1 bg-[#3d7a72] text-white rounded-xs hover:bg-[#2d5c56] font-semibold text-xs"
                  >
                    + Create New Production Book
                  </button>
                </div>
              ) : (
                filteredBooks.map((b, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <div
                      key={b.id}
                      onClick={() => { setSelectedIndex(idx); handleSelectBook(b); }}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`grid grid-cols-12 text-xs cursor-pointer transition-colors ${isSelected ? 'bg-[#f3e4e7] text-[#88192a] font-bold' : 'bg-white hover:bg-[#faf4f5] text-slate-800'}`}
                    >
                      <div className="col-span-2 px-3 py-1.5 border-r border-[#e2ede8] font-mono">{b.prefix || ''}</div>
                      <div className="col-span-7 px-3 py-1.5 border-r border-[#e2ede8] uppercase tracking-wide">{b.bookName}</div>
                      <div className="col-span-3 px-3 py-1.5 text-right font-mono">{formatBalance((b as any).balance ?? b.openingBalance)}</div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="mt-2 flex justify-between items-center text-[11px] text-slate-600 px-1">
            <span>Press <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono font-bold">?</kbd> <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono font-bold">?</kbd> to move, <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono font-bold">Enter</kbd> to select, <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono font-bold">F1</kbd> to create, <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded text-[10px] font-mono font-bold">Esc</kbd> to exit</span>
            <button onClick={() => navigate('/masters/production-books')} className="text-xs font-bold text-slate-800 hover:text-blue-700 transition-colors cursor-pointer">
              F1 - Create/Edit Book
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 flex justify-between items-center">
        <button onClick={() => navigate('/masters/production-books')} className="px-3 py-1.5 bg-[#3d7a72] text-white rounded text-xs font-semibold hover:bg-[#2d5c56]">+ New Book</button>
        <button onClick={() => navigate('/masters/production-books')} className="text-xs font-bold text-slate-800 hover:text-blue-800 tracking-wide cursor-pointer">F1 - Create/Edit Book</button>
      </div>
    </div>
  );
};
