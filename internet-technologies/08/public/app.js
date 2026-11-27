const state = {
    books: [],
    pagination: null,
    isLoading: false,
    error: null,
    filters: {
        search: '',
        available: '',
        sort: 'id',
        order: 'asc',
        page: 1,
        limit: 10,
    },
};

const formEl = document.getElementById('book-form');
const titleInput = document.getElementById('title-input');
const authorInput = document.getElementById('author-input');
const yearInput = document.getElementById('year-input');
const formErrorEl = document.getElementById('form-error');

const searchInput = document.getElementById('search-input');
const availableFilter = document.getElementById('available-filter');
const sortSelect = document.getElementById('sort-select');
const orderSelect = document.getElementById('order-select');
const limitSelect = document.getElementById('limit-select');

const reloadBtn = document.getElementById('reload-btn');
const statusEl = document.getElementById('status');
const booksListEl = document.getElementById('books-list');

const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const pageInfo = document.getElementById('page-info');

async function request(url, options = {}) {
    const response = await fetch(url, options);

    if (!response.ok) {
        let message = 'HTTP ' + response.status;
        try {
            const data = await response.json();
            message = data.error || message;
        } catch {
            
        }
        throw new Error(message);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

function buildUrl() {
    const params = new URLSearchParams({
        sort: state.filters.sort,
        order: state.filters.order,
        page: String(state.filters.page),
        limit: String(state.filters.limit),
    });

    if (state.filters.search.trim()) {
        params.set('search', state.filters.search.trim());
    }

    if (state.filters.available !== '') {
        params.set('available', state.filters.available);
    }

    return '/api/books?' + params.toString();
}

function createBookCard(book) {
    const card = document.createElement('article');
    card.className = 'book-card';

    const idEl = document.createElement('div');
    idEl.className = 'book-id';
    idEl.textContent = '#' + book.id;

    const titleEl = document.createElement('h3');
    titleEl.textContent = book.title;

    const authorEl = document.createElement('p');
    authorEl.className = 'book-meta';
    authorEl.textContent = book.author;

    const yearEl = document.createElement('p');
    yearEl.className = 'book-meta';
    yearEl.textContent = 'Год: ' + book.year;

    const statusBadge = document.createElement('p');
    statusBadge.className = 'book-status ' + (book.available ? 'available' : 'unavailable');
    statusBadge.textContent = book.available ? 'Доступна' : 'Недоступна';

    const actionsEl = document.createElement('div');
    actionsEl.className = 'book-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.className = 'btn btn-secondary';
    toggleBtn.textContent = book.available ? 'Сделать недоступной' : 'Сделать доступной';
    toggleBtn.addEventListener('click', () => toggleAvailability(book));

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-danger';
    deleteBtn.textContent = 'Удалить';
    deleteBtn.addEventListener('click', () => deleteBook(book));

    actionsEl.append(toggleBtn, deleteBtn);
    card.append(idEl, titleEl, authorEl, yearEl, statusBadge, actionsEl);
    return card;
}

function render() {
    if (state.isLoading) {
        statusEl.className = 'status';
        statusEl.textContent = 'Загрузка...';
        booksListEl.innerHTML = '';
        pageInfo.textContent = '';
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        return;
    }

    if (state.error) {
        statusEl.className = 'status error';
        statusEl.textContent = state.error;
        booksListEl.innerHTML = '';
        pageInfo.textContent = '';
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        return;
    }

    statusEl.className = 'status';
    statusEl.textContent = '';

    booksListEl.innerHTML = '';

    if (state.books.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'empty-message';
        empty.textContent = 'Список пуст.';
        booksListEl.appendChild(empty);
    } else {
        const fragment = document.createDocumentFragment();
        state.books.forEach(b => fragment.appendChild(createBookCard(b)));
        booksListEl.appendChild(fragment);
    }

    if (state.pagination) {
        const { page, pages, total } = state.pagination;
        pageInfo.textContent = `Страница ${page} из ${pages || 1} (всего: ${total})`;
        prevBtn.disabled = page <= 1;
        nextBtn.disabled = page >= pages;
    } else {
        pageInfo.textContent = '';
        prevBtn.disabled = true;
        nextBtn.disabled = true;
    }
}

async function loadBooks() {
    state.isLoading = true;
    state.error = null;
    render();

    try {
        const result = await request(buildUrl());
        state.books = result.items;
        state.pagination = result.pagination;
        state.isLoading = false;
    } catch (error) {
        state.isLoading = false;
        state.error = 'Не удалось загрузить: ' + error.message;
    }

    render();
}

async function createBook(data) {
    await request('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    await loadBooks();
}

async function toggleAvailability(book) {
    try {
        await request('/api/books/' + book.id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ available: !book.available }),
        });
        await loadBooks();
    } catch (error) {
        statusEl.className = 'status error';
        statusEl.textContent = 'Не удалось изменить: ' + error.message;
    }
}

async function deleteBook(book) {
    if (!confirm('Удалить книгу «' + book.title + '»?')) return;

    try {
        await request('/api/books/' + book.id, { method: 'DELETE' });

        // Если на текущей странице была последняя запись — уходим на предыдущую
        if (state.books.length === 1 && state.filters.page > 1) {
            state.filters.page -= 1;
        }

        await loadBooks();
    } catch (error) {
        statusEl.className = 'status error';
        statusEl.textContent = 'Не удалось удалить: ' + error.message;
    }
}

formEl.addEventListener('submit', async (event) => {
    event.preventDefault();

    const title = titleInput.value.trim();
    const author = authorInput.value.trim();
    const year = Number(yearInput.value);

    formErrorEl.textContent = '';

    if (!title || !author) {
        formErrorEl.textContent = 'Заполните название и автора.';
        return;
    }

    if (!Number.isInteger(year) || year < 0 || year > new Date().getFullYear()) {
        formErrorEl.textContent = 'Введите корректный год.';
        return;
    }

    try {
        await createBook({ title, author, year });
        formEl.reset();
    } catch (error) {
        formErrorEl.textContent = error.message;
    }
});

searchInput.addEventListener('input', () => {
    state.filters.search = searchInput.value;
    state.filters.page = 1;
    loadBooks();
});

availableFilter.addEventListener('change', () => {
    state.filters.available = availableFilter.value;
    state.filters.page = 1;
    loadBooks();
});

sortSelect.addEventListener('change', () => {
    state.filters.sort = sortSelect.value;
    state.filters.page = 1;
    loadBooks();
});

orderSelect.addEventListener('change', () => {
    state.filters.order = orderSelect.value;
    state.filters.page = 1;
    loadBooks();
});

limitSelect.addEventListener('change', () => {
    state.filters.limit = Number(limitSelect.value);
    state.filters.page = 1;
    loadBooks();
});

prevBtn.addEventListener('click', () => {
    if (state.filters.page <= 1) return;
    state.filters.page -= 1;
    loadBooks();
});

nextBtn.addEventListener('click', () => {
    if (!state.pagination || state.filters.page >= state.pagination.pages) return;
    state.filters.page += 1;
    loadBooks();
});

reloadBtn.addEventListener('click', loadBooks);

loadBooks();