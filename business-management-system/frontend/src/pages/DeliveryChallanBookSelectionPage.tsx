import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompany } from '../context/CompanyContext';
import { createDeliveryChallanBook, getDeliveryChallanBooks } from '../services/api';
import { DeliveryChallanBook } from '../types';

export const DeliveryChallanBookSelectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeCompany, activeFinancialYear } = useCompany();
  const [books, setBooks] = useState<DeliveryChallanBook[]>([]);
  const [filteredBooks, setFilteredBooks] = useState<DeliveryChallanBook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [newPrefix, setNewPrefix] = useState('DC-');
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadBooks = useCallback(async () => {
    if (!activeCompany || !activeFinancialYear) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getDeliveryChallanBooks();
      const fyBooks = (data || []).filter((b: DeliveryChallanBook) => b.companyId === activeCompany.id && b.financialYearId === activeFinancialYear.id && b.isActive);
      setBooks(fyBooks);
      setFilteredBooks(fyBooks);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to load delivery challan books.');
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

  const handleSelectBook = (book: DeliveryChallanBook) => {
    sessionStorage.setItem('bms_selected_delivery_challan_book_id', book.id);
    sessionStorage.setItem('bms_selected_delivery_challan_book_prefix', book.prefix);
    sessionStorage.setItem('bms_selected_delivery_challan_book_name', book.bookName);
    navigate(`/manufacturing/delivery-challan/entry?bookId=${book.id}`);
  };

  const handleCreate = async () => {
    if (!newName.trim() || !newPrefix.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const created = await createDeliveryChallanBook({ prefix: newPrefix.trim(), bookName: newName.trim(), openingBalance: 0 });
      setShowCreate(false);
      setNewName('');
      await loadBooks();
      if (created?.id) handleSelectBook(created);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to create book.');
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showCreate) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex((p) => (p < filteredBooks.length - 1 ? p + 1 : p)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIndex((p) => (p > 0 ? p - 1 : 0)); }
      else if (e.key === 'Enter') { e.preventDefault(); if (filteredBooks[selectedIndex]) handleSelectBook(filteredBooks[selectedIndex]); }
      else if (e.key === 'F1') { e.preventDefault(); setShowCreate(true); }
      else if (e.key === 'Escape') { e.preventDefault(); navigate('/'); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredBooks, selectedIndex, navigate, showCreate]);

  const formatBalance = (val: string | number) => {
    const n = Number(val);
    if (isNaN(n) || n === 0) return '0.000 Cr';
    const absVal = Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    return n >= 0 ? `${absVal} Cr` : `${absVal} Dr`;
  };

  return (
    <div className="min-h-screen bg-[#d8e6df] text-slate-800 flex flex-col font-sans select-none overflow-x-hidden">
      <div className="bg-[#3d7a72] text-white px-3 py-1 flex items-center justify-between shadow-xs border-b border-[#2d5c56]">
        <span className="text-xs font-bold tracking-wide">Select Delivery Challan Book</span>
        <button onClick={() => navigate('/')} title="Close" className="w-5 h-4 flex items-center justify-center text-xs text-white bg-[#eb5757] hover:bg-red-600 rounded-xs font-bold">X</button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-start pt-6 px-4">
        <div className="w-full max-w-2xl bg-[#d8e6df]">
          <div className="flex flex-col items-center mb-2">
            <span className="text-sm font-semibold text-slate-700 mb-1">Type to search books...</span>
            <input ref={searchInputRef} type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by book name or prefix..." className="w-72 px-3 py-1 text-xs border border-[#789d93] bg-white rounded-xs focus:outline-none focus:ring-1 focus:ring-[#3d7a72] text-center font-medium shadow-2xs" />
          </div>

          {error && <div className="mb-2 px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200">{error}</div>}

          <div className="border border-[#789d93] bg-white shadow-sm">
            <div className="grid grid-cols-12 bg-[#c9ded6] text-[#1e3f38] text-xs font-bold border-b border-[#789d93]">
              <div className="col-span-2 px-3 py-1.5 border-r border-[#789d93]">PREFIX</div>
              <div className="col-span-7 px-3 py-1.5 border-r border-[#789d93]">Book Name</div>
              <div className="col-span-3 px-3 py-1.5 text-right">Balance</div>
            </div>
            <div className="min-h-[280px] max-h-[380px] overflow-y-auto divide-y divide-[#e2ede8]">
              {isLoading ? (
                <div className="py-12 text-center text-xs text-slate-500">Loading delivery challan books...</div>
              ) : filteredBooks.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 space-y-2">
                  <p>No delivery challan books found.</p>
                  <button onClick={() => setShowCreate(true)} className="px-3 py-1 bg-[#3d7a72] text-white rounded-xs hover:bg-[#2d5c56] font-semibold text-xs">+ Create Delivery Challan Book</button>
                </div>
              ) : filteredBooks.map((b, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <div key={b.id} onClick={() => { setSelectedIndex(idx); handleSelectBook(b); }} onMouseEnter={() => setSelectedIndex(idx)} className={`grid grid-cols-12 text-xs cursor-pointer transition-colors ${isSelected ? 'bg-[#f3e4e7] text-[#88192a] font-bold' : 'bg-white hover:bg-[#faf4f5] text-slate-800'}`}>
                    <div className="col-span-2 px-3 py-1.5 border-r border-[#e2ede8] font-mono">{b.prefix || ''}</div>
                    <div className="col-span-7 px-3 py-1.5 border-r border-[#e2ede8] uppercase tracking-wide">{b.bookName}</div>
                    <div className="col-span-3 px-3 py-1.5 text-right font-mono">{formatBalance((b as any).balance ?? b.openingBalance)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600">
            <span>Enter: Select &nbsp; | &nbsp; F1: Create Book &nbsp; | &nbsp; Esc: Exit</span>
            <button onClick={() => setShowCreate(true)} className="px-3 py-1 bg-white border border-[#789d93] hover:bg-slate-50 rounded-xs">+ New Book</button>
          </div>

          {showCreate && (
            <div className="mt-3 border border-[#789d93] bg-white p-3 shadow-sm">
              <div className="text-xs font-bold text-[#1e3f38] mb-2">Create Delivery Challan Book</div>
              <div className="grid grid-cols-12 gap-2 items-end">
                <label className="col-span-3 text-xs">Prefix<input value={newPrefix} onChange={(e) => setNewPrefix(e.target.value)} className="mt-1 w-full px-2 py-1 border border-slate-300 text-xs" /></label>
                <label className="col-span-6 text-xs">Book Name<input value={newName} onChange={(e) => setNewName(e.target.value)} className="mt-1 w-full px-2 py-1 border border-slate-300 text-xs" /></label>
                <div className="col-span-3 flex gap-2">
                  <button disabled={creating} onClick={handleCreate} className="px-3 py-1 bg-[#3d7a72] text-white text-xs disabled:opacity-50">{creating ? 'Saving...' : 'Save'}</button>
                  <button onClick={() => setShowCreate(false)} className="px-3 py-1 border border-slate-300 text-xs">Cancel</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
