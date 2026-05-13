/* Dashboard Logic – E-Court Tracer */

let allCases      = [];
let filteredCases = [];
let currentFilter = 'all';
let currentPage   = 1;
const PAGE_SIZE   = 10;

const STATUS_CONFIG = {
    'Pending':           { pill: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300', dot: 'bg-amber-400' },
    'In Progress':       { pill: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',     dot: 'bg-blue-400' },
    'Hearing Scheduled': { pill: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300', dot: 'bg-purple-400' },
    'Closed':            { pill: 'bg-[#C1EAD1] text-[#00684A] dark:bg-[#00684A]/30 dark:text-[#00ED64]',   dot: 'bg-[#00ED64]' },
    'Dismissed':         { pill: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400',       dot: 'bg-slate-400' },
};

document.addEventListener('DOMContentLoaded', () => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        window.location.href = '/login';
        return;
    }
    const user = JSON.parse(userStr);
    if (user.role === 'admin') {
        document.getElementById('addCaseBtn').classList.remove('hidden');
        document.getElementById('addCaseBtn').classList.add('flex');
    }
    fetchDashboardData();
});

async function fetchDashboardData() {
    const token = getToken();
    try {
        const [statsRes, casesRes] = await Promise.all([
            fetch('/api/dashboard', { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch('/api/cases',     { headers: { 'Authorization': `Bearer ${token}` } })
        ]);

        if (!statsRes.ok || !casesRes.ok) throw new Error('Fetch failed');

        const stats = await statsRes.json();
        const cases = await casesRes.json();

        allCases = cases;

        // Stats
        document.getElementById('statTotal').textContent   = stats.totalCases      || 0;
        document.getElementById('statPending').textContent = stats.pendingCases     || 0;
        document.getElementById('statActive').textContent  = stats.inProgressCases  || 0;
        document.getElementById('statClosed').textContent  = stats.closedCases      || 0;

        applyFilters();

    } catch (err) {
        console.error('Dashboard fetch error:', err);
        toastError('Load Failed', 'Could not load dashboard data. Please refresh.', 5000);
        document.getElementById('casesTableBody').innerHTML = `
            <tr><td colspan="6" class="px-5 py-12 text-center text-slate-400 text-sm font-medium">
                Failed to load cases. <button onclick="fetchDashboardData()" class="text-[#00ED64] font-bold hover:underline">Retry</button>
            </td></tr>`;
    }
}

function setFilter(status) {
    currentFilter = status;
    currentPage   = 1;

    // Update pill styles
    document.querySelectorAll('[data-filter]').forEach(btn => {
        const f = btn.dataset.filter;
        if (f === status) {
            const classMap = {
                'all':               'status-pill active-all',
                'Pending':           'status-pill active-pending',
                'In Progress':       'status-pill active-progress',
                'Hearing Scheduled': 'status-pill active-progress',
                'Closed':            'status-pill active-closed',
                'Dismissed':         'status-pill inactive',
            };
            btn.className = classMap[f] || 'status-pill active-all';
        } else {
            btn.className = 'status-pill inactive';
        }
    });

    applyFilters();
}

function applyFilters() {
    const searchTerm = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
    const sortVal    = document.getElementById('sortSelect')?.value || 'newest';

    let result = [...allCases];

    // Status filter
    if (currentFilter !== 'all') {
        result = result.filter(c => c.status === currentFilter);
    }

    // Text search
    if (searchTerm) {
        result = result.filter(c =>
            c.caseNumber.toLowerCase().includes(searchTerm) ||
            c.title.toLowerCase().includes(searchTerm) ||
            (c.petitioner || '').toLowerCase().includes(searchTerm) ||
            (c.respondent || '').toLowerCase().includes(searchTerm)
        );
    }

    // Sort
    result.sort((a, b) => {
        if (sortVal === 'oldest')  return new Date(a.createdAt) - new Date(b.createdAt);
        if (sortVal === 'hearing') {
            const da = a.hearingDate ? new Date(a.hearingDate) : new Date('9999');
            const db = b.hearingDate ? new Date(b.hearingDate) : new Date('9999');
            return da - db;
        }
        return new Date(b.createdAt) - new Date(a.createdAt); // newest
    });

    filteredCases = result;

    // Update count badge
    const countEl = document.getElementById('visibleCount');
    if (countEl) countEl.textContent = result.length;

    renderPage(currentPage);
    renderPagination();
}

function renderPage(page) {
    const start = (page - 1) * PAGE_SIZE;
    const slice = filteredCases.slice(start, start + PAGE_SIZE);
    renderCases(slice);
}

function renderCases(cases) {
    const tbody     = document.getElementById('casesTableBody');
    const noCases   = document.getElementById('noCasesMsg');
    const userStr   = localStorage.getItem('user');
    const user      = userStr ? JSON.parse(userStr) : null;
    const canManage = user && (user.role === 'admin' || user.role === 'court_staff');
    const isAdmin   = user && user.role === 'admin';

    tbody.innerHTML = '';

    if (cases.length === 0) {
        noCases.classList.remove('hidden');
        return;
    }
    noCases.classList.add('hidden');

    cases.forEach(c => {
        const sc      = STATUS_CONFIG[c.status] || STATUS_CONFIG['Pending'];
        const badge   = `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider rounded-md ${sc.pill}">
                             <span class="w-1.5 h-1.5 rounded-full ${sc.dot}"></span>${c.status}
                         </span>`;

        const hearingText = c.hearingDate
            ? formatDate(c.hearingDate)
            : '<span class="text-slate-400 italic text-xs">Not set</span>';

        // Countdown
        let countdown = '';
        if (c.hearingDate && c.status !== 'Closed' && c.status !== 'Dismissed') {
            const days = daysUntil(c.hearingDate);
            if (days !== null) {
                if (days < 0)       countdown = `<span class="countdown-badge countdown-past">${Math.abs(days)}d ago</span>`;
                else if (days === 0) countdown = `<span class="countdown-badge countdown-urgent">Today!</span>`;
                else if (days <= 7)  countdown = `<span class="countdown-badge countdown-urgent">${days}d left</span>`;
                else if (days <= 30) countdown = `<span class="countdown-badge countdown-soon">${days}d left</span>`;
                else                 countdown = `<span class="countdown-badge countdown-normal">${days}d</span>`;
            }
        }

        const tr = document.createElement('tr');
        tr.className = 'group hover:bg-[#00ED64]/5 transition-colors';
        tr.innerHTML = `
            <td class="px-5 py-4">
                <div class="flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full ${sc.dot} flex-shrink-0"></span>
                    <span class="font-mono text-xs font-bold text-slate-500 dark:text-[#889397]">${c.caseNumber}</span>
                </div>
            </td>
            <td class="px-5 py-4">
                <div class="flex flex-col">
                    <span class="font-bold text-slate-900 dark:text-white text-sm leading-tight">${c.title}</span>
                    <span class="text-[10px] text-slate-400 dark:text-[#889397] font-bold uppercase tracking-widest mt-0.5">${c.courtName}</span>
                </div>
            </td>
            <td class="px-5 py-4">${badge}</td>
            <td class="px-5 py-4">
                <div class="flex flex-col gap-0.5 text-xs">
                    <span class="text-slate-700 dark:text-slate-300 font-bold">${c.petitioner}</span>
                    <span class="text-slate-400 dark:text-[#889397]">vs. ${c.respondent}</span>
                </div>
            </td>
            <td class="px-5 py-4">
                <div class="flex flex-col gap-1 text-xs">
                    <span class="text-slate-700 dark:text-slate-300 font-medium">${hearingText}</span>
                    ${countdown}
                </div>
            </td>
            <td class="px-5 py-4 text-right">
                <div class="flex items-center justify-end gap-2">
                    <a href="/case/${c._id}"
                        class="inline-flex items-center gap-1 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-[#001E2B] dark:text-white bg-slate-100 dark:bg-[#023448] border border-[#E8EDEB] dark:border-[#1C2D38] rounded-lg hover:border-[#00ED64] hover:text-[#00ED64] transition-all">
                        <i data-lucide="eye" width="12" height="12"></i> View
                    </a>
                    ${isAdmin ? `<button onclick="confirmDelete('${c._id}', '${c.caseNumber}')"
                        class="inline-flex items-center gap-1 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-red-500 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-lg hover:bg-red-100 transition-all">
                        <i data-lucide="trash-2" width="12" height="12"></i>
                    </button>` : ''}
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    lucide.createIcons();
}

function renderPagination() {
    const total     = filteredCases.length;
    const totalPages = Math.ceil(total / PAGE_SIZE);
    const area      = document.getElementById('paginationArea');
    const info      = document.getElementById('paginationInfo');
    const btns      = document.getElementById('paginationBtns');

    if (totalPages <= 1) {
        area.classList.add('hidden');
        return;
    }
    area.classList.remove('hidden');

    const start = (currentPage - 1) * PAGE_SIZE + 1;
    const end   = Math.min(currentPage * PAGE_SIZE, total);
    info.textContent = `Showing ${start}–${end} of ${total} cases`;

    btns.innerHTML = '';

    // Prev
    const prev = document.createElement('button');
    prev.className  = 'page-btn';
    prev.disabled   = currentPage === 1;
    prev.innerHTML  = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"/></svg>';
    prev.onclick    = () => { currentPage--; renderPage(currentPage); renderPagination(); };
    btns.appendChild(prev);

    // Page numbers
    for (let i = 1; i <= totalPages; i++) {
        if (i !== 1 && i !== totalPages && Math.abs(i - currentPage) > 2) {
            if (i === 2 || i === totalPages - 1) {
                const dots = document.createElement('span');
                dots.textContent = '…';
                dots.className   = 'text-slate-400 dark:text-[#889397] text-sm px-1';
                btns.appendChild(dots);
            }
            continue;
        }
        const btn = document.createElement('button');
        btn.className  = `page-btn ${i === currentPage ? 'active' : ''}`;
        btn.textContent = i;
        btn.onclick     = () => { currentPage = i; renderPage(i); renderPagination(); };
        btns.appendChild(btn);
    }

    // Next
    const next = document.createElement('button');
    next.className  = 'page-btn';
    next.disabled   = currentPage === totalPages;
    next.innerHTML  = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>';
    next.onclick    = () => { currentPage++; renderPage(currentPage); renderPagination(); };
    btns.appendChild(next);
}

function openAddModal() {
    document.getElementById('addModal').classList.remove('hidden');
}

function closeAddModal() {
    document.getElementById('addModal').classList.add('hidden');
    document.getElementById('addCaseError').classList.add('hidden');
}

async function handleAddCase(e) {
    e.preventDefault();
    const token = getToken();
    const submitBtn = document.getElementById('addCaseSubmitBtn');
    const btnText   = document.getElementById('addCaseBtnText');
    const errEl     = document.getElementById('addCaseError');

    submitBtn.disabled = true;
    btnText.textContent = 'Creating…';
    errEl.classList.add('hidden');

    const formData = {
        caseNumber:  document.getElementById('caseNumber').value.trim(),
        title:       document.getElementById('caseTitle').value.trim(),
        petitioner:  document.getElementById('petitioner').value.trim(),
        respondent:  document.getElementById('respondent').value.trim(),
        courtName:   document.getElementById('courtName').value.trim(),
        hearingDate: document.getElementById('hearingDate').value,
        description: document.getElementById('description').value.trim()
    };

    try {
        const res = await fetch('/api/cases', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify(formData)
        });
        const data = await res.json();

        if (res.ok) {
            closeAddModal();
            e.target.reset();
            toastSuccess('Case Created', `Case ${formData.caseNumber} has been registered successfully.`);
            fetchDashboardData();
        } else {
            errEl.textContent = data.message || 'Failed to create case.';
            errEl.classList.remove('hidden');
        }
    } catch {
        errEl.textContent = 'Network error. Please try again.';
        errEl.classList.remove('hidden');
    } finally {
        submitBtn.disabled = false;
        btnText.textContent = 'Create Case';
    }
}

async function confirmDelete(id, caseNum) {
    if (!confirm(`Are you sure you want to permanently delete case ${caseNum}? This action cannot be undone.`)) return;
    const token = getToken();
    try {
        const res = await fetch(`/api/cases/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            toastSuccess('Case Deleted', `Case ${caseNum} has been removed.`);
            fetchDashboardData();
        } else {
            toastError('Delete Failed', 'Could not delete this case. You may not have permission.');
        }
    } catch {
        toastError('Network Error', 'Unable to delete case. Check your connection.');
    }
}
