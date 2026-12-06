import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Printer, Save, Search, Trash2 } from 'lucide-react';
import { useCompany } from '../context/CompanyContext';
import {
  cancelDeliveryChallan,
  createDeliveryChallan,
  getDeliveryChallanById,
  getDeliveryChallanNavigation,
  getNextDeliveryChallanNumber,
  getParties,
  getProductionBooks,
  getSourceProductionReceiveForDelivery,
  getYarnGrades,
  getYarnQualities,
  getBrokers,
  updateDeliveryChallan,
} from '../services/api';

type AnyRow = any;

const todayISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const fmt3 = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(3) : '0.000';
};

export const DeliveryChallanEntryPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeCompany, activeFinancialYear } = useCompany();

  const bookIdParam = searchParams.get('bookId') || sessionStorage.getItem('bms_selected_delivery_challan_book_id') || '';
  const editId = searchParams.get('edit');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [bookName, setBookName] = useState(sessionStorage.getItem('bms_selected_delivery_challan_book_name') || '');
  const [bookPrefix, setBookPrefix] = useState(sessionStorage.getItem('bms_selected_delivery_challan_book_prefix') || '');
  const [challanNumber, setChallanNumber] = useState('');
  const [challanDate, setChallanDate] = useState(todayISO());

  const [parties, setParties] = useState<any[]>([]);
  const [qualities, setQualities] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [brokers, setBrokers] = useState<any[]>([]);
  const [productionBooks, setProductionBooks] = useState<any[]>([]);

  const [partyId, setPartyId] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [partyGstin, setPartyGstin] = useState('');
  const [yarnQualityId, setYarnQualityId] = useState('');
  const [qualityText, setQualityText] = useState('');
  const [yarnGradeId, setYarnGradeId] = useState('');
  const [gradeText, setGradeText] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [brokerId, setBrokerId] = useState('');
  const [brokerName, setBrokerName] = useState('');
  const [rate, setRate] = useState('');
  const [lrNumber, setLrNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [remark, setRemark] = useState('');
  const [orderNumber, setOrderNumber] = useState('');

  const [sourceProductionBookId, setSourceProductionBookId] = useState('');
  const [sourceChallanNumber, setSourceChallanNumber] = useState('');
  const [sourceReceive, setSourceReceive] = useState<any>(null);
  const [rows, setRows] = useState<AnyRow[]>([]); // loaded source rows with `selected`
  const [lookupLoading, setLookupLoading] = useState(false);

  const [loadedChallanId, setLoadedChallanId] = useState<string | null>(null);
  const [isCancelled, setIsCancelled] = useState(false);
  const [navIds, setNavIds] = useState<any>(null);
  const [hasDirty, setHasDirty] = useState(false);

  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [selectionAnchor, setSelectionAnchor] = useState<number | null>(null);

  const sourceNoRef = useRef<HTMLInputElement>(null);
  const insertBtnRef = useRef<HTMLButtonElement>(null);
  const tableWrapRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);
  const saveRef = useRef<() => void>(() => {});
  const insertRef = useRef<() => void>(() => {});

  const markDirty = () => { if (!hasDirty) setHasDirty(true); };

  const clampIndex = useCallback((idx: number) => {
    if (rows.length === 0) return 0;
    return Math.max(0, Math.min(rows.length - 1, idx));
  }, [rows.length]);

  const ensureVisible = useCallback((idx: number) => {
    const el = rowRefs.current[idx];
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, []);

  const setSelectionForRange = useCallback((start: number, end: number, selected: boolean) => {
    const lo = Math.max(0, Math.min(start, end));
    const hi = Math.min(rows.length - 1, Math.max(start, end));
    setRows((prev) => prev.map((r, i) => {
      if (i < lo || i > hi) return r;
      if (r.alreadyDispatched) return r;
      return { ...r, selected };
    }));
    markDirty();
  }, [rows.length]);

  const selectAllRows = useCallback((selected: boolean) => {
    setRows((prev) => prev.map((r) => r.alreadyDispatched ? r : { ...r, selected }));
    markDirty();
  }, []);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);
  const totals = useMemo(() => {
    return selectedRows.reduce((acc, r) => {
      acc.cartons += 1;
      acc.cops += Number(r.cops || 0);
      acc.gross += Number(r.grossWeight || 0);
      acc.net += Number(r.netWeight || 0);
      return acc;
    }, { cartons: 0, cops: 0, gross: 0, net: 0 });
  }, [selectedRows]);

  const loadMasterData = useCallback(async () => {
    if (!activeCompany || !activeFinancialYear) return;
    setLoading(true);
    setError(null);
    try {
      const [partyData, qualityData, gradeData, brokerData, prBooks] = await Promise.all([
        getParties({ includeInactive: false }),
        getYarnQualities(),
        getYarnGrades(),
        getBrokers({ includeInactive: false }),
        getProductionBooks({ includeInactive: false }),
      ]);
      setParties(partyData || []);
      setQualities(qualityData || []);
      setGrades(gradeData || []);
      setBrokers((brokerData as any) || []);
      const fyPrBooks = (prBooks || []).filter((b: any) => b.companyId === activeCompany.id && b.financialYearId === activeFinancialYear.id && b.isActive);
      setProductionBooks(fyPrBooks);
      if (!sourceProductionBookId && fyPrBooks.length > 0) setSourceProductionBookId(fyPrBooks[0].id);

      if (editId) {
        const challan = await getDeliveryChallanById(editId);
        hydrateFromChallan(challan);
        setLoadedChallanId(challan.id);
        setIsCancelled(challan.status === 'CANCELLED');
        try {
          const nav = await getDeliveryChallanNavigation(challan.id, challan.deliveryChallanBookId);
          setNavIds(nav);
        } catch { /* ignore */ }
      } else {
        if (!bookIdParam) throw new Error('Delivery challan book not selected. Please select a book first.');
        const next = await getNextDeliveryChallanNumber(bookIdParam);
        setChallanNumber(next.nextChallanNumber || '1');
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to load delivery challan entry.');
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompany, activeFinancialYear, editId, bookIdParam]);

  useEffect(() => { loadMasterData(); }, [loadMasterData]);

  // Global keyboard shortcuts (F9 save, Insert trigger source insert, Ctrl+A select all rows when outside inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const inEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target as HTMLElement)?.isContentEditable;

      if (e.key === 'F9') {
        e.preventDefault();
        saveRef.current();
        return;
      }

      // Insert key triggers Insert action/focus (when not typing inside an input except source challan no handled locally)
      if (e.key === 'Insert' && !inEditable) {
        e.preventDefault();
        insertBtnRef.current?.focus();
        insertRef.current();
        return;
      }

      // Ctrl+A selects all loaded rows when not inside text inputs and table not the active handler
      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && !inEditable && rows.length > 0) {
        const active = document.activeElement as HTMLElement | null;
        const inTable = !!tableWrapRef.current && !!active && tableWrapRef.current.contains(active);
        if (!inTable) {
          e.preventDefault();
          setRows((prev) => prev.map((r) => r.alreadyDispatched ? r : { ...r, selected: true }));
          setHasDirty(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rows.length]);

  useEffect(() => {
    if (!bookName && bookIdParam) {
      const name = sessionStorage.getItem('bms_selected_delivery_challan_book_name');
      if (name) setBookName(name);
      const prefix = sessionStorage.getItem('bms_selected_delivery_challan_book_prefix');
      if (prefix) setBookPrefix(prefix);
    }
  }, [bookName, bookIdParam]);

  const hydrateFromChallan = (challan: any) => {
    setBookName(challan.deliveryChallanBook?.bookName || '');
    setBookPrefix(challan.deliveryChallanBook?.prefix || '');
    setChallanNumber(challan.challanNumber || '');
    setChallanDate(challan.challanDate ? new Date(challan.challanDate).toISOString().slice(0, 10) : todayISO());
    setPartyId(challan.partyId || '');
    setDeliveryAddress(challan.deliveryAddress || challan.party?.address || '');
    setPartyGstin(challan.partyGstin || challan.party?.gstin || '');
    setYarnQualityId(challan.yarnQualityId || '');
    setQualityText(challan.qualityText || challan.yarnQuality?.qualityName || '');
    setYarnGradeId(challan.yarnGradeId || '');
    setGradeText(challan.gradeText || challan.yarnGrade?.gradeName || '');
    setLotNumber(challan.lotNumber || '');
    setBrokerId(challan.brokerId || '');
    setBrokerName(challan.brokerName || challan.broker?.brokerName || '');
    setRate(challan.rate != null ? String(challan.rate) : '');
    setLrNumber(challan.lrNumber || '');
    setVehicleNumber(challan.vehicleNumber || '');
    setRemark(challan.remark || '');
    setOrderNumber(challan.orderNumber || '');
    setSourceReceive(challan.sourceProductionReceive || null);
    setSourceProductionBookId(challan.sourceProductionReceive?.productionBookId || '');
    setSourceChallanNumber(challan.sourceProductionReceive?.challanNumber || '');
    const mappedRows = (challan.items || []).map((item: any) => ({
      id: item.sourceProductionReceiveItemId,
      sourceProductionReceiveItemId: item.sourceProductionReceiveItemId,
      cartonNumber: item.cartonNumber,
      cartonWeight: item.cartonWeight,
      cops: item.cops,
      grossWeight: item.grossWeight,
      copsWeight: item.copsWeight,
      tareWeight: item.tareWeight,
      netWeight: item.netWeight,
      averageWeight: item.averageWeight,
      lotNumber: item.lotNumber,
      grade: item.grade,
      twist: item.twist,
      selected: true,
      alreadyDispatched: false,
    }));
    setRows(mappedRows);
    setActiveRowIndex(0);
    setSelectionAnchor(mappedRows.length > 0 ? 0 : null);
    setHasDirty(false);
  };

  const onPartyChange = (id: string) => {
    setPartyId(id);
    const p = parties.find((x) => x.id === id);
    setDeliveryAddress(p?.address || '');
    setPartyGstin(p?.gstin || '');
    markDirty();
  };

  const onQualityChange = (id: string) => {
    setYarnQualityId(id);
    const q = qualities.find((x) => x.id === id);
    setQualityText(q?.qualityName || '');
    markDirty();
  };

  const onGradeChange = (id: string) => {
    setYarnGradeId(id);
    const g = grades.find((x) => x.id === id);
    setGradeText(g?.gradeName || '');
    markDirty();
  };

  const onBrokerChange = (id: string) => {
    setBrokerId(id);
    const b = brokers.find((x) => x.id === id);
    setBrokerName(b?.brokerName || '');
    markDirty();
  };

  const handleInsertSource = async () => {
    if (!sourceProductionBookId) { setError('Select source Production Book before inserting challan.'); return; }
    if (!sourceChallanNumber.trim()) { setError('Enter source Production Challan No.'); return; }
    setLookupLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const record = await getSourceProductionReceiveForDelivery(sourceProductionBookId, sourceChallanNumber.trim());
      setSourceReceive(record);
      // prefill header from source when empty
      if (!partyId && record.partyId) { setPartyId(record.partyId); setDeliveryAddress(record.party?.address || ''); setPartyGstin(record.party?.gstin || ''); }
      if (!yarnQualityId && record.yarnQualityId) { setYarnQualityId(record.yarnQualityId); setQualityText(record.yarnQuality?.qualityName || ''); }
      if (!yarnGradeId && record.yarnGradeId) { setYarnGradeId(record.yarnGradeId); setGradeText(record.yarnGrade?.gradeName || ''); }
      if (!lotNumber && record.lotNumber) setLotNumber(record.lotNumber || '');
      const mapped = (record.items || []).map((item: any) => ({
        id: item.id,
        sourceProductionReceiveItemId: item.id,
        cartonNumber: item.cartonNumber,
        cartonWeight: item.cartonWeight,
        cops: item.cops,
        grossWeight: item.grossWeight,
        copsWeight: item.copsWeight,
        tareWeight: item.tareWeight,
        netWeight: item.netWeight,
        averageWeight: item.averageWeight,
        lotNumber: item.lotNumber,
        grade: item.grade,
        twist: item.twist,
        selected: !item.alreadyDispatched,
        alreadyDispatched: !!item.alreadyDispatched,
      }));
      setRows(mapped);
      setActiveRowIndex(0);
      setSelectionAnchor(mapped.length > 0 ? 0 : null);
      setHasDirty(true);
      const dispatchedCount = mapped.filter((r: any) => r.alreadyDispatched).length;
      if (dispatchedCount > 0) {
        setSuccessMessage(`Source challan loaded. ${dispatchedCount} carton(s) already dispatched and cannot be selected.`);
      } else {
        setSuccessMessage(`Source challan ${record.challanNumber} loaded (${mapped.length} cartons).`);
      }
      // focus table for immediate keyboard selection
      setTimeout(() => tableWrapRef.current?.focus(), 0);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to load source production challan.');
      setSourceReceive(null);
      setRows([]);
    } finally {
      setLookupLoading(false);
    }
  };

  const toggleRow = (rowId: string, index?: number) => {
    if (typeof index === 'number') {
      setActiveRowIndex(index);
      setSelectionAnchor(index);
    }
    setRows((prev) => prev.map((r) => r.sourceProductionReceiveItemId === rowId && !r.alreadyDispatched ? { ...r, selected: !r.selected } : r));
    markDirty();
  };
  const toggleAll = (checked: boolean) => {
    selectAllRows(checked);
  };

  const handleRowClick = (e: React.MouseEvent, index: number) => {
    e.preventDefault();
    const target = e.target as HTMLElement;
    // ignore clicks directly on checkbox (handled by onChange) so shift-click range works via row area
    if (target.closest('input[type="checkbox"]')) {
      if (e.shiftKey && selectionAnchor !== null) {
        setSelectionForRange(selectionAnchor, index, true);
      } else {
        setSelectionAnchor(index);
      }
      setActiveRowIndex(index);
      return;
    }
    if (e.shiftKey && selectionAnchor !== null) {
      setSelectionForRange(selectionAnchor, index, true);
      setActiveRowIndex(index);
      return;
    }
    setActiveRowIndex(index);
    setSelectionAnchor(index);
    setRows((prev) => prev.map((r, i) => (i === index && !r.alreadyDispatched ? { ...r, selected: !r.selected } : r)));
    markDirty();
  };

  const onTableKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (rows.length === 0) return;
    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || (e.target as HTMLElement)?.isContentEditable) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = clampIndex(activeRowIndex + 1);
      if (e.ctrlKey && e.shiftKey) {
        const anchor = selectionAnchor ?? activeRowIndex;
        setSelectionAnchor(anchor);
        setSelectionForRange(anchor, rows.length - 1, true);
        setActiveRowIndex(rows.length - 1);
        ensureVisible(rows.length - 1);
        return;
      }
      if (e.shiftKey) {
        const anchor = selectionAnchor ?? activeRowIndex;
        setSelectionAnchor(anchor);
        setSelectionForRange(anchor, next, true);
        setActiveRowIndex(next);
        ensureVisible(next);
        return;
      }
      setActiveRowIndex(next);
      setSelectionAnchor(next);
      ensureVisible(next);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = clampIndex(activeRowIndex - 1);
      if (e.ctrlKey && e.shiftKey) {
        const anchor = selectionAnchor ?? activeRowIndex;
        setSelectionAnchor(anchor);
        setSelectionForRange(anchor, 0, true);
        setActiveRowIndex(0);
        ensureVisible(0);
        return;
      }
      if (e.shiftKey) {
        const anchor = selectionAnchor ?? activeRowIndex;
        setSelectionAnchor(anchor);
        setSelectionForRange(anchor, next, true);
        setActiveRowIndex(next);
        ensureVisible(next);
        return;
      }
      setActiveRowIndex(next);
      setSelectionAnchor(next);
      ensureVisible(next);
      return;
    }

    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      const row = rows[activeRowIndex];
      if (row && !row.alreadyDispatched) {
        setRows((prev) => prev.map((r, i) => i === activeRowIndex ? { ...r, selected: !r.selected } : r));
        markDirty();
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      selectAllRows(true);
    }
  };

  const validate = () => {
    if (!bookIdParam && !editId) return 'Delivery challan book is missing.';
    if (!challanNumber.trim()) return 'Challan number is required.';
    if (!challanDate) return 'Challan date is required.';
    if (!sourceReceive?.id && !editId) return 'Insert a source Production Receive challan first.';
    if (sourceReceive && selectedRows.length === 0) return 'Select at least one carton row.';
    return null;
  };

  const buildPayload = () => ({
    deliveryChallanBookId: bookIdParam || (loadedChallanId ? undefined : ''),
    challanNumber: challanNumber.trim(),
    challanDate,
    partyId: partyId || null,
    deliveryAddress: deliveryAddress || null,
    partyGstin: partyGstin || null,
    yarnQualityId: yarnQualityId || null,
    qualityText: qualityText || null,
    yarnGradeId: yarnGradeId || null,
    gradeText: gradeText || null,
    lotNumber: lotNumber || null,
    brokerId: brokerId || null,
    brokerName: brokerName || null,
    rate: rate === '' ? null : rate,
    lrNumber: lrNumber || null,
    vehicleNumber: vehicleNumber || null,
    remark: remark || null,
    orderNumber: orderNumber || null,
    sourceProductionReceiveId: sourceReceive?.id,
    selectedItemIds: selectedRows.map((r) => r.sourceProductionReceiveItemId),
  });

  const handleSave = async () => {
    const v = validate();
    if (v) { setError(v); return; }
    setSaving(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const payload = buildPayload();
      if (editId || loadedChallanId) {
        const id = (editId || loadedChallanId)!;
        const saved = await updateDeliveryChallan(id, payload);
        setLoadedChallanId(saved.id);
        hydrateFromChallan(saved);
        setHasDirty(false);
        setSuccessMessage(`Delivery challan #${saved.challanNumber} updated successfully. You can print now.`);
        try { setNavIds(await getDeliveryChallanNavigation(saved.id, bookIdParam || saved.deliveryChallanBookId)); } catch {}
      } else {
        const saved = await createDeliveryChallan({ ...payload, deliveryChallanBookId: bookIdParam });
        setLoadedChallanId(saved.id);
        hydrateFromChallan(saved);
        setHasDirty(false);
        setSuccessMessage(`Delivery challan #${saved.challanNumber} saved successfully. You can print now.`);
        try { setNavIds(await getDeliveryChallanNavigation(saved.id, bookIdParam || saved.deliveryChallanBookId)); } catch {}
        navigate(`/manufacturing/delivery-challan/entry?edit=${saved.id}&bookId=${bookIdParam}`, { replace: true });
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to save delivery challan.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    const id = editId || loadedChallanId;
    if (!id) return;
    const reason = window.prompt('Enter cancellation reason:');
    if (!reason || !reason.trim()) return;
    try {
      await cancelDeliveryChallan(id, reason.trim());
      setIsCancelled(true);
      setSuccessMessage('Delivery challan cancelled.');
      setHasDirty(false);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || err.message || 'Failed to cancel challan.');
    }
  };

  const handlePrint = () => {
    const id = editId || loadedChallanId;
    if (!id) { setError('Save the delivery challan before printing.'); return; }
    if (hasDirty) {
      const ok = window.confirm('You have unsaved changes. Print last saved version?');
      if (!ok) return;
    }
    setError(null);
    navigate(`/manufacturing/delivery-challan/records/${id}/print`);
  };

  const navigateTo = (id: string | null) => {
    if (!id) return;
    if (hasDirty && !window.confirm('Unsaved changes will be lost. Continue?')) return;
    navigate(`/manufacturing/delivery-challan/entry?edit=${id}&bookId=${bookIdParam}`);
  };

  const handleNew = () => {
    if (hasDirty && !window.confirm('Unsaved changes will be lost. Continue?')) return;
    navigate(`/manufacturing/delivery-challan/entry?bookId=${bookIdParam}`);
    window.location.href = `/manufacturing/delivery-challan/entry?bookId=${bookIdParam}`;
  };

  saveRef.current = () => { void handleSave(); };
  insertRef.current = () => { if (!editId) void handleInsertSource(); };

  if (!activeCompany || !activeFinancialYear) {
    return <div className="p-6 text-sm text-red-600">Select company and financial year first.</div>;
  }

  return (
    <div className="min-h-screen bg-[#eef3f2] text-slate-800">
      <div className="bg-[#2f6f68] text-white px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/manufacturing/delivery-challan/books')} className="p-1 hover:bg-white/10 rounded" title="Back"><ArrowLeft size={16} /></button>
          <div>
            <div className="text-sm font-bold">Delivery Challan Entry</div>
            <div className="text-[11px] opacity-90">{bookPrefix ? `${bookPrefix} - ` : ''}{bookName || 'Delivery Challan Book'} | {activeCompany.companyName} | FY {activeFinancialYear.yearName}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {isCancelled && <span className="px-2 py-1 bg-red-600 rounded font-bold">CANCELLED</span>}
          <button onClick={() => navigate('/manufacturing/delivery-challan/records')} className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded">Register</button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">{error}</div>}
        {successMessage && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-3 py-2 text-sm flex items-center justify-between gap-3">
            <span>{successMessage}</span>
            {(loadedChallanId || editId) && !hasDirty && <span className="text-[11px] font-semibold text-green-800">Print is ready.</span>}
          </div>
        )}
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="animate-spin" size={16} /> Loading...</div>
        ) : (
          <>
            <div className="bg-white border border-slate-300 shadow-sm">
              <div className="px-3 py-2 border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50">Challan Details</div>
              <div className="p-3 grid grid-cols-12 gap-3 text-xs">
                <label className="col-span-2">Book
                  <input value={`${bookPrefix ? bookPrefix + ' - ' : ''}${bookName}`} readOnly className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-slate-100" />
                </label>
                <label className="col-span-2">Challan No *
                  <input value={challanNumber} onChange={(e) => { setChallanNumber(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-2">Challan Date *
                  <input type="date" value={challanDate} onChange={(e) => { setChallanDate(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-3">Party
                  <select value={partyId} onChange={(e) => onPartyChange(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-white">
                    <option value="">Select party</option>
                    {parties.map((p) => <option key={p.id} value={p.id}>{p.partyName}</option>)}
                  </select>
                </label>
                <label className="col-span-3">Delivery Address
                  <input value={deliveryAddress} onChange={(e) => { setDeliveryAddress(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>

                <label className="col-span-2">Quality
                  <select value={yarnQualityId} onChange={(e) => onQualityChange(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-white">
                    <option value="">Select quality</option>
                    {qualities.map((q) => <option key={q.id} value={q.id}>{q.qualityName}</option>)}
                  </select>
                </label>
                <label className="col-span-2">Grade
                  <select value={yarnGradeId} onChange={(e) => onGradeChange(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-white">
                    <option value="">Select grade</option>
                    {grades.map((g) => <option key={g.id} value={g.id}>{g.gradeName}</option>)}
                  </select>
                </label>
                <label className="col-span-2">Lot No
                  <input value={lotNumber} onChange={(e) => { setLotNumber(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-2">Broker
                  <select value={brokerId} onChange={(e) => onBrokerChange(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-white">
                    <option value="">Select broker</option>
                    {brokers.map((b) => <option key={b.id} value={b.id}>{b.brokerName}</option>)}
                  </select>
                </label>
                <label className="col-span-1">Rate
                  <input value={rate} onChange={(e) => { setRate(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-1">Order No
                  <input value={orderNumber} onChange={(e) => { setOrderNumber(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-2">L.R. No
                  <input value={lrNumber} onChange={(e) => { setLrNumber(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>

                <label className="col-span-2">Vehicle No
                  <input value={vehicleNumber} onChange={(e) => { setVehicleNumber(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-2">GSTIN
                  <input value={partyGstin} onChange={(e) => { setPartyGstin(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
                <label className="col-span-6">Remark
                  <input value={remark} onChange={(e) => { setRemark(e.target.value); markDirty(); }} className="mt-1 w-full px-2 py-1.5 border border-slate-300" />
                </label>
              </div>
            </div>

            <div className="bg-white border border-slate-300 shadow-sm">
              <div className="px-3 py-2 border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 flex items-center justify-between">
                <span>Source Production Receive (Insert Challan)</span>
                {sourceReceive && <span className="text-[11px] font-normal text-slate-600">Loaded: Challan #{sourceReceive.challanNumber} | Date {sourceReceive.challanDate ? new Date(sourceReceive.challanDate).toLocaleDateString('en-IN') : '-'} | Items {sourceReceive.items?.length || 0}</span>}
              </div>
              <div className="p-3 grid grid-cols-12 gap-3 text-xs items-end">
                <label className="col-span-4">Production Book
                  <select value={sourceProductionBookId} onChange={(e) => setSourceProductionBookId(e.target.value)} disabled={!!editId} className="mt-1 w-full px-2 py-1.5 border border-slate-300 bg-white disabled:bg-slate-100">
                    <option value="">Select production book</option>
                    {productionBooks.map((b) => <option key={b.id} value={b.id}>{b.prefix ? `${b.prefix} - ` : ''}{b.bookName}</option>)}
                  </select>
                </label>
                <label className="col-span-3">Production Challan No
                  <input ref={sourceNoRef} value={sourceChallanNumber} onChange={(e) => setSourceChallanNumber(e.target.value)} disabled={!!editId} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Insert') { e.preventDefault(); handleInsertSource(); } }} className="mt-1 w-full px-2 py-1.5 border border-slate-300 disabled:bg-slate-100" placeholder="Enter challan no" />
                </label>
                <div className="col-span-2">
                  <button ref={insertBtnRef} onClick={handleInsertSource} disabled={lookupLoading || !!editId} className="w-full px-3 py-1.5 bg-[#2f6f68] text-white font-semibold hover:bg-[#255a54] disabled:opacity-50 inline-flex items-center justify-center gap-2">
                    {lookupLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} Insert
                  </button>
                </div>
                <div className="col-span-3 text-[11px] text-slate-500">
                  {editId ? 'Source challan is locked for saved delivery challan.' : 'Insert loads cartons. Select rows to include in delivery challan. (Enter / Insert key)'}
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-300 shadow-sm">
              <div className="px-3 py-2 border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50 flex items-center justify-between">
                <span>Carton Details (select rows to include)</span>
                <div className="flex items-center gap-3 text-[11px] font-normal">
                  <span>Loaded: {rows.length}</span>
                  <span>Selected: {selectedRows.length}</span>
                  <button onClick={() => toggleAll(true)} className="px-2 py-0.5 border border-slate-300 hover:bg-slate-50">Select All</button>
                  <button onClick={() => toggleAll(false)} className="px-2 py-0.5 border border-slate-300 hover:bg-slate-50">Clear All</button>
                </div>
              </div>
              <div ref={tableWrapRef} tabIndex={0} onKeyDown={onTableKeyDown} className="overflow-auto max-h-[360px] outline-none focus:ring-1 focus:ring-[#2f6f68]/30">
                <table className="w-full text-xs min-w-[1100px]">
                  <thead className="bg-[#dbe7e4] sticky top-0 z-10">
                    <tr className="text-left">
                      <th className="px-2 py-2 border-b border-slate-300 w-10">Sel</th>
                      <th className="px-2 py-2 border-b border-slate-300">Sr</th>
                      <th className="px-2 py-2 border-b border-slate-300">Carton No</th>
                      <th className="px-2 py-2 border-b border-slate-300 text-right">Carton Wgt</th>
                      <th className="px-2 py-2 border-b border-slate-300 text-right">Cops</th>
                      <th className="px-2 py-2 border-b border-slate-300 text-right">Gross Wgt</th>
                      <th className="px-2 py-2 border-b border-slate-300 text-right">Cops Wgt</th>
                      <th className="px-2 py-2 border-b border-slate-300 text-right">Tare Wgt</th>
                      <th className="px-2 py-2 border-b border-slate-300 text-right">Net Wgt</th>
                      <th className="px-2 py-2 border-b border-slate-300">Lot No</th>
                      <th className="px-2 py-2 border-b border-slate-300">Grade</th>
                      <th className="px-2 py-2 border-b border-slate-300">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr><td colSpan={12} className="px-3 py-8 text-center text-slate-500">Insert a Production Receive challan to load carton rows.</td></tr>
                    ) : rows.map((r, idx) => (
                      <tr
                        key={r.sourceProductionReceiveItemId}
                        ref={(el) => { rowRefs.current[idx] = el; }}
                        onMouseDown={() => { setActiveRowIndex(idx); }}
                        onClick={(e) => handleRowClick(e, idx)}
                        className={`${r.selected ? 'bg-[#eef8e8]' : ''} ${activeRowIndex === idx ? 'ring-1 ring-inset ring-[#2f6f68]/50 bg-[#e8f3f1]' : ''} ${r.alreadyDispatched ? 'opacity-60' : 'cursor-pointer'} border-b border-slate-100`}
                      >
                        <td className="px-2 py-1.5 text-center">
                          <input type="checkbox" checked={!!r.selected} disabled={!!r.alreadyDispatched} onChange={() => toggleRow(r.sourceProductionReceiveItemId, idx)} />
                        </td>
                        <td className="px-2 py-1.5">{idx + 1}</td>
                        <td className="px-2 py-1.5 font-medium">{r.cartonNumber}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{fmt3(r.cartonWeight)}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{r.cops}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{fmt3(r.grossWeight)}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{fmt3(r.copsWeight)}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{fmt3(r.tareWeight)}</td>
                        <td className="px-2 py-1.5 text-right font-mono font-semibold">{fmt3(r.netWeight)}</td>
                        <td className="px-2 py-1.5">{r.lotNumber || ''}</td>
                        <td className="px-2 py-1.5">{r.grade || ''}</td>
                        <td className="px-2 py-1.5">{r.alreadyDispatched ? <span className="text-red-600 font-semibold">Already dispatched</span> : (r.selected ? <span className="text-green-700">Selected</span> : <span className="text-slate-400">Not selected</span>)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-3 py-2 border-t border-slate-200 bg-slate-50 text-xs flex items-center justify-between">
                <div className="flex gap-4 font-semibold">
                  <span>Selected Cartons: {totals.cartons}</span>
                  <span>Selected Cops: {totals.cops}</span>
                  <span>Selected Gross: {fmt3(totals.gross)}</span>
                  <span>Selected Net Weight: {fmt3(totals.net)} kg</span>
                </div>
                <div className="text-[11px] text-slate-500">Only selected rows are saved and printed. Tip: Ctrl+Shift+? selects to end, Shift+Click selects range, Space toggles row.</div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button onClick={handleSave} disabled={saving || isCancelled} className="px-4 py-2 bg-[#2f6f68] text-white text-sm font-semibold hover:bg-[#255a54] disabled:opacity-50 inline-flex items-center gap-2">{saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {editId || loadedChallanId ? 'Update (F9)' : 'Save (F9)'}</button>
                <button onClick={handleNew} className="px-4 py-2 bg-white border border-slate-300 text-sm hover:bg-slate-50 inline-flex items-center gap-2"><Plus size={15} /> New</button>
                <button type="button" onClick={handlePrint} disabled={!(editId || loadedChallanId)} className={`px-4 py-2 text-sm inline-flex items-center gap-2 border ${(editId || loadedChallanId) ? 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700 shadow-sm' : 'bg-white border-slate-300 text-slate-400 cursor-not-allowed'}`} title={(editId || loadedChallanId) ? 'Print delivery challan' : 'Save challan first to enable print'}><Printer size={15} /> Print</button>
                {(editId || loadedChallanId) && !isCancelled && <button onClick={handleCancel} className="px-4 py-2 bg-white border border-red-300 text-red-700 text-sm hover:bg-red-50 inline-flex items-center gap-2"><Trash2 size={15} /> Cancel</button>}
              </div>
              <div className="flex items-center gap-2">
                <button disabled={!navIds?.firstId} onClick={() => navigateTo(navIds?.firstId)} className="px-3 py-2 bg-white border border-slate-300 text-xs disabled:opacity-40">First</button>
                <button disabled={!navIds?.prevId} onClick={() => navigateTo(navIds?.prevId)} className="px-3 py-2 bg-white border border-slate-300 text-xs disabled:opacity-40">Prev</button>
                <button disabled={!navIds?.nextId} onClick={() => navigateTo(navIds?.nextId)} className="px-3 py-2 bg-white border border-slate-300 text-xs disabled:opacity-40">Next</button>
                <button disabled={!navIds?.lastId} onClick={() => navigateTo(navIds?.lastId)} className="px-3 py-2 bg-white border border-slate-300 text-xs disabled:opacity-40">Last</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
