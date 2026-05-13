// Auth, Navigation State, and Utility Logic

document.addEventListener('DOMContentLoaded', () => {
    updateNavbarState();

    // Logout – desktop
    const logoutBtn = document.getElementById('nav-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // Logout – mobile
    const mobileLogout = document.getElementById('mobile-nav-logout');
    if (mobileLogout) {
        mobileLogout.addEventListener('click', handleLogout);
    }
});

function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    if (typeof toastInfo === 'function') {
        toastInfo('Signed out', 'You have been signed out successfully.', 2000);
        setTimeout(() => { window.location.href = '/login'; }, 800);
    } else {
        window.location.href = '/login';
    }
}

function updateNavbarState() {
    const userStr = localStorage.getItem('user');
    const token   = localStorage.getItem('token');

    // Desktop elements
    const authLinks  = document.getElementById('auth-links');
    const guestLinks = document.getElementById('guest-links');

    // Mobile elements
    const mobileAuth  = document.getElementById('mobile-auth-links');
    const mobileGuest = document.getElementById('mobile-guest-links');

    if (userStr && token) {
        const user = JSON.parse(userStr);

        // --- Desktop: show auth, hide guest ---
        if (authLinks)  authLinks.style.display  = 'flex';
        if (guestLinks) guestLinks.style.display  = 'none';

        // Avatar initial
        const avatarEl = document.getElementById('nav-avatar');
        if (avatarEl) avatarEl.textContent = (user.name || '?').charAt(0).toUpperCase();

        const nameEl = document.getElementById('nav-username');
        const roleEl = document.getElementById('nav-userrole');
        if (nameEl) nameEl.textContent = user.name;
        if (roleEl) roleEl.textContent = user.role.replace('_', ' ');

        // Show dashboard for admin/staff
        const canViewDashboard = user.role === 'admin' || user.role === 'court_staff';
        _setVisible('nav-dashboard',        canViewDashboard, 'flex');
        _setVisible('mobile-nav-dashboard', canViewDashboard, 'flex');

        // Show admin for admin only
        _setVisible('nav-admin',        user.role === 'admin', 'flex');
        _setVisible('mobile-nav-admin', user.role === 'admin', 'flex');

        // --- Mobile: show auth, hide guest ---
        if (mobileAuth)  mobileAuth.style.display  = 'flex';
        if (mobileGuest) mobileGuest.style.display  = 'none';

        // Hide home-page CTA buttons if present
        _hideHomeCTA();

    } else {
        // --- Guest state ---
        if (authLinks)  authLinks.style.display  = 'none';
        if (guestLinks) guestLinks.style.display  = 'flex';

        if (mobileAuth)  mobileAuth.style.display  = 'none';
        if (mobileGuest) mobileGuest.style.display  = 'flex';

        // Footer: show guest links, hide auth links
        const footerGuest = document.getElementById('footer-guest');
        const footerAuth  = document.getElementById('footer-auth');
        if (footerGuest) footerGuest.style.display = 'flex';
        if (footerAuth)  footerAuth.style.display  = 'none';
    }
}

function _setVisible(id, visible, displayClass = 'block') {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = visible ? displayClass : 'none';
}

/** Hide login/register links outside the navbar when user is logged in */
function _hideHomeCTA() {
    // Footer: swap guest links for auth links
    const footerGuest = document.getElementById('footer-guest');
    const footerAuth  = document.getElementById('footer-auth');
    if (footerGuest) footerGuest.style.display = 'none';
    if (footerAuth)  footerAuth.style.display  = 'flex';

    // Home page CTA: hide Register and Login buttons that appear in the page body
    // These are buttons/links with href=/register or /login NOT inside <nav>
    document.querySelectorAll('a[href="/register"], a[href="/login"]').forEach(el => {
        if (!el.closest('nav') && !el.closest('#footer-guest')) {
            el.style.display = 'none';
        }
    });
}

/** Utility – get stored user object */
function getUser() {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}

/** Utility – get auth token */
function getToken() {
    return localStorage.getItem('token') || '';
}

/** Utility – format date nicely */
function formatDate(dateStr) {
    if (!dateStr) return 'Not scheduled';
    return new Date(dateStr).toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric'
    });
}

/** Utility – calculate days until a date */
function daysUntil(dateStr) {
    if (!dateStr) return null;
    const now   = new Date(); now.setHours(0,0,0,0);
    const then  = new Date(dateStr); then.setHours(0,0,0,0);
    return Math.round((then - now) / (1000 * 60 * 60 * 24));
}
