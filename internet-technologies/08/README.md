# 1.
    npm install
    node seed.js     
    node server.js


    08/
    ├── server.js           Express + SQLite 
    ├── package.json
    ├── package-lock.json
    ├── .gitignore
    ├── data.db   создаётся при запуске
    ├──seed.js         
    ├── public/
    │   ├── index.html      страница
    │   ├── style.css       стили
    │   └──app.js          браузерный JS (fetch)
    │   
    │   
    └── README.md


# 2.    
    GET  /api/info  200 - {name, version, items} / 500
    GET  /api/books  200 - {items, pagination} / 400
    GET /api/books/:id  200 / 400
    POST  /api/books  201 / 400
    PATCH  /api/books/:id  200 / 404 or 400
    DELETE  /api/books/:id  204 / 404

    Параметр  |            Допустимые значения       | По умолчанию     | При ошибке
    search    |строка =< 100 символов,поиск по title | ''               |   400
    available |true/false/ -                         | не задан         |   400
    sort      |id, title, year, author               | id               |   400
    order     |asc, desc                             | asc              |   400
    page      |целые 1-1000000                       | 1                |   400
    limit     |целые 1-50                            | 10               |   400

# 3.


# 4.
    SELECT * FROM books
    WHERE title LIKE ? AND available = ?
    ORDER BY year DESC, id ASC
    LIMIT ? OFFSET ?;
# 5.
    Значения (search, available, limit, offset) передаются параметрами
    (? + .all(...) / .get(...)), а не склейкой строк — SQL-код отделён от данных.

    Имя столбца и направление нельзя передать через ? в SQLite    
# 6. 
    Смотреть скриншоты screen1-screen5
# 7.
    На результаты проверок находяться в папке 7q (у некоторых скриншотов есть два числа, одно отвечает за номер теста, а второе за шаг (условно, 1_1 до теста,а второе после)). 8 тест проходит(после выкл. и вкл. кол-во статей остается).
# 8.
    array.filter() в браузере фильтрует только уже загруженный массив (обычноодну страницу).
     При 10 000 записях часть подходящих останется в базе и не попадёт в результат — фильтр будет неверным, а трафик и память расходуются на весь список.
    Серверная фильтрация делает WHERE/ORDER BY/LIMIT/OFFSET в SQLite и возвращает только нужную страницу + total, поэтому корректна при любом объёме данных.
    