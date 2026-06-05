// ============================================================
//  auth.js — PIN-based Auth (no Firebase)
// ============================================================
const Auth = (() => {
  const SESSION_KEY = 'rpos_session';

  function getSession() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null'); } catch(e){return null;}
  }
  function setSession(profile) { sessionStorage.setItem(SESSION_KEY, JSON.stringify(profile)); }
  function clearSession()      { sessionStorage.removeItem(SESSION_KEY); }

  function loginWithPin(pin) {
    const pins = DB.getSetting('pins', {admin:'1234',manager:'5678',cashier:'9012'});
    let role = null;
    if      (pin === pins.admin)   role = 'admin';
    else if (pin === pins.manager) role = 'manager';
    else if (pin === pins.cashier) role = 'cashier';
    if (!role) throw new Error('Invalid PIN');
    const profile = { role, name: role.charAt(0).toUpperCase()+role.slice(1), pin };
    setSession(profile);
    return profile;
  }

  function logout() { clearSession(); window.location.href = '../index.html'; }
  function logoutFromRoot() { clearSession(); window.location.href = 'index.html'; }

  function getCurrentProfile() { return getSession(); }
  function isLoggedIn()        { return !!getSession(); }
  function can(action) {
    const p = getSession();
    return p ? (Permissions[p.role]||[]).includes(action) : false;
  }

  return { loginWithPin, logout, logoutFromRoot, getCurrentProfile, isLoggedIn, can };
})();
