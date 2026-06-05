// ============================================================
//  customers.js — localStorage backend
// ============================================================
const CustomerService = (() => {
  const COL = Collections.CUSTOMERS;

  function getAll()     { return DB.getAll(COL).sort((a,b)=>(a.name||'').localeCompare(b.name||'')); }
  function getById(id)  { return DB.getById(COL,id); }
  function add(data)    { return DB.add(COL,{...data,totalSpent:0,totalOrders:0,lastVisit:null}); }
  function update(id,d) { DB.update(COL,id,d); }
  function remove(id)   { DB.remove(COL,id); }

  function search(q) {
    const ql=q.toLowerCase();
    return getAll().filter(c=>(c.name||'').toLowerCase().includes(ql)||(c.phone||'').includes(ql)||(c.email||'').toLowerCase().includes(ql));
  }

  function subscribe(callback) {
    callback(getAll());
    const iv=setInterval(()=>callback(getAll()),2000);
    return ()=>clearInterval(iv);
  }

  return { getAll, getById, add, update, remove, search, subscribe };
})();
