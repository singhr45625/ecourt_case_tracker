/* Case Details Page Logic – E-Court Tracer */

document.addEventListener('DOMContentLoaded', () => {
    fetchCaseDetails();
});

let currentCase  = null;
let socket       = null;

const STATUS_CONFIG = {
    'Pending':           { badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',     dot: 'bg-amber-400',   border: 'border-amber-200 dark:border-amber-900/30', countdown: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-900/30' },
    'In Progress':       { badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',          dot: 'bg-blue-400',    border: 'border-blue-200 dark:border-blue-900/30',   countdown: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-900/30' },
    'Hearing Scheduled': { badge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',  dot: 'bg-purple-400',  border: 'border-purple-200 dark:border-purple-900/30', countdown: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-300 dark:border-purple-900/30' },
    'Closed':            { badge: 'bg-[#C1EAD1] text-[#00684A] dark:bg-[#00684A]/30 dark:text-[#00ED64]',     dot: 'bg-[#00ED64]',  border: 'border-[#00ED64]/20',                         countdown: '' },
    'Dismissed':         { badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400',         dot: 'bg-slate-400',   border: 'border-slate-200 dark:border-slate-700',      countdown: '' },
};

async function fetchCaseDetails() {
    const token = getToken();
    try {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`/api/cases/${CASE_ID}`, { headers });
        if (res.status === 404) { showNotFound(); return; }
        if (!res.ok) throw new Error('Fetch failed');

        const data = await res.json();
        renderCase(data);
        setupPermissions();
    } catch (err) {
        console.error('Case fetch error:', err);
        showNotFound();
    }
}

function showNotFound() {
    document.getElementById('loadingIndicator').classList.add('hidden');
    document.getElementById('notFoundMsg').classList.remove('hidden');
}

function renderCase(data) {
    currentCase = data;

    document.getElementById('loadingIndicator').classList.add('hidden');
    document.getElementById('mainContent').classList.remove('hidden');
    document.getElementById('sidebarArea').classList.remove('hidden');
    document.getElementById('sidebarArea').classList.add('block');

    // Basic fields
    document.getElementById('caseNumber').textContent     = data.caseNumber;
    document.getElementById('chatCaseNum').textContent    = data.caseNumber;
    document.getElementById('caseTitle').textContent      = data.title;
    document.getElementById('caseDescription').textContent = data.description;
    document.getElementById('casePetitioner').textContent = data.petitioner;
    document.getElementById('caseRespondent').textContent = data.respondent;
    document.getElementById('caseCourtName').textContent  = data.courtName;
    document.getElementById('caseHearingDate').textContent = data.hearingDate
        ? formatDate(data.hearingDate)
        : 'Not yet scheduled';

    // Legal Team
    document.getElementById('caseAdvocate').textContent = data.advocate || 'Not specified';
    document.getElementById('caseLawyer').textContent = data.lawyer ? data.lawyer.name : 'Not assigned';
    document.getElementById('caseClient').textContent = data.client ? data.client.name : 'Not assigned';

    // Key Stats
    const createdDate = new Date(data.createdAt);
    const ageInDays = Math.floor((new Date() - createdDate) / (1000 * 60 * 60 * 24));
    document.getElementById('statAge').textContent = `${ageInDays} days`;
    document.getElementById('statHearings').textContent = data.history ? data.history.length : 0;
    document.getElementById('statDocs').textContent = data.documents ? data.documents.length : 0;
    
    if (data.hearingDate && data.status !== 'Closed' && data.status !== 'Dismissed') {
        const hDays = daysUntil(data.hearingDate);
        if (hDays > 0) {
            document.getElementById('statNext').textContent = `In ${hDays}d`;
        } else if (hDays === 0) {
            document.getElementById('statNext').textContent = 'Today';
        } else {
            document.getElementById('statNext').textContent = 'Past';
        }
    } else {
        document.getElementById('statNext').textContent = '-';
    }

    // Progress Bar
    const progressMap = {
        'Pending': 10,
        'In Progress': 40,
        'Hearing Scheduled': 70,
        'Closed': 100,
        'Dismissed': 100
    };
    const pct = progressMap[data.status] || 0;
    const bar = document.getElementById('progressBar');
    bar.style.width = `${pct}%`;
    if (data.status === 'Dismissed') {
        bar.className = 'absolute top-0 left-0 h-full bg-slate-400 transition-all duration-1000 ease-out rounded-full';
        document.getElementById('progressText').className = 'text-xs font-bold text-slate-500';
    } else {
        bar.className = 'absolute top-0 left-0 h-full bg-[#00ED64] transition-all duration-1000 ease-out rounded-full';
        document.getElementById('progressText').className = 'text-xs font-bold text-[#00ED64]';
    }
    document.getElementById('progressText').textContent = `${pct}%`;

    // Status Badge
    const sc = STATUS_CONFIG[data.status] || STATUS_CONFIG['Pending'];
    document.getElementById('statusBadgeContainer').innerHTML =
        `<span class="inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg ${sc.badge}">
            <span class="w-1.5 h-1.5 rounded-full ${sc.dot}"></span>${data.status}
         </span>`;

    // Hearing Countdown Banner
    if (data.hearingDate && data.status !== 'Closed' && data.status !== 'Dismissed') {
        const days   = daysUntil(data.hearingDate);
        const banner = document.getElementById('hearingCountdown');
        const title  = document.getElementById('hearingCountdownTitle');
        const detail = document.getElementById('hearingCountdownDetail');

        if (days !== null) {
            banner.classList.remove('hidden');
            banner.className = `mb-6 p-4 rounded-xl border flex items-center gap-3 ${sc.countdown || ''}`;

            if (days < 0) {
                title.textContent  = `Hearing was ${Math.abs(days)} day${Math.abs(days) !== 1 ? 's' : ''} ago`;
                detail.textContent = `Scheduled on ${formatDate(data.hearingDate)}. Update the status if this hearing has concluded.`;
            } else if (days === 0) {
                title.textContent  = '🔔 Hearing is TODAY!';
                detail.textContent = `Scheduled for ${formatDate(data.hearingDate)}.`;
            } else if (days === 1) {
                title.textContent  = '📅 Hearing is Tomorrow!';
                detail.textContent = `On ${formatDate(data.hearingDate)}.`;
            } else if (days <= 7) {
                title.textContent  = `📅 Hearing in ${days} days`;
                detail.textContent = `Scheduled for ${formatDate(data.hearingDate)}. Prepare your documents.`;
            } else {
                title.textContent  = `📆 Next Hearing in ${days} days`;
                detail.textContent = `On ${formatDate(data.hearingDate)}.`;
            }
        }
    }

    // History Timeline
    renderTimeline(data);

    // Documents
    renderDocuments(data);

    // Notes
    renderNotes(data);

    // Update form defaults
    document.getElementById('updateStatus').value      = data.status;
    document.getElementById('updateHearingDate').value = data.hearingDate ? data.hearingDate.split('T')[0] : '';

    lucide.createIcons();
    fetchQRCode();
}

function renderTimeline(data) {
    const timeline   = document.getElementById('historyTimeline');
    const countBadge = document.getElementById('historyCount');
    timeline.innerHTML = '';

    const entries = data.history || [];
    if (countBadge) countBadge.textContent = `${entries.length} update${entries.length !== 1 ? 's' : ''}`;

    if (entries.length === 0) {
        // Show creation as first event
        timeline.innerHTML = `
            <div class="relative pl-10 animate-slide-in-left">
                <div class="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-[#00ED64]/20 border-2 border-[#00ED64]/50 flex items-center justify-center z-10">
                    <span class="w-2 h-2 rounded-full bg-[#00ED64]"></span>
                </div>
                <div>
                    <p class="text-xs font-black dark:text-white">Case Registered</p>
                    <p class="text-[10px] font-medium text-slate-400 dark:text-[#889397] mt-0.5">${formatDate(data.createdAt)} · Created by ${data.createdBy?.name || 'System'}</p>
                </div>
            </div>`;
        return;
    }

    // Newest first
    entries.slice().reverse().forEach((entry, idx) => {
        const sc    = STATUS_CONFIG[entry.status] || STATUS_CONFIG['Pending'];
        const delay = idx * 0.06;
        timeline.innerHTML += `
            <div class="relative pl-10 animate-slide-in-left" style="animation-delay:${delay}s;opacity:0;animation-fill-mode:forwards">
                <div class="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-white dark:bg-[#001E2B] border-2 border-[#E8EDEB] dark:border-[#1C2D38] flex items-center justify-center z-10">
                    <span class="w-2 h-2 rounded-full ${sc.dot}"></span>
                </div>
                <div class="p-3.5 bg-slate-50 dark:bg-[#023448]/30 border border-[#E8EDEB] dark:border-[#1C2D38] rounded-xl">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <span class="inline-flex items-center gap-1.5 px-2 py-1 text-[9px] font-black uppercase tracking-widest rounded ${sc.badge}">
                            <span class="w-1 h-1 rounded-full ${sc.dot}"></span>${entry.status}
                        </span>
                        <span class="text-[9px] font-bold text-slate-400 uppercase tracking-widest">${new Date(entry.updatedAt).toLocaleString('en-IN', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}</span>
                    </div>
                    <p class="text-xs text-slate-600 dark:text-[#889397] font-medium">
                        Updated by <span class="font-bold dark:text-white">${entry.updatedBy?.name || 'System'}</span>
                        ${entry.hearingDate ? `· Next hearing: <span class="font-bold dark:text-white">${formatDate(entry.hearingDate)}</span>` : ''}
                    </p>
                </div>
            </div>`;
    });

    // Case creation at bottom
    timeline.innerHTML += `
        <div class="relative pl-10" style="opacity:0.7">
            <div class="absolute left-0 top-1.5 w-6 h-6 rounded-full bg-[#00ED64]/10 border-2 border-[#00ED64]/30 flex items-center justify-center z-10">
                <span class="w-2 h-2 rounded-full bg-[#00ED64]"></span>
            </div>
            <div>
                <p class="text-xs font-black dark:text-white">Case Registered</p>
                <p class="text-[10px] font-medium text-slate-400 dark:text-[#889397] mt-0.5">${formatDate(data.createdAt)} · Created by ${data.createdBy?.name || 'System'}</p>
            </div>
        </div>`;
}

function renderDocuments(data) {
    const docsList = document.getElementById('documentsList');
    const countEl  = document.getElementById('docCount');
    docsList.innerHTML = '';

    const docs = data.documents || [];
    if (countEl) countEl.textContent = docs.length;

    if (docs.length === 0) {
        docsList.innerHTML = `<p class="text-[10px] font-bold text-slate-400 dark:text-[#889397] uppercase tracking-widest text-center py-4">No documents attached yet</p>`;
        return;
    }

    docs.forEach(doc => {
        docsList.innerHTML += `
            <a href="${doc.url}" target="_blank" rel="noreferrer"
                class="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-[#023448]/30 border border-[#E8EDEB] dark:border-[#1C2D38] rounded-xl group hover:border-[#00ED64] transition-all">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="p-1.5 bg-white dark:bg-[#001E2B] border border-[#E8EDEB] dark:border-[#1C2D38] rounded-lg group-hover:bg-[#00ED64]/10 transition-colors flex-shrink-0">
                        <i data-lucide="file-text" width="13" height="13" class="text-slate-400 group-hover:text-[#00ED64]"></i>
                    </div>
                    <div class="min-w-0">
                        <span class="font-bold text-xs text-slate-700 dark:text-slate-300 group-hover:text-[#00ED64] transition-colors block truncate">${doc.name}</span>
                        <span class="text-[9px] text-slate-400 uppercase tracking-widest">${doc.uploadedAt ? formatDate(doc.uploadedAt) : ''}</span>
                    </div>
                </div>
                <i data-lucide="external-link" width="13" height="13" class="text-slate-300 group-hover:text-[#00ED64] flex-shrink-0 ml-2"></i>
            </a>`;
    });
}

function renderNotes(data) {
    const list = document.getElementById('notesList');
    if (!list) return;
    
    list.innerHTML = '';
    const notes = data.notes || [];

    if (notes.length === 0) {
        list.innerHTML = `<p class="text-[10px] font-bold text-slate-400 dark:text-[#889397] uppercase tracking-widest text-center py-4">No notes added</p>`;
        return;
    }

    const user = getUser();

    notes.forEach(note => {
        const isMyNote = user && user.role === 'admin'; // Allow admin to delete
        list.innerHTML += `
            <div class="p-3 bg-slate-50 dark:bg-[#023448]/30 border border-[#E8EDEB] dark:border-[#1C2D38] rounded-xl relative group">
                <p class="text-xs text-slate-600 dark:text-slate-300 font-medium mb-2">${note.content}</p>
                <div class="flex items-center justify-between mt-1">
                    <span class="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        ${note.createdBy?.name || 'User'} · ${formatDate(note.createdAt)}
                    </span>
                    ${isMyNote ? `<button onclick="deleteNote('${note._id}')" class="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-500 transition-opacity"><i data-lucide="trash-2" width="12" height="12"></i></button>` : ''}
                </div>
            </div>
        `;
    });
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

async function fetchQRCode() {
    try {
        const res = await fetch(`/api/cases/${CASE_ID}/qr`);
        if (res.ok) {
            const data = await res.json();
            document.getElementById('qrLoading').classList.add('hidden');
            const qrImg = document.getElementById('qrImage');
            qrImg.src = data.qrCode;
            qrImg.classList.remove('hidden');
        }
    } catch (err) {
        console.error('QR fetch error:', err);
    }
}

function setupPermissions() {
    const user = getUser();
    if (!user) return;

    // Show chat button
    const chatBtn = document.getElementById('chatTrigger');
    if (chatBtn) { chatBtn.classList.remove('hidden'); chatBtn.classList.add('flex'); }

    if (user.role === 'admin' || user.role === 'court_staff') {
        document.getElementById('managementCard').classList.remove('hidden');
        document.getElementById('uploadDocForm').classList.remove('hidden');
        document.getElementById('notesCard').classList.remove('hidden');
    }
}

async function handleUpdateStatus(e) {
    e.preventDefault();
    const token       = getToken();
    const status      = document.getElementById('updateStatus').value;
    const hearingDate = document.getElementById('updateHearingDate').value;
    const btn         = document.getElementById('updateBtn');
    const btnText     = document.getElementById('updateBtnText');

    btn.disabled      = true;
    btnText.textContent = 'Saving…';

    try {
        const res = await fetch(`/api/cases/update-status/${CASE_ID}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ status, hearingDate })
        });
        if (res.ok) {
            toastSuccess('Status Updated', `Case status changed to "${status}".`);
            fetchCaseDetails();
        } else {
            toastError('Update Failed', 'Could not update the case status.');
        }
    } catch {
        toastError('Network Error', 'Unable to connect. Please try again.');
    } finally {
        btn.disabled        = false;
        btnText.textContent = 'Save Changes';
    }
}

async function handleUploadDoc(e) {
    e.preventDefault();
    const token = getToken();
    const name  = document.getElementById('docName').value.trim();
    const url   = document.getElementById('docUrl').value.trim();

    if (!name || !url) { toastWarning('Missing Fields', 'Please enter both document name and URL.'); return; }

    try {
        const res = await fetch(`/api/cases/${CASE_ID}/documents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ name, url })
        });
        if (res.ok) {
            document.getElementById('docName').value = '';
            document.getElementById('docUrl').value  = '';
            toastSuccess('Document Attached', `"${name}" has been added to this case.`);
            fetchCaseDetails();
        } else {
            toastError('Upload Failed', 'Could not attach this document.');
        }
    } catch {
        toastError('Network Error', 'Unable to connect. Please try again.');
    }
}

async function handleAddNote(e) {
    e.preventDefault();
    const token = getToken();
    const content = document.getElementById('noteContent').value.trim();

    if (!content) return;

    try {
        const res = await fetch(`/api/cases/${CASE_ID}/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ content })
        });
        if (res.ok) {
            document.getElementById('noteContent').value = '';
            toastSuccess('Note Added', 'Internal note has been saved.');
            fetchCaseDetails();
        } else {
            toastError('Failed', 'Could not add note.');
        }
    } catch {
        toastError('Error', 'Network connection failed.');
    }
}

async function deleteNote(noteId) {
    if (!confirm('Are you sure you want to delete this note?')) return;
    
    const token = getToken();
    try {
        const res = await fetch(`/api/cases/${CASE_ID}/notes/${noteId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            toastSuccess('Note Deleted', 'Internal note removed.');
            fetchCaseDetails();
        } else {
            toastError('Failed', 'Could not delete note.');
        }
    } catch {
        toastError('Error', 'Network connection failed.');
    }
}

/** ───────── CHAT (Socket.IO) ───────── **/

function initSocket() {
    if (socket) return;
    socket = io();
    socket.emit('join_case', CASE_ID);
    socket.on('new_message', (msg) => appendMessage(msg));
}

async function fetchMessages() {
    const token = getToken();
    if (!token) return;
    try {
        const res = await fetch(`/api/chat/${CASE_ID}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const messages = await res.json();
            renderMessages(messages);
        }
    } catch (err) {
        console.error('Chat fetch error:', err);
    }
}

function renderMessages(messages) {
    const container = document.getElementById('chatMessages');
    if (messages.length === 0) {
        container.innerHTML = `<div class="flex flex-col items-center justify-center h-full gap-3 text-center py-16">
            <div class="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                <i data-lucide="message-circle" width="22" height="22" class="text-slate-400"></i>
            </div>
            <p class="text-sm font-bold text-slate-500 dark:text-slate-400">No messages yet</p>
            <p class="text-xs text-slate-400">Start the conversation about this case.</p>
        </div>`;
        lucide.createIcons();
        return;
    }
    container.innerHTML = '';
    messages.forEach(msg => appendMessage(msg));
}

function appendMessage(msg) {
    const container = document.getElementById('chatMessages');
    const user      = getUser();
    if (!user) return;

    const existing = document.getElementById(`msg-${msg._id}`);
    if (existing) return;

    const isMe  = msg.sender._id === user.id || msg.sender._id === user._id;
    const time  = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const msgHtml = `
        <div id="msg-${msg._id}" class="flex ${isMe ? 'justify-end' : 'justify-start'} animate-fade-in">
            <div class="max-w-[80%]">
                <p class="text-[9px] font-black uppercase tracking-widest mb-1 ${isMe ? 'text-right text-[#00ED64]' : 'text-[#889397]'}">
                    ${msg.sender.name} · ${msg.sender.role?.replace('_', ' ') || ''}
                </p>
                <div class="${isMe ? 'bg-[#00ED64]/10 border border-[#00ED64]/20 rounded-l-xl rounded-tr-xl' : 'bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-r-xl rounded-tl-xl'} px-4 py-3">
                    <p class="text-sm font-medium dark:text-white leading-relaxed">${msg.content}</p>
                </div>
                <p class="text-[8px] mt-1 font-bold text-slate-400 uppercase ${isMe ? 'text-right' : ''}">${time}</p>
            </div>
        </div>`;

    // Clear "no messages" placeholder
    if (container.querySelector('div[class*="justify-center"]')) {
        container.innerHTML = '';
    }

    container.insertAdjacentHTML('beforeend', msgHtml);
    container.scrollTop = container.scrollHeight;
}

async function handleChatSubmit(e) {
    e.preventDefault();
    const input   = document.getElementById('chatInput');
    const content = input.value.trim();
    const user    = getUser();

    if (!content) return;
    if (!socket) {
        toastWarning('Not Connected', 'Please open the chat to establish a connection first.');
        return;
    }
    if (!user) {
        toastError('Not Logged In', 'You must be signed in to send messages.');
        return;
    }

    socket.emit('send_message', {
        caseId:   CASE_ID,
        senderId: user.id || user._id,
        content
    });
    input.value = '';
}
