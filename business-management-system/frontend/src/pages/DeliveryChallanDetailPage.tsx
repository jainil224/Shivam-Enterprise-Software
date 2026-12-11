import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Printer } from 'lucide-react';
import { getDeliveryChallanById } from '../services/api';

const fmtDate = (d: any) => d ? new Date(d).toLocaleDateString('en-IN') : '-';
const fmt3 = (v: any) => Number(v || 0).toFixed(3);

export const DeliveryChallanDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [record, setRecord] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try { if (id) setRecord(await getDeliveryChallanById(id)); }
      catch (err: any) { setError(err?.response?.data?.error?.message || err.message || 'Failed to load delivery challan.'); }
    })();
  }, [id]);

  if (error) return <div className="p-6 text-sm text-red-600">{error}</div>;
  if (!record) return <div className="p-6 text-sm text-slate-600">Loading...</div>;

  return (
    <div className="min-h-screen bg-[#eef3f2] text-slate-800">
      <div className="bg-[#2f6f68] text-white px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/manufacturing/delivery-challan/records')} className="p-1 hover:bg-white/10 rounded"><ArrowLeft size={16} /></button>
          <div>
            <div className="text-sm font-bold">Delivery Challan #{record.challanNumber}</div>
            <div className="text-[11px] opacity-90">{record.deliveryChallanBook?.bookName || ''} | {fmtDate(record.challanDate)}</div>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate(`/manufacturing/delivery-challan/entry?edit=${record.id}&bookId=${record.deliveryChallanBookId}`)} className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded text-xs inline-flex items-center gap-1"><Pencil size={13} />Edit</button>
          <button onClick={() => navigate(`/manufacturing/delivery-challan/records/${record.id}/print`)} className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded text-xs inline-flex items-center gap-1"><Printer size={13} />Print</button>
        </div>
      </div>
      <div className="p-4 space-y-4">
        {record.status === 'CANCELLED' && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">Cancelled. Reason: {record.cancellationReason || '-'}</div>}
        <div className="bg-white border border-slate-300 p-4 grid grid-cols-4 gap-3 text-xs">
          <div><div className="text-slate-500">Party</div><div className="font-semibold">{record.party?.partyName || '-'}</div></div>
          <div><div className="text-slate-500">Quality</div><div className="font-semibold">{record.qualityText || record.yarnQuality?.qualityName || '-'}</div></div>
          <div><div className="text-slate-500">Grade</div><div className="font-semibold">{record.gradeText || record.yarnGrade?.gradeName || '-'}</div></div>
          <div><div className="text-slate-500">Lot No</div><div className="font-semibold">{record.lotNumber || '-'}</div></div>
          <div><div className="text-slate-500">Source Production Challan</div><div className="font-semibold">{record.sourceProductionReceive?.challanNumber || '-'}</div></div>
          <div><div className="text-slate-500">Vehicle</div><div className="font-semibold">{record.vehicleNumber || '-'}</div></div>
          <div><div className="text-slate-500">LR No</div><div className="font-semibold">{record.lrNumber || '-'}</div></div>
          <div><div className="text-slate-500">Broker</div><div className="font-semibold">{record.brokerName || record.broker?.brokerName || '-'}</div></div>
          <div className="col-span-4"><div className="text-slate-500">Delivery Address</div><div className="font-semibold">{record.deliveryAddress || record.party?.address || '-'}</div></div>
        </div>

        <div className="bg-white border border-slate-300 overflow-auto">
          <table className="w-full text-xs min-w-[900px]">
            <thead className="bg-[#dbe7e4]">
              <tr>
                <th className="px-2 py-2 border-b text-left">Sr</th>
                <th className="px-2 py-2 border-b text-left">Carton No</th>
                <th className="px-2 py-2 border-b text-right">Carton Wgt</th>
                <th className="px-2 py-2 border-b text-right">Cops</th>
                <th className="px-2 py-2 border-b text-right">Gross</th>
                <th className="px-2 py-2 border-b text-right">Cops Wgt</th>
                <th className="px-2 py-2 border-b text-right">Tare</th>
                <th className="px-2 py-2 border-b text-right">Net</th>
                <th className="px-2 py-2 border-b text-left">Lot</th>
                <th className="px-2 py-2 border-b text-left">Grade</th>
              </tr>
            </thead>
            <tbody>
              {(record.items || []).map((item: any, idx: number) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="px-2 py-1.5">{idx + 1}</td>
                  <td className="px-2 py-1.5">{item.cartonNumber}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmt3(item.cartonWeight)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{item.cops}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmt3(item.grossWeight)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmt3(item.copsWeight)}</td>
                  <td className="px-2 py-1.5 text-right font-mono">{fmt3(item.tareWeight)}</td>
                  <td className="px-2 py-1.5 text-right font-mono font-semibold">{fmt3(item.netWeight)}</td>
                  <td className="px-2 py-1.5">{item.lotNumber || ''}</td>
                  <td className="px-2 py-1.5">{item.grade || ''}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold">
                <td className="px-2 py-2" colSpan={3}>Totals</td>
                <td className="px-2 py-2 text-right font-mono">{record.totalCops}</td>
                <td className="px-2 py-2 text-right font-mono">{fmt3(record.totalGrossWeight)}</td>
                <td className="px-2 py-2"></td>
                <td className="px-2 py-2"></td>
                <td className="px-2 py-2 text-right font-mono">{fmt3(record.totalNetWeight)}</td>
                <td className="px-2 py-2" colSpan={2}>Cartons: {record.totalCartons}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
