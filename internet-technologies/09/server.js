const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database('data.db');

db.pragma('foreign_keys = ON');

db.prepare(`
    CREATE TABLE IF NOT EXISTS books (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        year INTEGER NOT NULL,
        available INTEGER NOT NULL DEFAULT 1,
        quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0)
    )
`).run();

db.prepare(`
    CREATE TABLE IF NOT EXISTS loans (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        book_id INTEGER NOT NULL,
        reader_name TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    )
`).run();

function toBook(row) {
    return {
        ...row,
        available: Boolean(row.available)
    };
}

function parsePositiveInt(raw, defaultValue, maxValue) {
    if (raw === undefined) return defaultValue;
    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value > maxValue) return null;
    return value;
}

function parseBoolean(raw) {
    if (raw === undefined || raw === '') return undefined;
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return null;
}

const decreaseStock = db.prepare(
    'UPDATE books SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1'
);

const createLoan = db.prepare(
    'INSERT INTO loans (book_id, reader_name) VALUES (?, ?)'
);

const issueBookTx = db.transaction((bookId, readerName) => {
    const stockResult = decreaseStock.run(bookId);
    
    if (stockResult.changes !== 1) {
        throw new Error('OUT_OF_STOCK_OR_NOT_FOUND');
    }

    const loanResult = createLoan.run(bookId, readerName);
    
    return {
        loanId: Number(loanResult.lastInsertRowid),
        bookId,
        readerName
    };
});

app.get('/api/info', (req, res) => {
    const count = db.prepare('SELECT COUNT(*) AS count FROM books').get();
    res.json({
        name: 'Books API',
        version: 4,
        items: count.count
    });
});

app.get('/api/books', (req, res) => {
    const page = parsePositiveInt(req.query.page, 1, 1000000);
    const limit = parsePositiveInt(req.query.limit, 10, 50);
    const available = parseBoolean(req.query.available);
    const search = req.query.search ?? '';
    const sort = req.query.sort ?? 'id';
    const order = req.query.order ?? 'asc';

    const sortColumns = {
        id: 'id',
        title: 'title',
        year: 'year',
        author: 'author'
    };

    if (
        page === null ||
        limit === null ||
        available === null ||
        typeof search !== 'string' ||
        search.length > 100 ||
        !Object.hasOwn(sortColumns, sort) ||
        !['asc', 'desc'].includes(order)
    ) {
        return res.status(400).json({ error: 'Некорректные параметры' });
    }

    const where = [];
    const params = [];

    if (search.trim()) {
        where.push('title LIKE ?');
        params.push('%' + search.trim() + '%');
    }

    if (available !== undefined) {
        where.push('available = ?');
        params.push(available ? 1 : 0);
    }

    const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';

    const total = db.prepare(
        'SELECT COUNT(*) AS total FROM books' + whereSql
    ).get(...params).total;

    const sortSql = sortColumns[sort];
    const orderSql = order.toUpperCase();
    const offset = (page - 1) * limit;

    const rows = db.prepare(
        'SELECT * FROM books' + whereSql +
        ' ORDER BY ' + sortSql + ' ' + orderSql + ', id ASC' +
        ' LIMIT ? OFFSET ?'
    ).all(...params, limit, offset);

    res.json({
        items: rows.map(toBook),
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
        }
    });
});

app.get('/api/loans', (req, res) => {
    const rows = db.prepare(
        'SELECT loans.id, loans.book_id, books.title, loans.reader_name, loans.created_at ' +
        'FROM loans JOIN books ON loans.book_id = books.id ' +
        'ORDER BY loans.id DESC LIMIT 50'
    ).all();
    res.json(rows);
});

app.post('/api/issue', (req, res) => {
    const { bookId, readerName } = req.body ?? {};

    if (!Number.isSafeInteger(bookId) || bookId <= 0) {
        return res.status(400).json({ error: 'Некорректный bookId' });
    }
    if (typeof readerName !== 'string' || !readerName.trim()) {
        return res.status(400).json({ error: 'Имя читателя обязательно' });
    }

    try {
        const result = issueBookTx(bookId, readerName.trim());
        res.status(201).json(result);
    } catch (error) {
        if (error.message === 'OUT_OF_STOCK_OR_NOT_FOUND') {
            return res.status(409).json({ error: 'Книга не найдена или нет в наличии' });
        }
        console.error(error);
        res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
});

app.post('/api/test-rollback', (req, res) => {
    const { bookId } = req.body;
    try {
        db.transaction(() => {
            decreaseStock.run(bookId);
            throw new Error('ИМИТАЦИЯ СБОЯ: транзакция должна откатиться');
        })();
        res.json({ message: 'Ошибка не сработала' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/seed', (req, res) => {
    db.prepare('DELETE FROM loans').run();
    db.prepare('DELETE FROM books').run();
    db.prepare('DELETE FROM sqlite_sequence WHERE name IN ("books", "loans")').run();
    
    const insert = db.prepare('INSERT INTO books (title, author, year, available, quantity) VALUES (?, ?, ?, 1, ?)');
    insert.run('Мастер и Маргарита', 'Булгаков', 1967, 5);
    insert.run('1984', 'Оруэлл', 1949, 2);
    insert.run('Гарри Поттер', 'Роулинг', 1997, 1);
    
    res.json({ message: 'База пересоздана. 3 книги добавлены.' });
});

app.get('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    const row = db.prepare('SELECT * FROM books WHERE id = ?').get(id);

    if (!row) {
        return res.status(404).json({ error: 'Not found' });
    }

    res.json(toBook(row));
});

app.post('/api/books', (req, res) => {
    const title = String(req.body.title ?? '').trim();
    const author = String(req.body.author ?? '').trim();
    const year = Number(req.body.year);
    const available = req.body.available === undefined ? true : Boolean(req.body.available);
    const quantity = req.body.quantity === undefined ? 0 : Number(req.body.quantity);

    if (!title || !author) {
        return res.status(400).json({ error: 'title and author are required' });
    }

    if (!Number.isInteger(year) || year < 0 || year > new Date().getFullYear()) {
        return res.status(400).json({ error: 'year must be a valid number' });
    }

    if (!Number.isInteger(quantity) || quantity < 0) {
        return res.status(400).json({ error: 'quantity must be a non-negative integer' });
    }

    const result = db.prepare(
        'INSERT INTO books (title, author, year, available, quantity) VALUES (?, ?, ?, ?, ?)'
    ).run(title, author, year, available ? 1 : 0, quantity);

    const created = db.prepare('SELECT * FROM books WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json(toBook(created));
});

app.patch('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    const current = db.prepare('SELECT * FROM books WHERE id = ?').get(id);

    if (!current) {
        return res.status(404).json({ error: 'Not found' });
    }

    const title = req.body.title === undefined ? current.title : String(req.body.title).trim();
    const author = req.body.author === undefined ? current.author : String(req.body.author).trim();
    const year = req.body.year === undefined ? current.year : Number(req.body.year);
    const available = req.body.available === undefined ? current.available : (req.body.available ? 1 : 0);
    const quantity = req.body.quantity === undefined ? current.quantity : Number(req.body.quantity);

    if (!title || !author) {
        return res.status(400).json({ error: 'title and author cannot be empty' });
    }

    if (!Number.isInteger(year) || year < 0 || year > new Date().getFullYear()) {
        return res.status(400).json({ error: 'year must be a valid number' });
    }

    if (!Number.isInteger(quantity) || quantity < 0) {
        return res.status(400).json({ error: 'quantity must be a non-negative integer' });
    }

    db.prepare(
        'UPDATE books SET title = ?, author = ?, year = ?, available = ?, quantity = ? WHERE id = ?'
    ).run(title, author, year, available, quantity, id);

    const updated = db.prepare('SELECT * FROM books WHERE id = ?').get(id);
    res.json(toBook(updated));
});

app.delete('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    const result = db.prepare('DELETE FROM books WHERE id = ?').run(id);

    if (result.changes === 0) {
        return res.status(404).json({ error: 'Not found' });
    }

    res.status(204).end();
});

app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
    console.log(`Server started on http://localhost:${PORT}`);
});