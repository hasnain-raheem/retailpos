// ============================================================
//  sales.js — localStorage backend
// ============================================================
const SalesService = (() => {
  const COL = Collections.SALES;

  function completeSale(cart, paymentMethod, cashierRole, discount=0, customerId=null) {
    const subtotal   = cart.reduce((s,i)=>s+i.price*i.qty, 0);
    const tax        = Math.round(subtotal * (DB.getSetting('gst',17)/100));
    const discountAmt= Math.round(subtotal*(discount/100));
    const total      = subtotal + tax - discountAmt;
    const orderCount = DB.getSetting('orderCount',1000) + 1;
    DB.setSetting('orderCount', orderCount);
    const orderRef   = '#' + String(orderCount).padStart(4,'0');

    // Decrement stock
    cart.forEach(item => ProductService.decrementStock(item.id, item.qty));

    // Record sale
    const saleId = DB.add(COL, {
      orderRef, items: cart.map(i=>({productId:i.id,name:i.name,price:i.price,qty:i.qty,subtotal:i.price*i.qty,img:i.img||null})),
      subtotal, tax, discount:discountAmt, discountPct:discount, total,
      paymentMethod, cashierRole, customerId: customerId||null,
    });

    // Update customer totals
    if (customerId) {
      const c = DB.getById(Collections.CUSTOMERS, customerId);
      if (c) DB.update(Collections.CUSTOMERS, customerId, {
        totalSpent:  (c.totalSpent||0)+total,
        totalOrders: (c.totalOrders||0)+1,
        lastVisit:   new Date().toISOString(),
      });
    }

    return { saleId, orderRef, total, subtotal, tax, discountAmt };
  }

  function getAll()   { return DB.getAll(COL).sort((a,b)=>b.createdAt?.localeCompare(a.createdAt||'')||0); }
  function getById(id){ return DB.getById(COL,id); }

  function getByRange(from, to) {
    return getAll().filter(s=>{
      const d=new Date(s.createdAt);return d>=from&&d<=to;
    });
  }

  function getToday() {
    const s=new Date();s.setHours(0,0,0,0);
    const e=new Date();e.setHours(23,59,59,999);
    return getByRange(s,e);
  }

  function subscribeToday(callback) {
    callback(getToday());
    const iv=setInterval(()=>callback(getToday()),3000);
    return ()=>clearInterval(iv);
  }

  function computeStats(sales) {
    const revenue  = sales.reduce((s,x)=>s+(x.total||0),0);
    const orders   = sales.length;
    const avgOrder = orders ? Math.round(revenue/orders) : 0;
    const itemsSold= sales.reduce((s,x)=>s+x.items.reduce((a,i)=>a+i.qty,0),0);
    const itemMap  = {};
    sales.forEach(s=>s.items.forEach(i=>{
      if(!itemMap[i.name])itemMap[i.name]={name:i.name,qty:0,revenue:0};
      itemMap[i.name].qty+=i.qty; itemMap[i.name].revenue+=i.subtotal;
    }));
    const topItems = Object.values(itemMap).sort((a,b)=>b.revenue-a.revenue).slice(0,5);
    const payMap={};
    sales.forEach(s=>{payMap[s.paymentMethod]=(payMap[s.paymentMethod]||0)+s.total;});
    return {revenue,orders,avgOrder,itemsSold,topItems,payMap};
  }

  async function getWeekly() {
    const days=[];
    for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);d.setHours(0,0,0,0);const e=new Date(d);e.setHours(23,59,59,999);days.push({label:d.toLocaleDateString('en-PK',{weekday:'short'}),from:d,to:e});}
    return days.map(d=>{const sales=getByRange(d.from,d.to);return{label:d.label,revenue:sales.reduce((s,x)=>s+(x.total||0),0),orders:sales.length};});
  }

  async function getMonthly(year) {
    const months=[];
    for(let m=0;m<12;m++){const from=new Date(year,m,1);const to=new Date(year,m+1,0,23,59,59);months.push({label:from.toLocaleDateString('en-PK',{month:'short'}),from,to});}
    return months.map(m=>{const sales=getByRange(m.from,m.to);return{label:m.label,revenue:sales.reduce((s,x)=>s+(x.total||0),0),orders:sales.length};});
  }

  return { completeSale, getAll, getById, getByRange, getToday, subscribeToday, computeStats, getWeekly, getMonthly };
})();
