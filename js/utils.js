// ============================================================
//  utils.js — Barcode Scanner, Alerts, Helpers
// ============================================================

// ── Barcode Scanner (keyboard wedge & camera) ──────────────
const BarcodeScanner = (() => {
  let buffer = '';
  let timer  = null;
  let onScanCallback = null;

  // Keyboard-wedge scanners type fast; we capture the burst
  function init(onScan) {
    onScanCallback = onScan;
    document.addEventListener('keydown', _onKey);
  }

  function destroy() {
    document.removeEventListener('keydown', _onKey);
  }

  function _onKey(e) {
    // Only capture when no input/textarea is focused
    const tag = document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === 'Enter') {
      if (buffer.length >= 4) {
        onScanCallback && onScanCallback(buffer.trim());
      }
      buffer = '';
      return;
    }
    if (e.key.length === 1) buffer += e.key;
    clearTimeout(timer);
    timer = setTimeout(() => { buffer = ''; }, 100);
  }

  // Camera-based scanning via QuaggaJS
  async function startCameraScanner(containerId, onScan) {
    if (!window.Quagga) { alert('Quagga barcode library not loaded.'); return; }
    Quagga.init({
      inputStream: {
        name: 'Live',
        type: 'LiveStream',
        target: document.getElementById(containerId),
        constraints: { facingMode: 'environment' },
      },
      decoder: {
        readers: ['ean_reader','ean_8_reader','code_128_reader','code_39_reader','upc_reader'],
      },
    }, err => {
      if (err) { console.error(err); return; }
      Quagga.start();
    });

    let lastCode = ''; let lastTime = 0;
    Quagga.onDetected(result => {
      const code = result.codeResult.code;
      const now  = Date.now();
      if (code && (code !== lastCode || now - lastTime > 2000)) {
        lastCode = code; lastTime = now;
        Quagga.stop();
        onScan(code);
      }
    });
  }

  function stopCameraScanner() {
    if (window.Quagga) { try { Quagga.stop(); } catch(e) {} }
  }

  return { init, destroy, startCameraScanner, stopCameraScanner };
})();

// ── Low-Stock Email Alert (via EmailJS) ────────────────────
// EmailJS lets you send emails from the browser without a server.
// Setup: https://www.emailjs.com — free tier is sufficient.
const AlertService = (() => {

  // Configure these in settings or hardcode here:
  const EMAILJS_SERVICE_ID  = 'YOUR_EMAILJS_SERVICE_ID';
  const EMAILJS_TEMPLATE_ID = 'YOUR_EMAILJS_TEMPLATE_ID';
  const EMAILJS_PUBLIC_KEY  = 'YOUR_EMAILJS_PUBLIC_KEY';
  const ALERT_EMAIL         = 'manager@yourstore.com';

  async function sendLowStockAlert(lowItems) {
    if (!window.emailjs) { console.warn('EmailJS not loaded'); return; }
    if (!lowItems.length) return;

    const itemList = lowItems.map(p =>
      `• ${p.name} (SKU: ${p.sku || 'N/A'}) — ${p.stock} units left`
    ).join('\n');

    await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      to_email:  ALERT_EMAIL,
      to_name:   'Store Manager',
      item_list: itemList,
      item_count: String(lowItems.length),
      date:      new Date().toLocaleDateString('en-PK'),
    }, EMAILJS_PUBLIC_KEY);
  }

  // Check and send if needed (call on app start + after each sale)
  async function checkAndAlert(threshold = 10) {
    const lowItems = await ProductService.getLowStock(threshold);
    if (lowItems.length > 0) {
      await sendLowStockAlert(lowItems);
    }
    return lowItems;
  }

  return { checkAndAlert, sendLowStockAlert };
})();

// ── Format helpers ─────────────────────────────────────────
const fmt    = n  => 'PKR ' + Math.round(n).toLocaleString();
const fmtNum = n  => Math.round(n).toLocaleString();
const slug   = s  => s.toLowerCase().replace(/\s+/g,'-');
const esc    = s  => (s||'').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const initials = name => (name||'?').split(' ').map(n=>n[0]).join('').substring(0,2).toUpperCase();

// ── Toast notifications ───────────────────────────────────
const Toast = (() => {
  let container;

  function _ensure() {
    if (!container) {
      container = document.createElement('div');
      container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:8px';
      document.body.appendChild(container);
    }
  }

  function show(msg, type = 'success', duration = 3000) {
    _ensure();
    const el = document.createElement('div');
    const icons = { success:'ti-check', error:'ti-alert-circle', info:'ti-info-circle', warning:'ti-alert-triangle' };
    const colors = { success:'#0f9d8a', error:'#e24b4a', info:'#185FA5', warning:'#BA7517' };
    el.innerHTML = `<i class="ti ${icons[type]||icons.success}" style="font-size:16px;color:${colors[type]||colors.success}"></i><span>${esc(msg)}</span>`;
    el.style.cssText = `display:flex;align-items:center;gap:10px;background:#1a1a2e;color:#fff;padding:12px 18px;border-radius:10px;font-size:13px;font-family:'Segoe UI',system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.2);transform:translateX(80px);opacity:0;transition:all .25s;max-width:320px`;
    container.appendChild(el);
    requestAnimationFrame(() => { el.style.transform='translateX(0)'; el.style.opacity='1'; });
    setTimeout(() => {
      el.style.transform='translateX(80px)'; el.style.opacity='0';
      setTimeout(() => el.remove(), 300);
    }, duration);
  }

  return { show, success: m => show(m,'success'), error: m => show(m,'error'), info: m => show(m,'info'), warning: m => show(m,'warning') };
})();

// ── Modal helper ──────────────────────────────────────────
function openModal(id)  { document.getElementById(id)?.classList.add('open'); }
function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

// ── Confirm dialog ────────────────────────────────────────
function confirmDialog(msg) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;z-index:9998;backdrop-filter:blur(2px)';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:14px;padding:28px;width:340px;text-align:center;border:0.5px solid #e5e7eb">
        <i class="ti ti-alert-triangle" style="font-size:36px;color:#BA7517;display:block;margin-bottom:12px"></i>
        <div style="font-size:14px;margin-bottom:20px;color:#111">${esc(msg)}</div>
        <div style="display:flex;gap:10px;justify-content:center">
          <button id="conf-cancel" style="padding:8px 20px;border:0.5px solid #e5e7eb;border-radius:8px;background:#fff;cursor:pointer;font-size:13px;font-family:inherit">Cancel</button>
          <button id="conf-ok" style="padding:8px 20px;border:none;border-radius:8px;background:#e24b4a;color:#fff;cursor:pointer;font-size:13px;font-family:inherit">Delete</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    document.getElementById('conf-ok').onclick     = () => { overlay.remove(); resolve(true); };
    document.getElementById('conf-cancel').onclick = () => { overlay.remove(); resolve(false); };
  });
}

// ── SKU Generator ────────────────────────────────────────
function generateSKU(cat, count) {
  return cat.substring(0,3).toUpperCase() + '-' + String(count).padStart(4,'0');
}

// ── Date helpers ─────────────────────────────────────────
function todayStart()  { const d=new Date(); d.setHours(0,0,0,0); return d; }
function todayEnd()    { const d=new Date(); d.setHours(23,59,59,999); return d; }
function monthStart()  { const d=new Date(); d.setDate(1); d.setHours(0,0,0,0); return d; }
