import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useCompany } from '../context/CompanyContext';
import { getDeliveryChallanById } from '../services/api';
import { WhatsAppShareButton } from '../components/WhatsAppShareModal';

const fmt3 = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toFixed(3) : '0.000';
};
const fmtDate = (d: any) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString('en-GB'); // DD/MM/YYYY
};
const fmtDateShort = (d: any) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yy = String(dt.getFullYear()).slice(-2);
  return `${dd}-${mm}-${yy}`;
};

export const DeliveryChallanPrintPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { activeCompany } = useCompany();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [challan, setChallan] = useState<any>(null);
  const [paper, setPaper] = useState<'A4' | 'A5'>('A4');

  useEffect(() => {
    (async () => {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        const data = await getDeliveryChallanById(id);
        setChallan(data);
      } catch (err: any) {
        setError(err?.response?.data?.error?.message || err.message || 'Failed to load delivery challan.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const items = challan?.items || [];

  const columns = useMemo(() => {
    const rowsPerColumn = Math.max(12, Math.ceil(items.length / 3));
    const col1 = items.slice(0, rowsPerColumn);
    const col2 = items.slice(rowsPerColumn, rowsPerColumn * 2);
    const col3 = items.slice(rowsPerColumn * 2, rowsPerColumn * 3);
    const pad = (arr: any[]) => {
      const out = [...arr];
      while (out.length < rowsPerColumn) out.push(null);
      return out;
    };
    return { rowsPerColumn, col1: pad(col1), col2: pad(col2), col3: pad(col3) };
  }, [items]);

  const colTotals = useMemo(() => {
    const sum = (arr: any[]) => arr.reduce((acc, it) => {
      if (!it) return acc;
      acc.count += 1;
      acc.weight += Number(it.netWeight || 0);
      acc.cops += Number(it.cops || 0);
      return acc;
    }, { count: 0, weight: 0, cops: 0 });
    return {
      c1: sum(columns.col1),
      c2: sum(columns.col2),
      c3: sum(columns.col3),
    };
  }, [columns]);

  const totals = useMemo(() => {
    return (items || []).reduce((acc: any, it: any) => {
      acc.count += 1;
      acc.weight += Number(it.netWeight || 0);
      acc.cops += Number(it.cops || 0);
      return acc;
    }, { count: 0, weight: 0, cops: 0 });
  }, [items]);

  if (loading) return <div className="p-6 text-sm">Loading print preview...</div>;
  if (error) return <div className="p-6 text-sm text-red-600">{error}</div>;
  if (!challan) return <div className="p-6 text-sm">Delivery challan not found.</div>;

  const company = challan.company || activeCompany;
  const party = challan.party;
  const companyAddress = [company?.address, company?.city, company?.state, company?.pincode].filter(Boolean).join(', ');
  const partyName = party?.partyName ? `M/S. ${party.partyName}` : '';
  const partyAddress = [party?.address, party?.city, party?.state].filter(Boolean).join(', ');
  const deliveryName = challan.brokerName || challan.broker?.brokerName || party?.partyName || '';
  const deliveryAddress = challan.deliveryAddress || partyAddress || party?.address || '';
  const quality = challan.qualityText || challan.yarnQuality?.qualityName || '';
  const grade = challan.gradeText || challan.yarnGrade?.gradeName || '';
  const hsn = party?.hsnCode || challan.hsnCode || '';
  const ewayBill = challan.ewayBillNumber || challan.ewayBill || '';

  const renderCell = (item: any, globalIndex: number) => {
    if (!item) {
      return (
        <>
          <td className="dc-td center"></td>
          <td className="dc-td"></td>
          <td className="dc-td right"></td>
          <td className="dc-td right"></td>
        </>
      );
    }
    return (
      <>
        <td className="dc-td center">{globalIndex}</td>
        <td className="dc-td">{item.cartonNumber || ''}</td>
        <td className="dc-td right">{fmt3(item.netWeight)}</td>
        <td className="dc-td right">{item.cops ?? ''}</td>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="no-print bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded" title="Back"><ArrowLeft size={16} /></button>
          <div>
            <div className="text-sm font-bold text-slate-800">Delivery Challan Print Preview</div>
            <div className="text-[11px] text-slate-500">Challan #{challan.challanNumber} | {fmtDate(challan.challanDate)}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select value={paper} onChange={(e) => setPaper(e.target.value as any)} className="px-2 py-1.5 border border-slate-300 text-xs bg-white">
            <option value="A4">A4 Portrait</option>
            <option value="A5">A5 Landscape</option>
          </select>
          <WhatsAppShareButton
            documentType="DELIVERY_CHALLAN"
            documentId={challan.id}
            documentNumber={challan.challanNumber}
            partyId={challan.partyId}
            partyName={party?.partyName || null}
            className="no-print px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded inline-flex items-center gap-2 hover:bg-emerald-700"
          />
          <button type="button" onClick={() => window.print()} className="px-3 py-1.5 bg-[#2f6f68] text-white text-xs font-semibold rounded inline-flex items-center gap-2 hover:bg-[#255a54]">
            <Printer size={14} /> Print / Save PDF
          </button>
        </div>
      </div>

      <div className="p-4 flex justify-center">
        <div className={`print-sheet bg-white text-black border border-black ${paper === 'A5' ? 'sheet-a5' : 'sheet-a4'}`}>
          {/* Header */}
          <div className="dc-header">
            <div className="dc-company-name">{company?.companyName || 'Company Name'}</div>
            <div className="dc-company-line">{companyAddress || 'Address'}</div>
            <div className="dc-company-line">CONTACT : {company?.phone || company?.mobile || ''} &nbsp;&nbsp; EMAIL : {company?.email || ''}</div>
            <div className="dc-company-gstpan">
              <span>GSTIN : {company?.gstin || ''}</span>
              <span>PAN NO : {company?.panNumber || company?.pan || ''}</span>
            </div>
          </div>

          {/* Vehicle / Title / Eway */}
          <div className="dc-top-strip">
            <div className="left">Vehicle No : {challan.vehicleNumber || ''}</div>
            <div className="center">Delivery Challan</div>
            <div className="right">EwayBill : {ewayBill}</div>
          </div>

          {/* Party / Delivery / Challan meta */}
          <div className="dc-meta-grid">
            <div className="dc-meta-col">
              <div className="dc-party-name">{partyName}</div>
              <div className="dc-meta-text">{partyAddress || party?.address || ''}</div>
              <div className="dc-meta-text" style={{ marginTop: 8 }}>GSTIN : {party?.gstin || challan.partyGstin || ''}</div>
            </div>
            <div className="dc-meta-col">
              <div className="dc-meta-text"><span className="dc-label">Del .</span> {deliveryName}</div>
              <div className="dc-meta-text">{deliveryAddress}</div>
              <div className="dc-meta-text" style={{ marginTop: 8 }}>GSTIN : {party?.gstin || challan.partyGstin || ''}</div>
            </div>
            <div className="dc-meta-col dc-meta-right">
              <div className="dc-meta-line"><span className="k">Challan No</span><span className="sep">:</span><span className="v">{challan.challanNumber || ''}</span></div>
              <div className="dc-meta-line"><span className="k">Date</span><span className="sep">:</span><span className="v">{fmtDateShort(challan.challanDate)}</span></div>
              <div className="dc-meta-line"><span className="k">Quality</span><span className="sep">:</span><span className="v">{quality}</span></div>
              <div className="dc-meta-line"><span className="k">Broker</span><span className="sep">:</span><span className="v">{challan.brokerName || challan.broker?.brokerName || ''}</span></div>
              <div className="dc-meta-line"><span className="k">D.O No</span><span className="sep">:</span><span className="v">{challan.doNumber || ''}</span></div>
              <div className="dc-meta-line"><span className="k">Order No</span><span className="sep">:</span><span className="v">{challan.orderNumber || ''}</span></div>
            </div>
          </div>

          {/* Lot / Grade / HSN */}
          <div className="dc-lot-strip">
            <div>Lot No : <strong>{challan.lotNumber || ''}</strong></div>
            <div>Grade : <strong>{grade}</strong></div>
            <div>HSN : <strong>{hsn}</strong></div>
          </div>

          {/* 3-column carton table */}
          <table className="dc-table">
            <thead>
              <tr>
                <th className="dc-th sr">Sr</th><th className="dc-th box">Box No</th><th className="dc-th wt">Weight</th><th className="dc-th cps">Cheese</th>
                <th className="dc-th sr">Sr</th><th className="dc-th box">Box No</th><th className="dc-th wt">Weight</th><th className="dc-th cps">Cheese</th>
                <th className="dc-th sr">Sr</th><th className="dc-th box">Box No</th><th className="dc-th wt">Weight</th><th className="dc-th cps last">Cheese</th>
              </tr>
            </thead>
            <tbody>
              {columns.col1.map((_, rowIdx) => {
                const a = columns.col1[rowIdx];
                const b = columns.col2[rowIdx];
                const c = columns.col3[rowIdx];
                const base = rowIdx + 1;
                const i1 = a ? base : 0;
                const i2 = b ? columns.rowsPerColumn + rowIdx + 1 : 0;
                const i3 = c ? (columns.rowsPerColumn * 2) + rowIdx + 1 : 0;
                return (
                  <tr key={rowIdx}>
                    {renderCell(a, i1)}
                    {renderCell(b, i2)}
                    {renderCell(c, i3)}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="dc-total-row">
                <td className="dc-td total-label" colSpan={2}>Total&nbsp;&nbsp;&nbsp;{colTotals.c1.count || 0}</td>
                <td className="dc-td right total-val">{fmt3(colTotals.c1.weight)}</td>
                <td className="dc-td right total-val"></td>

                <td className="dc-td total-label" colSpan={2} style={{ textAlign: 'center' }}>{colTotals.c2.count || 0}</td>
                <td className="dc-td right total-val">{fmt3(colTotals.c2.weight)}</td>
                <td className="dc-td right total-val"></td>

                <td className="dc-td total-label" colSpan={2} style={{ textAlign: 'center' }}>{colTotals.c3.count || 0}</td>
                <td className="dc-td right total-val">{fmt3(colTotals.c3.weight)}</td>
                <td className="dc-td right total-val"></td>
              </tr>
            </tfoot>
          </table>

          {/* Grand total */}
          <div className="dc-grand-total">
            <div>Total Cartn: <strong>{totals.count}</strong></div>
            <div className="center">Total Weight : <strong>{fmt3(totals.weight)}</strong></div>
            <div className="right">Total Cheese : <strong>{totals.cops}</strong></div>
          </div>

          {/* For company */}
          <div className="dc-for-company">For. {company?.companyName || ''}</div>

          {/* Signatures */}
          <div className="dc-sign-row">
            <div>Buyer's Sign.</div>
            <div>Checked By</div>
            <div>Authorise Signatory</div>
          </div>
        </div>
      </div>

      <style>{`
        .sheet-a4 { width: 210mm; min-height: 297mm; padding: 8mm; }
        .sheet-a5 { width: 297mm; min-height: 210mm; padding: 8mm; }
        .print-sheet { font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.2; color: #000; }
        .dc-header { border: 1px solid #000; border-bottom: none; text-align: center; padding: 4px 6px 2px; }
        .dc-company-name { font-size: 24px; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 2px; }
        .dc-company-line { font-size: 10px; margin: 1px 0; }
        .dc-company-gstpan { display: flex; justify-content: space-between; font-size: 11px; margin-top: 4px; padding: 0 4px; font-weight: 600; }
        .dc-top-strip { display: grid; grid-template-columns: 1fr 1.2fr 1fr; border: 1px solid #000; border-bottom: none; padding: 2px 6px; align-items: center; font-size: 11px; }
        .dc-top-strip .center { text-align: center; font-size: 22px; font-style: italic; font-weight: 500; }
        .dc-top-strip .right { text-align: right; }
        .dc-meta-grid { display: grid; grid-template-columns: 1.2fr 1fr 1fr; border: 1px solid #000; border-bottom: none; min-height: 95px; }
        .dc-meta-col { padding: 4px 6px; border-right: 1px solid #000; }
        .dc-meta-col:last-child { border-right: none; }
        .dc-party-name { font-weight: 700; font-size: 13px; margin-bottom: 4px; }
        .dc-meta-text { font-size: 10px; margin: 2px 0; white-space: pre-wrap; }
        .dc-meta-right { font-size: 10px; }
        .dc-meta-line { display: grid; grid-template-columns: 62px 8px 1fr; gap: 2px; margin: 1px 0; }
        .dc-meta-line .k { font-weight: 500; }
        .dc-meta-line .v { font-weight: 600; }
        .dc-lot-strip { display: grid; grid-template-columns: 1fr 1fr 1fr; border: 1px solid #000; border-bottom: none; padding: 3px 6px; font-size: 11px; }
        .dc-table { width: 100%; border-collapse: collapse; table-layout: fixed; border: 1px solid #000; border-top: none; }
        .dc-th, .dc-td { border-right: 1px solid #000; border-bottom: 1px solid #000; padding: 2px 3px; font-size: 10px; }
        .dc-th { font-weight: 700; text-align: center; }
        .dc-th.sr, .dc-td.sr { width: 4%; }
        .dc-th.box, .dc-td.box { width: 9%; }
        .dc-th.wt, .dc-td.wt { width: 10%; }
        .dc-th.cps, .dc-td.cps { width: 10.33%; }
        .dc-th.last, .dc-td:last-child { border-right: none; }
        .dc-td.center { text-align: center; }
        .dc-td.right { text-align: right; }
        .dc-total-row .dc-td { font-weight: 700; border-top: 1px solid #000; }
        .dc-grand-total { display: grid; grid-template-columns: 1fr 1fr 1fr; border: 1px solid #000; border-top: none; padding: 4px 6px; font-size: 12px; font-weight: 500; }
        .dc-grand-total .center { text-align: center; }
        .dc-grand-total .right { text-align: right; }
        .dc-for-company { border: 1px solid #000; border-top: none; padding: 10px 10px 24px; text-align: right; font-size: 13px; font-weight: 700; }
        .dc-sign-row { display: grid; grid-template-columns: 1fr 1fr 1fr; border: 1px solid #000; border-top: none; padding: 18px 10px 6px; font-size: 11px; font-weight: 600; }
        .dc-sign-row > div:nth-child(2) { text-align: center; }
        .dc-sign-row > div:nth-child(3) { text-align: right; }
        @media print {
          body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
          .print-sheet { border: none !important; margin: 0 !important; width: auto !important; min-height: auto !important; padding: 0 !important; }
          .sheet-a4, .sheet-a5 { width: auto; min-height: auto; padding: 0; }
          @page { size: A4 portrait; margin: 8mm; }
        }
      `}</style>
    </div>
  );
};
