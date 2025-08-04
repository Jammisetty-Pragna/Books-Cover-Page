require('dotenv').config();
const express = require('express');
const methodOverride = require('method-override');
const axios = require('axios');
const { Pool } = require('pg');

const app = express();
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

// Middleware
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));

// Function to fetch book cover image
async function fetchBookCover(title) {
    try {
        const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}`;
        const response = await axios.get(url);

        if (response.data.docs.length > 0 && response.data.docs[0].cover_i) {
            return `https://covers.openlibrary.org/b/id/${response.data.docs[0].cover_i}-M.jpg`;
        }
        return '/default-cover.jpg'; // Default image if no cover found
    } catch (error) {
        console.error('Error fetching book cover:', error);
        return '/default-cover.jpg';
    }
}

// GET - Home Page (Display books)
app.get('/', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM books ORDER BY id DESC');
        const booksWithCovers = await Promise.all(result.rows.map(async (book) => {
            book.cover_url = await fetchBookCover(book.title);
            return book;
        }));
        res.render('index', { books: booksWithCovers });
    } catch (error) {
        console.error("Database Error:", error.message);
        res.send("Error loading books.");
    }
});

// GET - Add Book Form
app.get('/books/new', (req, res) => {
    res.render('addbook');
});

// POST - Add a New Book
app.post('/books', async (req, res) => {
    const { title, author, rating, date_read, review } = req.body;
    try {
        await pool.query(
            'INSERT INTO books (title, author, rating, date_read, review) VALUES ($1, $2, $3, $4, $5)',
            [title, author, rating, date_read, review]
        );
        res.redirect('/');
    } catch (error) {
        console.error('Error adding book:', error.message);
        res.send("Error adding book.");
    }
});

// GET - Edit Book Form
app.get('/books/:id/edit', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM books WHERE id = $1', [req.params.id]);
        if (result.rows.length === 0) return res.send("Book not found.");
        res.render('updateBook', { book: result.rows[0] });
    } catch (error) {
        res.send("Error loading edit form.");
    }
});

// PUT - Update Book
app.put('/books/:id', async (req, res) => {
    const { title, author, rating, date_read, review } = req.body;
    try {
        await pool.query(
            'UPDATE books SET title = $1, author = $2, rating = $3, date_read = $4, review = $5 WHERE id = $6',
            [title, author, rating, date_read, review, req.params.id]
        );
        res.redirect('/');
    } catch (error) {
        console.error("Error updating book:", error.message);
        res.send("Error updating book.");
    }
});

// DELETE - Remove Book
app.delete('/books/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM books WHERE id = $1', [req.params.id]);
        res.redirect('/');
    } catch (error) {
        console.error("Error deleting book:", error.message);
        res.send("Error deleting book.");
    }
});

// Server Start
app.listen(3000, () => console.log("🚀 Server running on http://localhost:3000"));
