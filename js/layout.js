// ============================================================
//  layout.js — Sidebar + PIN auth guard (no Firebase)
// ============================================================
const Layout = {
  init(activePage, pageTitle) {
    // Auth guard
    const profile = Auth.getCurrentProfile();
    if (!profile) { window.location.href = '../index.html'; return; }
    window._currentProfile = profile;
    window._currentUser    = { uid: profile.role };

    this._buildSidebar(activePage, profile);
    document.getElementById('page-title').textContent = pageTitle;
    this._updateUserUI(profile);
    this._applyPermissions(profile);
    Layout._onReady && Layout._onReady(null, profile);
  },

  onReady(fn) { Layout._onReady = fn; },

  _buildSidebar(active, profile) {
    const items = [
      { id:'pos',       label:'Point of Sale', icon:'ti-shopping-cart', href:'pos.html' },
      { id:'inventory', label:'Inventory',      icon:'ti-package',       href:'inventory.html' },
      { id:'reports',   label:'Reports',        icon:'ti-chart-bar',     href:'reports.html',  section:'ANALYTICS' },
      { id:'customers', label:'Customers',      icon:'ti-users',         href:'customers.html' },
      { id:'settings',  label:'Settings',       icon:'ti-settings',      href:'settings.html', section:'SYSTEM' },
    ];
    const allowed = Permissions[profile.role] || [];
    let html = '', lastSection = '';
    items.forEach(item => {
      if (!allowed.includes(item.id)) return;
      if (item.section && item.section !== lastSection) {
        html += `<div class="nav-section">${item.section}</div>`;
        lastSection = item.section;
      }
      html += `<div class="nav-item ${item.id===active?'active':''}" onclick="window.location.href='${item.href}'">
        <i class="ti ${item.icon}"></i><span>${item.label}</span>
      </div>`;
    });
    document.getElementById('sidebar-nav').innerHTML = html;
  },

  _updateUserUI(profile) {
    const av = document.getElementById('sidebar-avatar');
    const nm = document.getElementById('sidebar-name');
    const rl = document.getElementById('sidebar-role');
    if (av) av.textContent = profile.name.substring(0,2).toUpperCase();
    if (nm) nm.textContent = profile.name;
    if (rl) { rl.textContent = profile.role; rl.className = 'sidebar-role-badge'; }
  },

  _applyPermissions(profile) {
    document.querySelectorAll('[data-role]').forEach(el => {
      const roles = el.dataset.role.split(',');
      if (!roles.includes(profile.role)) el.style.display = 'none';
    });
  },

  logout() {
    if (confirm('Sign out?')) Auth.logout();
  }
};
