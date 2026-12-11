import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, Pencil, Printer, RefreshCw, Search } from 'lucide-react';
import { useCompany } from '../context/CompanyContext';
import { getDeliveryChallanBooks, listDeliveryChallans } from '../services/api';

const fmtDate = (d: any) => d ? new Date(d).toLocaleDateString('en-IN') : '-';
const fmt3 = (v: any) => Number(v || 0).toFixed(3);

export const DeliveryChallanRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeCompany, activeFinancialYear } = useCompany();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [bookId, setBookId] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const load = useCallback(async () => {
    if (!activeCompany || !activeFinancialYear) return;
    setLoading(true); setError(null);
    try {
      const [bookRes, listRes] = await Promise.all([
        getDeliveryChallanBooks(),
        listDeliveryChallans({ bookId: bookId || undefined, search: search || undefined, fromDate: fromDate || undefined, toDate: toDate || undefined, limit: 200, sortOrder: 'desc' }),
      ]);
      setBooks((bookRes || []).filter((b: any) => b.financialYearId === activeFinancialYear.id));
      setRecords(listRes?.records || listRes?.data || []);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to load delivery challans.');
    } finally { setLoading(false); }
  }, [activeCompany, activeFinancialYear, bookId, search, fromDate, toDate]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-h-screen bg-[#eef3f2] text-slate-800">
      <div className="bg-[#2f6f68] text-white px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/')} className="p-1 hover:bg-white/10 rounded"><ArrowLeft size={16} /></button>
          <div>
            <div className="text-sm font-bold">Delivery Challan Register</div>
            <div className="text-[11px] opacity-90">{activeCompany?.companyName} | FY {activeFinancialYear?.yearName}</div>
          </div>
        </div>
        <button onClick={() => navigate('/manufacturing/delivery-challan/books')} className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded text-xs">New Challan</button>
      </div>

      <div className="p-4 space-y-3">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">{error}</div>}
        <div className="bg-white border border-slate-300 p-3 grid grid-cols-12 gap-3 text-xs items-end">
          <label className="col-span-3">Book
            <select value={bookId} onChange={(e) => setBookId(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-white">
              <option value="">All books</option>
              {books.map((b: any) => <option key={b.id} value={b.id}>{b.prefix ? `${b.prefix} - ` : ''}{b.bookName}</option>)}
            </select>
          </label>
          <label className="col-span-3">Search
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Challan / party / lot / quality" className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
          </label>
          <label className="col-span-2">From<input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300" /></label>
          <label className="col-span-2">To<input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300" /></label>
          <div className="col-span-2 flex gap-2">
            <button onClick={load} className="px-3 py-1.5 bg-[#2f6f68] text-white inline-flex items-center gap-1"><Search size={14} />Search</button>
            <button onClick={load} className="px-3 py-1.5 border border-slate-300 inline-flex items-center gap-1"><RefreshCw size={14} /></button>
          </div>
        </div>

        <div className="bg-white border border-slate-300 overflow-auto">
          <table className="w-full text-xs min-w-[1000px]">
            <thead className="bg-[#dbe7e4]">
              <tr>
                <th className="px-2 py-2 border-b text-left">Date</th>
                <th className="px-2 py-2 border-b text-left">Challan No</th>
                <th className="px-2 py-2 border-b text-left">Book</th>
                <th className="px-2 py-2 border-b text-left">Party</th>
                <th className="px-2 py-2 border-b text-left">Quality</th>
                <th className="px-2 py-2 border-b text-right">Cartons</th>
                <th className="px-2 py-2 border-b text-right">Net Wt</th>
                <th className="px-2 py-2 border-b text-left">Status</th>
                <th className="px-2 py-2 border-b text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-500">Loading...</td></tr>
              ) : records.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-500">No delivery challans found.</td></tr>
              ) : records.map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-2 py-1.5">{fmtDate(r.challanDate)}</td>
                  <td className="px-2 py-1.5 font-semibold">{r.challanNumber}</td>
                  <td className="px-2 py-1.5">{r.deliveryChallanBook?.bookName || ''}</td>
                  <td className="px-2 py-1.5">{r.party?.partyName || ''}</td>
                  <td className="px-2 py-1.5">{r.qualityText || r.yarnQuality?.qualityName || ''}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{r.totalCartons}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmt3(r.totalNetWeight)}</td>
                  <td className="px-2 py-1.5">{r.status === 'CANCELLED' ? <span className="text-red-600 font-semibold">Cancelled</span> : <span className="text-green-700">{r.status}</span>}</td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center justify-center gap-2">
                      <button title="View" onClick={() => navigate(`/manufacturing/delivery-challan/records/${r.id}`)} className="p-1 hover:bg-slate-200 rounded"><Eye size={14} /></button>
                      <button title="Edit" onClick={() => navigate(`/manufacturing/delivery-challan/entry?edit=${r.id}&bookId=${r.deliveryChallanBookId}`)} className="p-1 hover:bg-slate-200 rounded"><Pencil size={14} /></button>
                      <button title="Print" onClick={() => navigate(`/manufacturing/delivery-challan/records/${r.id}/print`)} className="p-1 hover:bg-slate-200 rounded"><Printer size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
