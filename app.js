// CRM Application
const STATUS_CONFIG = {
    NEW: { label: 'NEW', color: '#64748b', title: 'Найден' },
    WARMING: { label: 'WARMING', color: '#f59e0b', title: 'Разогрев' },
    ENGAGED: { label: 'ENGAGED', color: '#3b82f6', title: 'В диалоге' },
    QUALIFIED: { label: 'QUALIFIED', color: '#8b5cf6', title: 'Квалифицирован' },
    OFFERED: { label: 'OFFERED', color: '#ec4899', title: 'Оффер' },
    CONVERTED: { label: 'CONVERTED', color: '#22c55e', title: 'Конвертирован' },
    PASSED: { label: 'PASSED', color: '#ef4444', title: 'Отказ' },
    BLACKLIST: { label: 'BLACKLIST', color: '#1e293b', title: 'Не трогать' }
};

const STATUS_ORDER = ['NEW', 'WARMING', 'ENGAGED', 'QUALIFIED', 'OFFERED', 'CONVERTED', 'PASSED', 'BLACKLIST'];

// State
let contacts = [];
let chats = [];
let currentContactId = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    renderBoard();
    renderTable();
    renderChatsTable();
    renderStats();
    setupEventListeners();
    updateSidebarStats();
});

// Data Management
function loadData() {
    const savedContacts = localStorage.getItem('crm_contacts');
    const savedChats = localStorage.getItem('crm_chats');

    contacts = savedContacts ? JSON.parse(savedContacts) : [];
    chats = savedChats ? JSON.parse(savedChats) : [];
}

function saveData() {
    localStorage.setItem('crm_contacts', JSON.stringify(contacts));
    localStorage.setItem('crm_chats', JSON.stringify(chats));
}

// Navigation
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const view = item.dataset.view;
            switchView(view);
        });
    });

    // Forms
    document.getElementById('contactForm').addEventListener('submit', handleContactSubmit);
    document.getElementById('chatForm').addEventListener('submit', handleChatSubmit);
}

function switchView(viewName) {
    // Update nav
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewName);
    });

    // Update views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(`${viewName}View`).classList.add('active');

    // Update title
    const titles = {
        board: 'Доска контактов',
        list: 'Список контактов',
        chats: 'Чаты для поиска',
        stats: 'Статистика'
    };
    document.getElementById('pageTitle').textContent = titles[viewName];
}

// Board View
function renderBoard() {
    const board = document.getElementById('kanbanBoard');
    board.innerHTML = '';

    STATUS_ORDER.forEach(status => {
        const column = createColumn(status);
        board.appendChild(column);
    });
}

function createColumn(status) {
    const config = STATUS_CONFIG[status];
    const columnContacts = contacts.filter(c => c.status === status);

    const column = document.createElement('div');
    column.className = 'kanban-column';
    column.innerHTML = `
        <div class="kanban-header">
            <h3 style="color: ${config.color}">${config.title}</h3>
            <span class="kanban-count">${columnContacts.length}</span>
        </div>
        <div class="kanban-cards" data-status="${status}">
            ${columnContacts.map(c => createCard(c)).join('')}
        </div>
    `;

    return column;
}

function createCard(contact) {
    const chat = chats.find(c => c.id === contact.sourceChatId);
    const chatName = chat ? chat.title || '@' + chat.username : contact.sourceChatId || '';

    return `
        <div class="kanban-card" onclick="openContactDetail('${contact.id}')">
            <div class="card-header">
                <span class="card-username">@${contact.username}</span>
                ${chatName ? `<span class="card-source">${chatName}</span>` : ''}
            </div>
            <div class="card-meta">
                <span>${contact.name || 'Без имени'}</span>
                <span>${formatDate(contact.createdAt)}</span>
            </div>
            ${contact.nextStep ? `<div class="card-next-step">→ ${contact.nextStep}</div>` : ''}
        </div>
    `;
}

// Table View
function renderTable() {
    const tbody = document.getElementById('contactsTableBody');

    if (contacts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-state">Нет контактов</td></tr>';
        return;
    }

    tbody.innerHTML = contacts.map(contact => {
        const chat = chats.find(c => c.id === contact.sourceChatId);
        const statusConfig = STATUS_CONFIG[contact.status];

        return `
            <tr>
                <td>
                    <strong>@${contact.username}</strong>
                    ${contact.name ? `<br><small>${contact.name}</small>` : ''}
                </td>
                <td>${chat ? chat.title || '@' + chat.username : '-'}</td>
                <td><span class="status-badge" style="background: ${statusConfig.color}">${statusConfig.title}</span></td>
                <td>${contact.lastMessageAt ? formatDate(contact.lastMessageAt) : '-'}</td>
                <td>${contact.nextStep || '-'}</td>
                <td class="actions">
                    <button class="btn btn-small btn-secondary" onclick="openContactDetail('${contact.id}')">Открыть</button>
                    <button class="btn btn-small btn-danger" onclick="deleteContact('${contact.id}')">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

// Chats View
function renderChatsTable() {
    const tbody = document.getElementById('chatsTableBody');

    // Update source dropdown in contact form
    const sourceSelect = document.getElementById('contactSource');
    sourceSelect.innerHTML = '<option value="">Выберите чат</option>' +
        chats.map(chat => `<option value="${chat.id}">${chat.title || '@' + chat.username}</option>`).join('');

    if (chats.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">Нет чатов</td></tr>';
        return;
    }

    const audienceLabels = {
        channel_owners: 'Владельцы каналов',
        earners: 'Исполнители',
        mixed: 'Смешанная'
    };

    const activityLabels = {
        high: 'Высокая',
        medium: 'Средняя',
        low: 'Низкая'
    };

    tbody.innerHTML = chats.map(chat => {
        const contactCount = contacts.filter(c => c.sourceChatId === chat.id).length;

        return `
            <tr>
                <td>
                    <a href="https://t.me/${chat.username}" target="_blank">
                        <strong>@${chat.username}</strong>
                    </a>
                    ${chat.title ? `<br><small>${chat.title}</small>` : ''}
                </td>
                <td>${chat.theme || '-'}</td>
                <td>${audienceLabels[chat.audience] || '-'}</td>
                <td>${activityLabels[chat.activity] || '-'}</td>
                <td>${chat.status}</td>
                <td>${contactCount}</td>
                <td class="actions">
                    <button class="btn btn-small btn-secondary" onclick="editChat('${chat.id}')">✎</button>
                    <button class="btn btn-small btn-danger" onclick="deleteChat('${chat.id}')">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

// Stats View
function renderStats() {
    const total = contacts.length;
    const converted = contacts.filter(c => c.status === 'CONVERTED').length;
    const active = contacts.filter(c => ['WARMING', 'ENGAGED', 'QUALIFIED', 'OFFERED'].includes(c.status)).length;
    const today = contacts.filter(c => isToday(c.createdAt)).length;

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statConversion').textContent = total > 0 ? Math.round(converted / total * 100) + '%' : '0%';
    document.getElementById('statActive').textContent = active;
    document.getElementById('statToday').textContent = today;

    // Funnel
    const funnel = document.getElementById('funnelChart');
    const maxCount = Math.max(...STATUS_ORDER.map(s => contacts.filter(c => c.status === s).length), 1);

    funnel.innerHTML = STATUS_ORDER.map(status => {
        const count = contacts.filter(c => c.status === status).length;
        const config = STATUS_CONFIG[status];
        const width = Math.max((count / maxCount) * 100, 10);

        return `
            <div class="funnel-bar">
                <span class="funnel-label">${config.title}</span>
                <div class="funnel-fill" style="width: ${width}%; background: ${config.color}">
                    ${count}
                </div>
            </div>
        `;
    }).join('');
}

function updateSidebarStats() {
    document.getElementById('totalContacts').textContent = contacts.length;
    document.getElementById('convertedContacts').textContent = contacts.filter(c => c.status === 'CONVERTED').length;
}

// Contact Modal
function openAddContactModal() {
    document.getElementById('contactModalTitle').textContent = 'Добавить контакт';
    document.getElementById('contactForm').reset();
    document.getElementById('contactId').value = '';
    document.getElementById('contactModal').classList.add('active');
}

function closeContactModal() {
    document.getElementById('contactModal').classList.remove('active');
}

function handleContactSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('contactId').value;
    const contactData = {
        username: document.getElementById('contactUsername').value,
        name: document.getElementById('contactName').value,
        sourceChatId: document.getElementById('contactSource').value,
        status: document.getElementById('contactStatus').value,
        nextStep: document.getElementById('contactNextStep').value,
        notes: document.getElementById('contactNotes').value,
        messages: [],
        lastMessageAt: null
    };

    if (id) {
        // Update existing
        const index = contacts.findIndex(c => c.id === id);
        if (index !== -1) {
            contacts[index] = { ...contacts[index], ...contactData };
        }
    } else {
        // Create new
        contacts.push({
            id: generateId(),
            ...contactData,
            createdAt: new Date().toISOString()
        });
    }

    saveData();
    closeContactModal();
    renderBoard();
    renderTable();
    renderStats();
    updateSidebarStats();
}

// Chat Modal
function openAddChatModal() {
    document.getElementById('chatModalTitle').textContent = 'Добавить чат';
    document.getElementById('chatForm').reset();
    document.getElementById('chatId').value = '';
    document.getElementById('chatModal').classList.add('active');
}

function closeChatModal() {
    document.getElementById('chatModal').classList.remove('active');
}

function handleChatSubmit(e) {
    e.preventDefault();

    const id = document.getElementById('chatId').value;
    const chatData = {
        username: document.getElementById('chatUsername').value,
        title: document.getElementById('chatTitle').value,
        theme: document.getElementById('chatTheme').value,
        audience: document.getElementById('chatAudience').value,
        activity: document.getElementById('chatActivity').value,
        moderation: document.getElementById('chatModeration').value,
        status: document.getElementById('chatStatus').value,
        notes: document.getElementById('chatNotes').value,
        commentsCount: 0
    };

    if (id) {
        const index = chats.findIndex(c => c.id === id);
        if (index !== -1) {
            chats[index] = { ...chats[index], ...chatData };
        }
    } else {
        chats.push({
            id: generateId(),
            ...chatData,
            createdAt: new Date().toISOString()
        });
    }

    saveData();
    closeChatModal();
    renderChatsTable();
}

function editChat(chatId) {
    const chat = chats.find(c => c.id === chatId);
    if (!chat) return;

    document.getElementById('chatModalTitle').textContent = 'Редактировать чат';
    document.getElementById('chatId').value = chat.id;
    document.getElementById('chatUsername').value = chat.username;
    document.getElementById('chatTitle').value = chat.title || '';
    document.getElementById('chatTheme').value = chat.theme || '';
    document.getElementById('chatAudience').value = chat.audience;
    document.getElementById('chatActivity').value = chat.activity;
    document.getElementById('chatModeration').value = chat.moderation;
    document.getElementById('chatStatus').value = chat.status;
    document.getElementById('chatNotes').value = chat.notes || '';

    document.getElementById('chatModal').classList.add('active');
}

function deleteChat(chatId) {
    if (!confirm('Удалить чат?')) return;
    chats = chats.filter(c => c.id !== chatId);
    saveData();
    renderChatsTable();
}

// Contact Detail Modal
function openContactDetail(contactId) {
    const contact = contacts.find(c => c.id === contactId);
    if (!contact) return;

    currentContactId = contactId;

    const chat = chats.find(c => c.id === contact.sourceChatId);
    const statusConfig = STATUS_CONFIG[contact.status];

    document.getElementById('contactDetailTitle').textContent = '@' + contact.username;
    document.getElementById('detailUsername').textContent = '@' + contact.username;
    document.getElementById('detailName').textContent = contact.name || '-';
    document.getElementById('detailSource').textContent = chat ? chat.title || '@' + chat.username : '-';
    document.getElementById('detailStatus').textContent = statusConfig.title;
    document.getElementById('detailStatus').style.background = statusConfig.color;
    document.getElementById('detailCreated').textContent = formatDate(contact.createdAt);
    document.getElementById('detailLastMessage').textContent = contact.lastMessageAt ? formatDate(contact.lastMessageAt) : '-';
    document.getElementById('detailNextStep').textContent = contact.nextStep || '-';
    document.getElementById('detailNotes').textContent = contact.notes || '-';

    // Messages
    const messageList = document.getElementById('messageHistory');
    if (contact.messages && contact.messages.length > 0) {
        messageList.innerHTML = contact.messages.map(msg => `
            <div class="message-item">
                <span class="message-time">${formatDate(msg.time)}</span>
                ${msg.text}
            </div>
        `).join('');
    } else {
        messageList.innerHTML = '<p class="empty-state">История пуста</p>';
    }

    document.getElementById('contactDetailModal').classList.add('active');
}

function closeContactDetailModal() {
    document.getElementById('contactDetailModal').classList.remove('active');
    currentContactId = null;
}

function addMessageToHistory() {
    const input = document.getElementById('newMessage');
    const text = input.value.trim();
    if (!text || !currentContactId) return;

    const contact = contacts.find(c => c.id === currentContactId);
    if (!contact) return;

    if (!contact.messages) contact.messages = [];
    contact.messages.push({
        text: text,
        time: new Date().toISOString()
    });
    contact.lastMessageAt = new Date().toISOString();

    saveData();
    input.value = '';

    // Re-render
    openContactDetail(currentContactId);
    renderBoard();
    renderTable();
}

function editCurrentContact() {
    const contact = contacts.find(c => c.id === currentContactId);
    if (!contact) return;

    closeContactDetailModal();

    document.getElementById('contactModalTitle').textContent = 'Редактировать контакт';
    document.getElementById('contactId').value = contact.id;
    document.getElementById('contactUsername').value = contact.username;
    document.getElementById('contactName').value = contact.name || '';
    document.getElementById('contactSource').value = contact.sourceChatId || '';
    document.getElementById('contactStatus').value = contact.status;
    document.getElementById('contactNextStep').value = contact.nextStep || '';
    document.getElementById('contactNotes').value = contact.notes || '';

    document.getElementById('contactModal').classList.add('active');
}

function changeStatus() {
    const contact = contacts.find(c => c.id === currentContactId);
    if (!contact) return;

    const currentIndex = STATUS_ORDER.indexOf(contact.status);
    const nextIndex = (currentIndex + 1) % STATUS_ORDER.length;
    contact.status = STATUS_ORDER[nextIndex];

    saveData();
    openContactDetail(currentContactId);
    renderBoard();
    renderTable();
    renderStats();
    updateSidebarStats();
}

function deleteContact(contactId) {
    if (!confirm('Удалить контакт?')) return;
    contacts = contacts.filter(c => c.id !== contactId);
    saveData();
    renderBoard();
    renderTable();
    renderStats();
    updateSidebarStats();
}

// Utilities
function generateId() {
    return 'id_' + Math.random().toString(36).substr(2, 9);
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

function isToday(dateStr) {
    if (!dateStr) return false;
    const date = new Date(dateStr);
    const today = new Date();
    return date.toDateString() === today.toDateString();
}
