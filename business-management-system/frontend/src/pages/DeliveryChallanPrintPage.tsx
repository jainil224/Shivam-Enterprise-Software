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

const fmtDateShort = (d: any) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yy = String(dt.getFullYear()).slice(-2);
  return `${dd}-${mm}-${yy}`;
};

const txt = (v: any) => (v === null || v === undefined ? '' : String(v)).trim();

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

  const items: any[] = challan?.items || [];

  const layout = useMemo(() => {
    const rowsPerBlock = Math.max(12, Math.ceil(items.length / 3));
    const blocks = [0, 1, 2].map((b) => {
      const start = b * rowsPerBlock;
      const slice = items.slice(start, start + rowsPerBlock);
      const padded = [...slice];
      while (padded.length < rowsPerBlock) padded.push(null);
      const totalCount = slice.length;
      const totalWeight = slice.reduce((sum, it: any) => sum + Number(it?.netWeight || 0), 0);
      return { padded, totalCount, totalWeight, start };
    });
    return { rowsPerBlock, blocks };
  }, [items]);

  const grand = useMemo(() => {
    return items.reduce((acc, it: any) => {
      acc.count += 1;
      acc.weight += Number(it?.netWeight || 0);
      acc.cops += Number(it?.cops || 0);
      return acc;
    }, { count: 0, weight: 0, cops: 0 });
  }, [items]);

  if (loading) return <div className="p-6 text-sm">Loading print preview...</div>;
  if (error) return <div className="p-6 text-sm text-red-600">{error}</div>;
  if (!challan) return <div className="p-6 text-sm">Delivery challan not found.</div>;

  const company = challan.company || activeCompany || {};
  const party = challan.party || {};
  const companyName = txt(company.companyName) || 'Company Name';
  const companyAddress = [company.address, company.city, company.state, company.pincode].map(txt).filter(Boolean).join(', ');
  const companyPhone = txt(company.phone || company.mobile);
  const companyEmail = txt(company.email);
  const companyGstin = txt(company.gstin);
  const companyPan = txt(company.panNumber || company.pan);

  const partyName = txt(party.partyName);
  const partyAddressLines = [party.address, party.city].map(txt).filter(Boolean);
  const partyState = txt(party.state);
  const partyGstin = txt(challan.partyGstin || party.gstin);

  const deliveryName = txt(challan.deliveryPartyName || challan.deliveryTo || party.partyName);
  const deliveryAddress = txt(challan.deliveryAddress);
  const deliveryAddressLines = deliveryAddress
    ? deliveryAddress.split(/\n|,\s*/).map((x: string) => x.trim()).filter(Boolean)
    : [party.address, party.city].map(txt).filter(Boolean);
  const deliveryState = partyState;
  const deliveryGstin = txt(challan.deliveryGstin || challan.partyGstin || party.gstin);

  const quality = txt(challan.qualityText || challan.yarnQuality?.qualityName);
  const broker = txt(challan.brokerName || challan.broker?.brokerName);
  const doNo = txt(challan.doNumber || challan.doNo);
  const orderNo = txt(challan.orderNumber || challan.orderNo);
  const ewayBill = txt(challan.ewayBillNumber || challan.ewayBill);
  const lotNo = txt(challan.lotNumber);
  const grade = txt(challan.gradeText || challan.yarnGrade?.gradeName);
  const hsn = txt(challan.hsnCode || challan.yarnQuality?.hsnCode || party.hsnCode || '54024700');

  const renderBlockRows = (blockIndex: number) => {
    const block = layout.blocks[blockIndex];
    return block.padded.map((item: any, i: number) => {
      const sr = item ? block.start + i + 1 : '';
      return (
        <div className="dc-row" key={`${blockIndex}-${i}`}>
          <div className="c sr">{sr}</div>
          <div className="c box">{item ? txt(item.cartonNumber) : ''}</div>
          <div className="c wt">{item ? fmt3(item.netWeight) : ''}</div>
          <div className="c cheese">{item ? (item.cops ?? '') : ''}</div>
        </div>
      );
    });
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="no-print bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded" title="Back"><ArrowLeft size={16} /></button>
          <div>
            <div className="text-sm font-bold text-slate-800">Delivery Challan Print Preview</div>
            <div className="text-[11px] text-slate-500">Challan #{challan.challanNumber} | {fmtDateShort(challan.challanDate)}</div>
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

      <div className="p-4 flex justify-center print-wrap">
        <div className={`dc-sheet ${paper === 'A5' ? 'sheet-a5' : 'sheet-a4'}`}>
          {/* 2. Company Header */}
          <div className="dc-company">
            <div className="dc-company-name">{companyName}</div>
            <div className="dc-company-line">{companyAddress}</div>
            <div className="dc-company-line">CONTACT :{companyPhone}  EMAIL :{companyEmail}</div>
            <div className="dc-company-gstpan">
              <span>GSTIN : {companyGstin}</span>
              <span>PAN NO : {companyPan}</span>
            </div>
          </div>

          {/* 3. Sub-header */}
          <div className="dc-subheader">
            <div className="left"><span className="lbl">Vehicle No :</span> {txt(challan.vehicleNumber)}</div>
            <div className="center">Delivery Challan</div>
            <div className="right"><span className="lbl">EwayBill :</span> {ewayBill}</div>
          </div>

          {/* 4. Party / Delivery / Challan meta */}
          <div className="dc-meta">
            <div className="dc-meta-col col1">
              <div className="top">
                <div className="party-name">{partyName}</div>
                <div className="addr">
                  {partyAddressLines.map((line, idx) => <div key={idx}>{line}</div>)}
                </div>
              </div>
              <div className="bottom">
                {partyState ? <div className="state">{partyState.toUpperCase()}</div> : <div className="state">&nbsp;</div>}
                <div className="gstin">GSTIN : {partyGstin}</div>
              </div>
            </div>

            <div className="dc-meta-col col2">
              <div className="top">
                <div className="party-name">Del .{deliveryName}</div>
                <div className="addr">
                  {deliveryAddressLines.map((line, idx) => <div key={idx}>{line}</div>)}
                </div>
              </div>
              <div className="bottom">
                {deliveryState ? <div className="state">{deliveryState.toUpperCase()}</div> : <div className="state">&nbsp;</div>}
                <div className="gstin">GSTIN : {deliveryGstin}</div>
              </div>
            </div>

            <div className="dc-meta-col col3">
              <div className="meta-row"><span className="k">Challan No</span><span className="sep">:</span><span className="v bold">{txt(challan.challanNumber)}</span></div>
              <div className="meta-row"><span className="k">Date</span><span className="sep">:</span><span className="v">{fmtDateShort(challan.challanDate)}</span></div>
              <div className="meta-row"><span className="k">Quality</span><span className="sep">:</span><span className="v">{quality}</span></div>
              <div className="meta-row"><span className="k">Broker</span><span className="sep">:</span><span className="v">{broker}</span></div>
              <div className="meta-row"><span className="k">D.O No</span><span className="sep">:</span><span className="v">{doNo}</span></div>
              <div className="meta-row"><span className="k">Order No</span><span className="sep">:</span><span className="v">{orderNo}</span></div>
            </div>
          </div>

          {/* 5. Lot / Grade / HSN */}
          <div className="dc-lot">
            <div>Lot No : {lotNo}</div>
            <div className="center">Grade : {grade}</div>
            <div className="right">HSN : {hsn}</div>
          </div>

          {/* 6. Carton table (3 blocks, only 2 vertical dividers) */}
          <div className="dc-carton-header">
            <div className="block">
              <div className="h sr">Sr</div><div className="h box">Box No</div><div className="h wt">Weight</div><div className="h cheese">Cheese</div>
            </div>
            <div className="block divider">
              <div className="h sr">Sr</div><div className="h box">Box No</div><div className="h wt">Weight</div><div className="h cheese">Cheese</div>
            </div>
            <div className="block divider">
              <div className="h sr">Sr</div><div className="h box">Box No</div><div className="h wt">Weight</div><div className="h cheese">Cheese</div>
            </div>
          </div>

          <div className="dc-carton-body">
            <div className="block">{renderBlockRows(0)}</div>
            <div className="block divider">{renderBlockRows(1)}</div>
            <div className="block divider">{renderBlockRows(2)}</div>
          </div>

          {/* 7. Per-column total row */}
          <div className="dc-col-total">
            <div className="block">
              <div className="c sr">Total</div>
              <div className="c box">{layout.blocks[0].totalCount || 0}</div>
              <div className="c wt">{fmt3(layout.blocks[0].totalWeight)}</div>
              <div className="c cheese"></div>
            </div>
            <div className="block divider">
              <div className="c sr"></div>
              <div className="c box">{layout.blocks[1].totalCount || 0}</div>
              <div className="c wt">{fmt3(layout.blocks[1].totalWeight)}</div>
              <div className="c cheese"></div>
            </div>
            <div className="block divider">
              <div className="c sr"></div>
              <div className="c box">{layout.blocks[2].totalCount || 0}</div>
              <div className="c wt">{fmt3(layout.blocks[2].totalWeight)}</div>
              <div className="c cheese"></div>
            </div>
          </div>

          {/* 8. Grand total & footer (single open box) */}
          <div className="dc-footer">
            <div className="dc-grand">
              <div className="left">Total Cartn:  <strong>{grand.count}</strong></div>
              <div className="center">Total Weight : <strong>{fmt3(grand.weight)}</strong></div>
              <div className="right">Total Cheese : <strong>{grand.cops}</strong></div>
            </div>
            <div className="dc-for">For. {companyName}</div>
            <div className="dc-sign-space"></div>
            <div className="dc-sign">
              <div className="left">Buyer's Sign.</div>
              <div className="center">Checked By</div>
              <div className="right">Authorise Signatory</div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .dc-sheet {
          width: 100%;
          max-width: 900px;
          background: #fff;
          color: #000;
          border: 1px solid #000;
          font-family: Arial, Helvetica, sans-serif;
          font-size: 10.5px;
          line-height: 1.2;
          box-sizing: border-box;
        }
        .sheet-a4 { min-height: 0; }
        .sheet-a5 { min-height: 0; }

        .dc-company { padding: 6px 8px 4px; border-bottom: 1px solid #000; text-align: center; }
        .dc-company-name { font-size: 20px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.2px; margin-bottom: 2px; }
        .dc-company-line { font-size: 10.5px; margin: 1px 0; }
        .dc-company-gstpan { display: flex; justify-content: space-between; gap: 12px; margin-top: 4px; font-size: 10.5px; font-weight: 500; }

        .dc-subheader { display: grid; grid-template-columns: 1fr 1fr 1fr; align-items: center; padding: 3px 8px; border-bottom: 1px solid #000; min-height: 22px; }
        .dc-subheader .lbl { font-weight: 700; }
        .dc-subheader .left { font-size: 10.5px; }
        .dc-subheader .center { text-align: center; font-size: 12px; font-weight: 700; font-style: italic; }
        .dc-subheader .right { text-align: left; padding-left: 10px; font-size: 10.5px; }

        .dc-meta { display: grid; grid-template-columns: 36% 36% 28%; border-bottom: 1px solid #000; min-height: 118px; }
        .dc-meta-col { padding: 5px 8px; box-sizing: border-box; }
        .dc-meta-col.col1, .dc-meta-col.col2 { border-right: 1px solid #000; display: flex; flex-direction: column; justify-content: space-between; }
        .dc-meta-col.col3 { padding: 5px 6px 5px 8px; }
        .party-name { font-size: 11.5px; font-weight: 600; text-transform: uppercase; margin-bottom: 3px; }
        .addr { font-size: 10px; line-height: 1.25; min-height: 30px; }
        .state { font-size: 10px; text-transform: uppercase; margin-bottom: 2px; min-height: 12px; }
        .gstin { font-size: 10.5px; }
        .meta-row { display: grid; grid-template-columns: 62px 10px 1fr; gap: 0; font-size: 10.5px; line-height: 1.35; align-items: start; }
        .meta-row .k { white-space: nowrap; }
        .meta-row .sep { text-align: center; }
        .meta-row .v { min-width: 0; word-break: break-word; }
        .meta-row .v.bold { font-weight: 700; }

        .dc-lot { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; padding: 4px 8px; border-bottom: 1px solid #000; font-size: 11px; font-weight: 700; }
        .dc-lot .center { text-align: center; }
        .dc-lot .right { text-align: right; }

        .dc-carton-header, .dc-carton-body .dc-row-wrap, .dc-col-total { display: grid; grid-template-columns: 1fr 1fr 1fr; }
        .dc-carton-header { border-bottom: 1px solid #000; font-size: 10.5px; font-weight: 700; }
        .dc-carton-header .block, .dc-col-total .block { display: grid; grid-template-columns: 12% 26% 34% 28%; align-items: center; min-height: 20px; }
        .dc-carton-header .h { padding: 2px 4px; }
        .dc-carton-header .h.sr { padding-left: 6px; }
        .dc-carton-header .h.box { text-align: left; padding-left: 10px; }
        .dc-carton-header .h.wt { text-align: right; padding-right: 10px; }
        .dc-carton-header .h.cheese { text-align: right; padding-right: 10px; }
        .dc-carton-header .divider, .dc-carton-body .divider, .dc-col-total .divider { border-left: 1px solid #000; }

        .dc-carton-body { display: grid; grid-template-columns: 1fr 1fr 1fr; min-height: 210px; }
        .dc-carton-body .block { padding: 2px 0; }
        .dc-row { display: grid; grid-template-columns: 12% 26% 34% 28%; align-items: center; min-height: 17px; font-size: 10.5px; }
        .dc-row .c { padding: 0 4px; }
        .dc-row .c.sr { padding-left: 6px; text-align: left; }
        .dc-row .c.box { text-align: right; padding-right: 12px; }
        .dc-row .c.wt { text-align: right; padding-right: 10px; }
        .dc-row .c.cheese { text-align: right; padding-right: 12px; }

        .dc-col-total { border-top: 1px solid #000; border-bottom: 1px solid #000; font-size: 10.5px; font-weight: 700; min-height: 22px; }
        .dc-col-total .c { padding: 2px 4px; }
        .dc-col-total .c.sr { padding-left: 6px; text-align: left; }
        .dc-col-total .c.box { text-align: right; padding-right: 12px; }
        .dc-col-total .c.wt { text-align: right; padding-right: 10px; }
        .dc-col-total .c.cheese { text-align: right; padding-right: 12px; }

        .dc-footer { padding: 4px 8px 3px; }
        .dc-grand { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; font-size: 11px; font-weight: 400; align-items: start; }
        .dc-grand strong { font-weight: 700; }
        .dc-grand .center { text-align: center; }
        .dc-grand .right { text-align: right; }
        .dc-for { margin-top: 2px; text-align: right; font-size: 10px; font-weight: 700; padding-right: 2px; }
        .dc-sign-space { height: 38px; }
        .dc-sign { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; font-size: 10.5px; }
        .dc-sign .center { text-align: center; }
        .dc-sign .right { text-align: right; }

        @media print {
          body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
          .print-wrap { padding: 0 !important; margin: 0 !important; display: block !important; }
          .dc-sheet { max-width: none !important; width: 100% !important; border: 1px solid #000 !important; margin: 0 !important; }
          @page { size: A5 landscape; margin: 6mm; }
        }
      `}</style>
    </div>
  );
};
