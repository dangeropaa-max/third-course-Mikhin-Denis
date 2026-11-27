// seed.js — создаёт 25 книг, если таблица пустая
const Database = require('better-sqlite3');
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

const count = db.prepare('SELECT COUNT(*) AS c FROM books').get().c;

if (count > 0) {
    console.log('База уже содержит', count, 'записей — seed пропущен');
    process.exit(0);
}

const books = [
    ['Мастер и Маргарита', 'Булгаков', 1967, 1],
    ['Преступление и наказание', 'Достоевский', 1866, 0],
    ['Война и мир', 'Толстой', 1869, 1],
    ['1984', 'Оруэлл', 1949, 1],
    ['Скотный двор', 'Оруэлл', 1945, 0],
    ['Гарри Поттер', 'Роулинг', 1997, 1],
    ['Улисс', 'Джойс', 1922, 1],
    ['Лолита', 'Набоков', 1955, 0],
    ['Тихий Дон', 'Шолохов', 1940, 1],
    ['Доктор Живаго', 'Пастернак', 1957, 0],
    ['Братья Карамазовы', 'Достоевский', 1880, 1],
    ['Анна Каренина', 'Толстой', 1877, 1],
    ['Мёртвые души', 'Гоголь', 1842, 0],
    ['Отцы и дети', 'Тургенев', 1862, 1],
    ['Обломов', 'Гончаров', 1859, 1],
    ['Герой нашего времени', 'Лермонтов', 1840, 0],
    ['Евгений Онегин', 'Пушкин', 1833, 1],
    ['Ревизор', 'Гоголь', 1836, 1],
    ['Вишнёвый сад', 'Чехов', 1904, 0],
    ['Три сестры', 'Чехов', 1901, 1],
    ['На дне', 'Горький', 1902, 1],
    ['Собачье сердце', 'Булгаков', 1925, 0],
    ['Белая гвардия', 'Булгаков', 1925, 1],
    ['Мы', 'Замятин', 1920, 0],
    ['Чевенгур', 'Платонов', 1929, 1],
];

const insert = db.prepare(
    'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)'
);

const insertMany = db.transaction((rows) => {
    for (const r of rows) insert.run(...r);
});

insertMany(books);
console.log('Добавлено', books.length, 'книг');