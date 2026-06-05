// ============================================================
//  db.js — localStorage Database (replaces Firebase)
//  Drop-in compatible with the rest of the codebase
// ============================================================

// ── Stub out Firebase globals so pages don't break ─────────
const auth    = { onAuthStateChanged: () => {} };
const storage = {};

const Collections = {
  PRODUCTS:  'products',
  SALES:     'sales',
  CUSTOMERS: 'customers',
  USERS:     'users',
  SETTINGS:  'settings',
};

const Roles = { ADMIN:'admin', MANAGER:'manager', CASHIER:'cashier' };
const Permissions = {
  admin:   ['pos','inventory','reports','customers','settings','users'],
  manager: ['pos','inventory','reports','customers'],
  cashier: ['pos'],
};

// ── Tiny localStorage DB ────────────────────────────────────
const DB = {
  _get(col)        { try{ return JSON.parse(localStorage.getItem('rpos_'+col)||'[]'); }catch(e){return[];} },
  _set(col, data)  { localStorage.setItem('rpos_'+col, JSON.stringify(data)); },
  _obj(key)        { try{ return JSON.parse(localStorage.getItem('rpos_'+key)||'{}'); }catch(e){return{};} },
  _setObj(key,val) { localStorage.setItem('rpos_'+key, JSON.stringify(val)); },

  getAll(col)   { return this._get(col); },
  getById(col, id) { return this._get(col).find(r=>r.id===id)||null; },

  add(col, data) {
    const rows = this._get(col);
    const id   = Date.now().toString(36) + Math.random().toString(36).slice(2,6);
    const row  = { ...data, id, createdAt: new Date().toISOString() };
    rows.push(row); this._set(col, rows); return id;
  },

  update(col, id, data) {
    const rows = this._get(col).map(r => r.id===id ? {...r,...data, updatedAt:new Date().toISOString()} : r);
    this._set(col, rows);
  },

  remove(col, id) { this._set(col, this._get(col).filter(r=>r.id!==id)); },

  query(col, filters={}) {
    let rows = this._get(col);
    Object.entries(filters).forEach(([k,v]) => { rows = rows.filter(r=>r[k]===v); });
    return rows;
  },

  getSetting(key, def=null) { const o=this._obj('settings'); return o[key]!==undefined ? o[key] : def; },
  setSetting(key, val)      { const o=this._obj('settings'); o[key]=val; this._setObj('settings',o); },
  getSettings()             { return this._obj('settings'); },
  setSettings(obj)          { this._setObj('settings', obj); },

  // Full export for backup
  exportAll() {
    const out = {};
    ['products','sales','customers','users'].forEach(c => { out[c]=this._get(c); });
    out.settings = this._obj('settings');
    return out;
  },

  // Full import for restore
  importAll(data) {
    ['products','sales','customers','users'].forEach(c => { if(data[c]) this._set(c, data[c]); });
    if(data.settings) this._setObj('settings', data.settings);
  },
};

// ── Seed demo data if first run ─────────────────────────────
(function seedIfEmpty() {
  if (DB.getAll('products').length) return;
  const prods = [
    {name:'Basmati Rice 5kg',  cat:'Groceries',  price:1850, stock:42, sku:'GRC-001', barcode:'6001',  threshold:10, img:null},
    {name:'Sunflower Oil 1L',  cat:'Groceries',  price:590,  stock:28, sku:'GRC-002', barcode:'6002',  threshold:10, img:null},
    {name:'Pepsi 1.5L',        cat:'Beverages',  price:180,  stock:60, sku:'BVR-001', barcode:'6003',  threshold:15, img:null},
    {name:'Nestle Milk 1L',    cat:'Dairy',      price:320,  stock:8,  sku:'DRY-001', barcode:'6004',  threshold:10, img:null},
    {name:"Lay's Chips",       cat:'Snacks',     price:85,   stock:80, sku:'SNK-001', barcode:'6005',  threshold:20, img:null},
    {name:'Surf Excel 500g',   cat:'Household',  price:455,  stock:22, sku:'HHD-001', barcode:'6006',  threshold:10, img:null},
    {name:'Ariel 1kg',         cat:'Household',  price:680,  stock:0,  sku:'HHD-002', barcode:'6007',  threshold:10, img:null},
    {name:'7-Up 1.5L',         cat:'Beverages',  price:175,  stock:45, sku:'BVR-002', barcode:'6008',  threshold:15, img:null},
    {name:'Colgate 100ml',     cat:'Personal Care',price:260,stock:6,  sku:'PC-001',  barcode:'6009',  threshold:10, img:null},
    {name:'Nescafe 200g',      cat:'Beverages',  price:1200, stock:12, sku:'BVR-003', barcode:'6010',  threshold:5,  img:null},
  ];
  prods.forEach(p => DB.add('products', p));

  DB.setSetting('storeName',    'RetailPOS General Store');
  DB.setSetting('storeAddress', 'Karachi, Pakistan');
  DB.setSetting('ntn',          'NTN: 1234567-8');
  DB.setSetting('gst',          17);
  DB.setSetting('lowThreshold', 10);
  DB.setSetting('pins',         { admin:'1234', manager:'5678', cashier:'9012' });
  DB.setSetting('orderCount',   1000);
})();
