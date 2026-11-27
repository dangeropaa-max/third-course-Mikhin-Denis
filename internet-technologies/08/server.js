const express = require('express');
const Database = require('better-sqlite3');
const path = require('node:path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new Database('data.db');

db.prepare(`
    CREATE TABLE IF NOT EXISTS books (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        year INTEGER NOT NULL,
        available INTEGER NOT NULL DEFAULT 1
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

app.get('/api/info', (req, res) => {
    const count = db.prepare('SELECT COUNT(*) AS count FROM books').get();
    res.json({
        name: 'Books API',
        version: 3,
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
    const available = req.body.available === undefined
        ? true
        : Boolean(req.body.available);

    if (!title || !author) {
        return res.status(400).json({
            error: 'title and author are required'
        });
    }

    if (!Number.isInteger(year) || year < 0 || year > new Date().getFullYear()) {
        return res.status(400).json({
            error: 'year must be a valid number'
        });
    }

    const result = db.prepare(
        'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)'
    ).run(title, author, year, available ? 1 : 0);

    const created = db.prepare('SELECT * FROM books WHERE id = ?')
        .get(result.lastInsertRowid);

    res.status(201).json(toBook(created));
});

app.patch('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);

    const current = db.prepare('SELECT * FROM books WHERE id = ?').get(id);

    if (!current) {
        return res.status(404).json({ error: 'Not found' });
    }

    const title = req.body.title === undefined
        ? current.title
        : String(req.body.title).trim();

    const author = req.body.author === undefined
        ? current.author
        : String(req.body.author).trim();

    const year = req.body.year === undefined
        ? current.year
        : Number(req.body.year);

    const available = req.body.available === undefined
        ? current.available
        : (req.body.available ? 1 : 0);

    if (!title || !author) {
        return res.status(400).json({
            error: 'title and author cannot be empty'
        });
    }

    if (!Number.isInteger(year) || year < 0 || year > new Date().getFullYear()) {
        return res.status(400).json({
            error: 'year must be a valid number'
        });
    }

    db.prepare(
        'UPDATE books SET title = ?, author = ?, year = ?, available = ? WHERE id = ?'
    ).run(title, author, year, available, id);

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