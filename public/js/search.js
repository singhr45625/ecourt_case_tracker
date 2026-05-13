/* Search Page Logic – E-Court Tracer */

const MAX_RECENT = 5;

const STATUS_CONFIG = {
    'Pending':           { pill: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
    'In Progress':       { pill: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
    'Hearing Scheduled': { pill: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' },
    'Closed':            { pill: 'bg-[#C1EAD1] text-[#00684A] dark:bg-[#00684A]/30 dark:text-[#00ED64]' },
    'Dismissed':         { pill: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400' },
};

document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const query     = urlParams.get('q') || '';

    if (query) {
        document.getElementById('searchInput').value = query;
        document.getElementById('displayQuery').textContent = query;
        document.getElementById('queryDisplay').classList.remove('hidden');
        saveRecentSearch(query);
        fetchResults(query);
    } else {
        showEmpty();
    }

    document.getElementById('retryBtn')?.addEventListener('click', () => {
        const q = document.getElementById('searchInput').value.trim();
        if (q) fetchResults(q);
    });
});

function handleSearch(e) {
    e.preventDefault();
    const q = document.getElementById('searchInput').value.trim();
    if (!q) {
        if (typeof showToast === 'function') showToast('warning', 'Empty Search', 'Please enter a search term.', 3000);
        return;
    }
    window.location.href = `/search?q=${encodeURIComponent(q)}`;
}

function clearSearch() {
    document.getElementById('searchInput').value = '';
    window.location.href = '/search';
}

function showEmpty() {
    _hideAll();
    document.getElementById('emptyState').classList.remove('hidden');
    renderRecentSearches();
    lucide.createIcons();
}

async function fetchResults(query) {
    _hideAll();
    document.getElementById('loadingSkel').classList.remove('hidden');

    try {
        const res = await fetch(`/api/cases/search/${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error('Search failed');

        const data = await res.json();
        document.getElementById('loadingSkel').classList.add('hidden');
        document.getElementById('resultCount').textContent = data.length;

        // Auto-redirect on exact match
        if (data.length === 1 && data[0].caseNumber.toLowerCase() === query.toLowerCase()) {
            window.location.href = `/case/${data[0]._id}`;
            return;
        }

        if (data.length > 0) {
            document.getElementById('resultsGrid').classList.remove('hidden');
            renderResults(data);
        } else {
            document.getElementById('noResultsMsg').classList.remove('hidden');
            lucide.createIcons();
        }
    } catch {
        document.getElementById('loadingSkel').classList.add('hidden');
        document.getElementById('errorMsg').classList.remove('hidden');
        lucide.createIcons();
    }
}

function renderResults(data) {
    const grid = document.getElementById('resultsGrid');
    grid.innerHTML = '';

    data.forEach((item, idx) => {
        const sc      = STATUS_CONFIG[item.status] || STATUS_CONFIG['Pending'];
        const badge   = `<span class="px-2.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg ${sc.pill}">${item.status}</span>`;
        const hearing = item.hearingDate ? formatDate(item.hearingDate) : 'Not scheduled';
        const delay   = (idx * 0.06).toFixed(2);

        // Countdown
        let countdown = '';
        if (item.hearingDate && item.status !== 'Closed' && item.status !== 'Dismissed') {
            const days = daysUntil(item.hearingDate);
            if (days !== null) {
                if (days < 0)       countdown = `<span class="countdown-badge countdown-past ml-1">${Math.abs(days)}d ago</span>`;
                else if (days === 0) countdown = `<span class="countdown-badge countdown-urgent ml-1">Today!</span>`;
                else if (days <= 7)  countdown = `<span class="countdown-badge countdown-urgent ml-1">${days}d left</span>`;
                else if (days <= 30) countdown = `<span class="countdown-badge countdown-soon ml-1">${days}d</span>`;
            }
        }

        grid.innerHTML += `
            <div class="animate-fade-in" style="animation-delay:${delay}s;opacity:0;animation-fill-mode:forwards">
                <a href="/case/${item._id}"
                    class="flex flex-col h-full group bg-white dark:bg-[#001E2B] p-7 rounded-2xl border border-[#E8EDEB] dark:border-[#1C2D38] hover:border-[#00ED64]/60 hover:shadow-xl hover:shadow-[#00ED64]/5 transition-all">
                    <div class="flex justify-between items-start mb-5">
                        <div class="flex items-center gap-2 min-w-0">
                            <div class="p-1.5 bg-[#00ED64]/10 rounded-lg flex-shrink-0">
                                <i data-lucide="file-text" class="text-[#00ED64]" width="13" height="13"></i>
                            </div>
                            <span class="text-[10px] font-black text-[#889397] uppercase tracking-widest truncate">${item.caseNumber}</span>
                        </div>
                        ${badge}
                    </div>

                    <h2 class="text-lg font-black mb-4 dark:text-white group-hover:text-[#00ED64] transition-colors tracking-tight leading-snug">${item.title}</h2>

                    <div class="space-y-2.5 flex-1 text-xs">
                        <div class="flex items-center gap-2.5 text-slate-500 dark:text-[#889397] font-medium">
                            <i data-lucide="map-pin" width="13" height="13" class="text-slate-400 flex-shrink-0"></i>
                            ${item.courtName}
                        </div>
                        <div class="flex items-center gap-2.5 text-slate-500 dark:text-[#889397] font-medium">
                            <i data-lucide="user" width="13" height="13" class="text-slate-400 flex-shrink-0"></i>
                            ${item.petitioner} vs. ${item.respondent}
                        </div>
                        <div class="flex items-center gap-2.5 text-slate-500 dark:text-[#889397] font-medium flex-wrap">
                            <i data-lucide="calendar" width="13" height="13" class="text-[#00ED64] flex-shrink-0"></i>
                            ${hearing}
                            ${countdown}
                        </div>
                    </div>

                    <div class="mt-6 pt-4 border-t border-[#E8EDEB] dark:border-[#1C2D38] flex items-center justify-between">
                        <span class="text-[10px] font-black uppercase tracking-[0.15em] text-[#889397] group-hover:text-[#00ED64] transition-colors">View Details</span>
                        <i data-lucide="arrow-right" width="15" height="15" class="text-slate-300 group-hover:text-[#00ED64] group-hover:translate-x-1 transition-all"></i>
                    </div>
                </a>
            </div>`;
    });

    lucide.createIcons();
}

// Recent searches (localStorage)
function saveRecentSearch(query) {
    try {
        let recents = JSON.parse(localStorage.getItem('recentSearches') || '[]');
        recents     = [query, ...recents.filter(q => q !== query)].slice(0, MAX_RECENT);
        localStorage.setItem('recentSearches', JSON.stringify(recents));
    } catch {}
}

function renderRecentSearches() {
    try {
        const recents = JSON.parse(localStorage.getItem('recentSearches') || '[]');
        if (recents.length === 0) return;

        document.getElementById('recentSearchesBox').classList.remove('hidden');
        const list = document.getElementById('recentSearchesList');
        list.innerHTML = '';
        recents.forEach(q => {
            const btn = document.createElement('button');
            btn.className = 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-[#023448]/30 border border-[#E8EDEB] dark:border-[#1C2D38] rounded-full text-xs font-bold text-slate-500 dark:text-[#889397] hover:border-[#00ED64] hover:text-[#00ED64] transition-all';
            btn.innerHTML = `<i data-lucide="clock" width="11" height="11"></i>${q}`;
            btn.onclick   = () => { window.location.href = `/search?q=${encodeURIComponent(q)}`; };
            list.appendChild(btn);
        });
        lucide.createIcons();
    } catch {}
}

function _hideAll() {
    ['emptyState','noResultsMsg','errorMsg','loadingSkel','resultsGrid'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });
}
