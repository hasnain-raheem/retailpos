// ============================================================
//  reports.js — PDF Export & Receipt Printing
//  Uses jsPDF (loaded via CDN in HTML)
// ============================================================

const Reports = (() => {
  const fmt = n => 'PKR ' + Math.round(n).toLocaleString();
  const STORE_NAME = 'RetailPOS General Store';
  const STORE_ADDR = 'Karachi, Pakistan';
  const STORE_NTN  = 'NTN: 1234567-8';

  // ── Thermal Receipt (print dialog) ────────────────────────
  function printReceipt(sale) {
    const w = window.open('', '_blank', 'width=320,height=600');
    const items = sale.items.map(i =>
      `<tr>
         <td>${i.name}</td>
         <td style="text-align:center">${i.qty}</td>
         <td style="text-align:right">${fmt(i.price)}</td>
         <td style="text-align:right">${fmt(i.subtotal)}</td>
       </tr>`
    ).join('');
    const ts = sale.createdAt?.toDate ? sale.createdAt.toDate() : new Date();
    w.document.write(`
      <!DOCTYPE html><html><head>
      <meta charset="UTF-8">
      <title>Receipt</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box}
        body{font-family:'Courier New',monospace;font-size:12px;width:300px;padding:12px;background:#fff;color:#000}
        .center{text-align:center} .bold{font-weight:700} .sep{border:none;border-top:1px dashed #000;margin:8px 0}
        table{width:100%;border-collapse:collapse} td{padding:2px 0}
        .total-row td{font-weight:700;border-top:1px dashed #000;padding-top:4px;font-size:13px}
      </style>
      </head><body>
      <div class="center bold" style="font-size:15px">${STORE_NAME}</div>
      <div class="center">${STORE_ADDR}</div>
      <div class="center">${STORE_NTN}</div>
      <hr class="sep">
      <div>Order: ${sale.orderRef || '—'}</div>
      <div>Date : ${ts.toLocaleString('en-PK')}</div>
      <div>Pay  : ${sale.paymentMethod}</div>
      <div>By   : ${sale.cashierName || 'Cashier'}</div>
      <hr class="sep">
      <table>
        <thead><tr><td><b>Item</b></td><td style="text-align:center"><b>Qty</b></td><td style="text-align:right"><b>Rate</b></td><td style="text-align:right"><b>Amt</b></td></tr></thead>
        <tbody>${items}</tbody>
      </table>
      <hr class="sep">
      <table>
        <tr><td>Subtotal</td><td style="text-align:right">${fmt(sale.subtotal)}</td></tr>
        <tr><td>GST 17%</td><td style="text-align:right">${fmt(sale.tax)}</td></tr>
        ${sale.discount > 0 ? `<tr><td>Discount</td><td style="text-align:right">-${fmt(sale.discount)}</td></tr>` : ''}
        <tr class="total-row"><td>TOTAL</td><td style="text-align:right">${fmt(sale.total)}</td></tr>
      </table>
      <hr class="sep">
      <div class="center" style="margin-top:8px">Thank you for shopping!</div>
      <div class="center">Please come again</div>
      <div class="center" style="margin-top:6px;font-size:10px">Powered by RetailPOS</div>
      </body></html>`);
    w.document.close();
    setTimeout(() => { w.print(); w.close(); }, 400);
  }

  // ── Daily Sales PDF ────────────────────────────────────────
  async function exportDailyPDF(sales, date) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const stats = SalesService.computeStats(sales);
    const dateStr = date.toLocaleDateString('en-PK', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

    // Header
    _header(doc, 'Daily Sales Report', dateStr);

    // Summary cards
    let y = 52;
    doc.setFontSize(11); doc.setFont(undefined,'bold');
    doc.text('Summary', 14, y); y += 6;
    doc.setFont(undefined,'normal'); doc.setFontSize(10);
    const cards = [
      ['Total Revenue', fmt(stats.revenue)],
      ['Total Orders',  String(stats.orders)],
      ['Avg Order',     fmt(stats.avgOrder)],
      ['Items Sold',    String(stats.itemsSold)],
    ];
    cards.forEach(([label, val], i) => {
      const x = 14 + (i % 2) * 95;
      if (i % 2 === 0 && i > 0) y += 18;
      doc.setFillColor(240, 250, 248); doc.roundedRect(x, y, 88, 14, 2, 2, 'F');
      doc.setFont(undefined,'bold'); doc.text(val, x+6, y+9);
      doc.setFont(undefined,'normal'); doc.setFontSize(8); doc.setTextColor(100);
      doc.text(label, x+6, y+13.5);
      doc.setFontSize(10); doc.setTextColor(0);
    });
    y += 26;

    // Transactions table
    doc.setFont(undefined,'bold'); doc.setFontSize(11);
    doc.text('Transactions', 14, y); y += 6;
    const headers = [['Order #','Time','Items','Payment','Total']];
    const rows = sales.map(s => {
      const t = s.createdAt?.toDate ? s.createdAt.toDate() : new Date();
      return [
        s.orderRef || '—',
        t.toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'}),
        String(s.items.reduce((a,i)=>a+i.qty,0)),
        s.paymentMethod,
        fmt(s.total),
      ];
    });
    doc.autoTable({
      startY: y, head: headers, body: rows,
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [15,157,138], textColor:255, fontStyle:'bold' },
      alternateRowStyles: { fillColor: [245, 252, 251] },
      margin: { left: 14, right: 14 },
    });
    y = doc.lastAutoTable.finalY + 10;

    // Top items
    if (stats.topItems.length) {
      doc.setFont(undefined,'bold'); doc.setFontSize(11);
      doc.text('Top Selling Items', 14, y); y += 6;
      doc.autoTable({
        startY: y,
        head: [['Item','Qty Sold','Revenue']],
        body: stats.topItems.map(i => [i.name, String(i.qty), fmt(i.revenue)]),
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [15,157,138], textColor:255 },
        margin: { left: 14, right: 14 },
      });
    }

    _footer(doc);
    doc.save(`RetailPOS_Daily_${_dateSlug(date)}.pdf`);
  }

  // ── Monthly Sales PDF ──────────────────────────────────────
  async function exportMonthlyPDF(monthlyData, year) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    _header(doc, 'Monthly Sales Report', `Year ${year}`);

    let y = 52;
    const totalRevenue = monthlyData.reduce((s,m) => s+m.revenue, 0);
    const totalOrders  = monthlyData.reduce((s,m) => s+m.orders, 0);

    doc.setFontSize(10); doc.setFont(undefined,'normal');
    doc.setFillColor(240,250,248); doc.roundedRect(14, y, 88, 14, 2, 2, 'F');
    doc.setFont(undefined,'bold'); doc.text(fmt(totalRevenue), 20, y+9);
    doc.setFont(undefined,'normal'); doc.setFontSize(8); doc.setTextColor(100);
    doc.text('Annual Revenue', 20, y+13.5);
    doc.setFillColor(240,250,248); doc.roundedRect(109, y, 88, 14, 2, 2, 'F');
    doc.setFont(undefined,'bold'); doc.setFontSize(10); doc.setTextColor(0);
    doc.text(String(totalOrders), 115, y+9);
    doc.setFont(undefined,'normal'); doc.setFontSize(8); doc.setTextColor(100);
    doc.text('Total Orders', 115, y+13.5);
    doc.setTextColor(0); y += 26;

    doc.setFont(undefined,'bold'); doc.setFontSize(11);
    doc.text('Monthly Breakdown', 14, y); y += 6;
    doc.autoTable({
      startY: y,
      head: [['Month','Revenue (PKR)','Orders','Avg Order (PKR)']],
      body: monthlyData.map(m => [
        m.label,
        fmt(m.revenue),
        String(m.orders),
        m.orders ? fmt(Math.round(m.revenue/m.orders)) : '—',
      ]),
      styles: { fontSize:9, cellPadding:3 },
      headStyles: { fillColor:[15,157,138], textColor:255, fontStyle:'bold' },
      alternateRowStyles: { fillColor:[245,252,251] },
      margin: { left:14, right:14 },
    });

    _footer(doc);
    doc.save(`RetailPOS_Monthly_${year}.pdf`);
  }

  // ── Inventory PDF ──────────────────────────────────────────
  function exportInventoryPDF(products) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    _header(doc, 'Inventory Report', new Date().toLocaleDateString('en-PK'));

    doc.autoTable({
      startY: 48,
      head: [['SKU','Item Name','Category','Price (PKR)','Stock','Status']],
      body: products.map(p => [
        p.sku || '—',
        p.name,
        p.cat,
        fmt(p.price),
        String(p.stock),
        p.stock === 0 ? 'Out of Stock' : p.stock < 10 ? 'Low Stock' : 'In Stock',
      ]),
      styles: { fontSize:9, cellPadding:3 },
      headStyles: { fillColor:[15,157,138], textColor:255, fontStyle:'bold' },
      alternateRowStyles: { fillColor:[245,252,251] },
      didParseCell: (d) => {
        if (d.section === 'body' && d.column.index === 5) {
          const v = d.cell.raw;
          d.cell.styles.textColor = v === 'Out of Stock' ? [180,0,0] : v === 'Low Stock' ? [186,117,23] : [59,109,17];
          d.cell.styles.fontStyle = 'bold';
        }
      },
      margin: { left:14, right:14 },
    });

    _footer(doc);
    doc.save(`RetailPOS_Inventory_${_dateSlug(new Date())}.pdf`);
  }

  // ── CSV Export ─────────────────────────────────────────────
  function exportSalesCSV(sales) {
    const rows = [
      ['Order #','Date','Items','Payment','Subtotal','Tax','Discount','Total'],
      ...sales.map(s => {
        const t = s.createdAt?.toDate ? s.createdAt.toDate() : new Date();
        return [
          s.orderRef || '—',
          t.toLocaleString('en-PK'),
          s.items.reduce((a,i)=>a+i.qty,0),
          s.paymentMethod,
          s.subtotal,
          s.tax,
          s.discount || 0,
          s.total,
        ];
      })
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    _download(csv, `RetailPOS_Sales_${_dateSlug(new Date())}.csv`, 'text/csv');
  }

  // ── Helpers ────────────────────────────────────────────────
  function _header(doc, title, subtitle) {
    doc.setFillColor(26,26,46);
    doc.rect(0, 0, doc.internal.pageSize.width, 38, 'F');
    doc.setTextColor(255,255,255);
    doc.setFont(undefined,'bold'); doc.setFontSize(16);
    doc.text(STORE_NAME, 14, 16);
    doc.setFont(undefined,'normal'); doc.setFontSize(9); doc.setTextColor(200,220,218);
    doc.text(STORE_ADDR + '  |  ' + STORE_NTN, 14, 23);
    doc.setFont(undefined,'bold'); doc.setFontSize(13); doc.setTextColor(255,255,255);
    doc.text(title, 14, 33);
    doc.setFont(undefined,'normal'); doc.setFontSize(9); doc.setTextColor(180,220,218);
    doc.text(subtitle, doc.internal.pageSize.width - 14, 33, { align:'right' });
    doc.setTextColor(0);
  }

  function _footer(doc) {
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      const h = doc.internal.pageSize.height;
      doc.setFontSize(8); doc.setTextColor(150);
      doc.text('Generated by RetailPOS  ·  ' + new Date().toLocaleString('en-PK'), 14, h-8);
      doc.text(`Page ${i} of ${pageCount}`, doc.internal.pageSize.width - 14, h-8, { align:'right' });
      doc.setTextColor(0);
    }
  }

  function _dateSlug(d) {
    return d.toISOString().slice(0,10);
  }

  function _download(content, filename, mimeType) {
    const a = document.createElement('a');
    a.href = 'data:' + mimeType + ';charset=utf-8,' + encodeURIComponent(content);
    a.download = filename;
    a.click();
  }

  return { printReceipt, exportDailyPDF, exportMonthlyPDF, exportInventoryPDF, exportSalesCSV };
})();
