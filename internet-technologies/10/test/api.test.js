const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../app');
const { createTestDb } = require('./db-test');

async function setupApp() {
    const db = createTestDb();
    const server = createApp(db).listen(0);
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    return { db, server, base };
}

async function teardown({ db, server }) {
    await new Promise(resolve => server.close(resolve));
    db.close();
}

test('GET /api/books: успешное получение списка', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    ctx.db.prepare('INSERT INTO books (title, author, year, quantity) VALUES (?, ?, ?, ?)').run('Книга 1', 'Автор 1', 2000, 5);
    const res = await fetch(ctx.base + '/api/books');
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].title, 'Книга 1');
});

test('GET /api/books/:id: 404 для несуществующей книги', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    const res = await fetch(ctx.base + '/api/books/999');
    assert.equal(res.status, 404);
});

test('POST /api/books: успешное создание', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    const res = await fetch(ctx.base + '/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Новая', author: 'Автор', year: 2020, quantity: 3 })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.title, 'Новая');
    assert.equal(data.quantity, 3);
});

test('POST /api/books: 400 при невалидных данных', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    const res = await fetch(ctx.base + '/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '', author: 'Автор', year: 2020 })
    });
    assert.equal(res.status, 400);
});

test('PATCH /api/books/:id: успешное обновление', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    ctx.db.prepare('INSERT INTO books (id, title, author, year, quantity) VALUES (1, ?, ?, ?, ?)').run('Старая', 'Автор', 2000, 1);
    const res = await fetch(ctx.base + '/api/books/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Обновленная' })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.title, 'Обновленная');
});

test('DELETE /api/books/:id: успешное удаление (204)', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    ctx.db.prepare('INSERT INTO books (id, title, author, year, quantity) VALUES (1, ?, ?, ?, ?)').run('Книга', 'Автор', 2000, 1);
    const res = await fetch(ctx.base + '/api/books/1', { method: 'DELETE' });
    assert.equal(res.status, 204);
    assert.equal(ctx.db.prepare('SELECT * FROM books').all().length, 0);
});

test('GET /api/books: фильтрация и пагинация', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    const insert = ctx.db.prepare('INSERT INTO books (title, author, year, quantity) VALUES (?, ?, ?, ?)');
    for (let i = 1; i <= 12; i++) insert.run(`Книга ${i}`, 'Автор', 2000, i % 2 === 0 ? 1 : 0);
    const res = await fetch(ctx.base + '/api/books?page=2&limit=3');
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.items.length, 3);
    assert.equal(data.pagination.page, 2);
    assert.equal(data.pagination.total, 12);
    assert.equal(data.pagination.pages, 4);
});

test('GET /api/books: 400 при невалидном query', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    const res = await fetch(ctx.base + '/api/books?page=0');
    assert.equal(res.status, 400);
});

test('POST /api/issue: успешная транзакция', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    ctx.db.prepare('INSERT INTO books (id, title, author, year, quantity) VALUES (1, ?, ?, ?, ?)').run('Книга', 'Автор', 2000, 5);
    const res = await fetch(ctx.base + '/api/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: 1, readerName: 'Иван' })
    });
    assert.equal(res.status, 201);
    const book = ctx.db.prepare('SELECT quantity FROM books WHERE id = 1').get();
    assert.equal(book.quantity, 4);
    const loans = ctx.db.prepare('SELECT * FROM loans').all();
    assert.equal(loans.length, 1);
});

test('POST /api/issue: 409 при отсутствии на складе', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    ctx.db.prepare('INSERT INTO books (id, title, author, year, quantity) VALUES (1, ?, ?, ?, ?)').run('Книга', 'Автор', 2000, 0);
    const res = await fetch(ctx.base + '/api/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: 1, readerName: 'Иван' })
    });
    assert.equal(res.status, 409);
    const loans = ctx.db.prepare('SELECT * FROM loans').all();
    assert.equal(loans.length, 0);
});

test('Транзакция: искусственный сбой и полный rollback', async (t) => {
    const ctx = await setupApp();
    t.after(() => teardown(ctx));
    ctx.db.prepare('INSERT INTO books (id, title, author, year, quantity) VALUES (1, ?, ?, ?, ?)').run('Книга', 'Автор', 2000, 5);
    const tx = ctx.db.transaction(() => {
        ctx.db.prepare('UPDATE books SET quantity = quantity - 1 WHERE id = 1').run();
        throw new Error('Сбой');
    });
    assert.throws(() => tx(), /Сбой/);
    const book = ctx.db.prepare('SELECT quantity FROM books WHERE id = 1').get();
    assert.equal(book.quantity, 5);
});