// ============================================================
//  products.js — localStorage backend
// ============================================================
const ProductService = (() => {
  const COL = Collections.PRODUCTS;

  function getAll()            { return DB.getAll(COL).sort((a,b)=>(a.name||'').localeCompare(b.name||'')); }
  function getById(id)         { return DB.getById(COL, id); }
  function getByBarcode(bc)    { return DB.getAll(COL).find(p=>p.barcode===bc)||null; }
  function getLowStock(t=10)   { return DB.getAll(COL).filter(p=>p.stock>0&&p.stock<=(p.threshold||t)); }
  function getOutOfStock()     { return DB.getAll(COL).filter(p=>p.stock===0); }

  function add(data)           { return DB.add(COL, data); }
  function update(id, data)    { DB.update(COL, id, data); }
  function remove(id)          { DB.remove(COL, id); }

  // Image stored as base64 dataURL directly on the product
  function uploadImage(dataUrl, productId) {
    DB.update(COL, productId, { img: dataUrl });
    return dataUrl;
  }

  // Subscribe shim — calls callback immediately and on storage events
  function subscribe(callback) {
    callback(getAll());
    const handler = (e) => { if(e.key && e.key.startsWith('rpos_products')) callback(getAll()); };
    window.addEventListener('storage', handler);
    // Also poll every 2s for same-tab updates
    const interval = setInterval(()=>callback(getAll()), 2000);
    return () => { window.removeEventListener('storage', handler); clearInterval(interval); };
  }

  function decrementStock(id, qty) {
    const p = getById(id);
    if (!p) throw new Error('Product not found');
    if ((p.stock||0) < qty) throw new Error('Insufficient stock: '+p.name);
    update(id, { stock: (p.stock||0) - qty });
  }

  return { getAll, getById, getByBarcode, getLowStock, getOutOfStock, add, update, remove, uploadImage, subscribe, decrementStock };
})();
