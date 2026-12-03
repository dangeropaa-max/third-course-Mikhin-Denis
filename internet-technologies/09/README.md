# 1.
    Реализована операция выдачи книги пользователю. Она требует двух связанных  sql- запросов.
    1. Уменьшени количества доступных экземплятров книги на 1 .
    2. Запись факта выдачи в журнал.
    Эти изменения должны применяться атомарно. Если если первая операция выыполниться, а вторая завершится ошибкой, данные окажутся в некорректном состоянии. Книга пропадет из фонда, но в журнале не будет записано кто её забрал.

# 2.
   CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    year INTEGER NOT NULL,
    available INTEGER NOT NULL DEFAULT 1,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0)
);

   CREATE TABLE IF NOT EXISTS loans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    reader_name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);
    CHECK(quantity >= 0) - остаток не может быть отрицательный
    FOREIGN KEY (book_id) - выдача ссылается на существующую книгу
    ON DELETE CASCADE - автоматическое удаление истории книги при её удалении 

# 3.
    После успешной операции должны сохраняться:
        Количество доступных экземпляров каждой книги >= 0
        Каждая запись в таблице loans ссылается на существующую книгу
        Сумма остатков и количества выданных экземпляров остаётся постоянной при отсутствии безвозвратных списаний.

# 4.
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

    Если в issueBookTx возникнет исключение, то better-sqlite3 автоматически выполняет ROLLBACK. Если без ошибки, то выполнится COMMIT.
# 5.
            {
            "id": 1,
            "title": "Мастер и Маргарита",
            "author": "Булгаков",
            "year": 1967,
            "available": true,
            "quantity": 4
        }

            {
            "error": "Имя читателя обязательно"
        }
# 6.
    Смотреть папку Screen. Screen1 до успешной, Screen2 после. Screen3 сбой.
# 7.
    Screen4 до, screen5 после.
# 8.
    Screen6-Screen9         
# 9. 
    В браузере имеется базовая защита от опечаток( поля required), но легко обходится через прямые HTTP-запросы.
    В сервере Есть проверка на наличие книги через changes != 1. Возращает 400 и 409
    В базе данных check(quantity >= 0), foreign key. Если серверный код содержит ошибку,то база не сохранить эти данные.