import express from "express";
import session from "express-session";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

const app = express();

const pool = mysql.createPool({
    host: "qzkp8ry756433yd4.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "hp5kv96qd6go6fxd",
    password: "rfv8ruc9kkf7jyk0",
    database: "fizq4mcj27thn5n2",
    connectionLimit: 10,
    waitForConnections: true
});

app.set("view engine", "ejs");
app.set("views", "views");
app.use(express.static("public"));
app.use(express.urlencoded({ extended: true }));

app.use(
    session({
        secret: "secret",
        resave: false,
        saveUninitialized: false
    })
);

async function query(sql, params = []) {
    try {
        const [rows] = await pool.query(sql, params);
        return rows;
    } catch (err) {
        console.error("DATABASE ERROR:", err);
        console.error("SQL:", sql);
        throw err;
    }
}

function requireLogin(req, res, next) {
    if (req.session.loggedIn) return next();
    res.redirect("/login");
}



app.get("/login", (req, res) => {
    res.render("login", { error: null });
});

app.post("/login", async (req, res) => {
    const { username, password } = req.body;

    try {
        const rows = await query(
            `SELECT * FROM users WHERE username = ?`,
            [username]
        );

        if (rows.length === 0) {
            return res.render("login", { error: "Invalid username or password" });
        }

        const user = rows[0];

        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            return res.render("login", { error: "Invalid username or password" });
        }

        req.session.loggedIn = true;
        return res.redirect("/home");

    } catch (err) {
        console.error(err);
        return res.render("login", { error: "Login error." });
    }
});

app.get("/logout", (req, res) => {
    req.session.destroy(() => res.redirect("/login"));
});



app.get("/", (req, res) => {
    if (req.session.loggedIn) return res.redirect("/home");
    res.redirect("/login");
});

app.get("/home", requireLogin, (req, res) => {
    res.render("home");
});


app.get("/authors", requireLogin, async (req, res) => {
    const authors = await query(
        `SELECT authorId, firstName, lastName
         FROM authors
         ORDER BY lastName, firstName`
    );
    res.render("authors", { authors });
});

app.get("/addAuthor", requireLogin, (req, res) => {
    res.render("addAuthor");
});

app.post("/addAuthor", requireLogin, async (req, res) => {
    const { fn, ln, dob, sx, bio } = req.body;

    await query(
        `INSERT INTO authors (firstName, lastName, dob, sex, bio)
         VALUES (?, ?, ?, ?, ?)`,
        [fn, ln, dob || null, sx || null, bio || null]
    );

    res.redirect("/authors");
});

app.get("/updateAuthor", requireLogin, async (req, res) => {
    const { authorId } = req.query;

    const authorInfo = await query(
        `SELECT * FROM authors WHERE authorId = ?`,
        [authorId]
    );

    res.render("updateAuthor", { authorInfo });
});

app.post("/updateAuthor", requireLogin, async (req, res) => {
    const { authorId, fn, ln, dob, sx, bio } = req.body;

    await query(
        `UPDATE authors
         SET firstName = ?, lastName = ?, dob = ?, sex = ?, bio = ?
         WHERE authorId = ?`,
        [fn, ln, dob || null, sx || null, bio || null, authorId]
    );

    res.redirect("/authors");
});

app.get("/deleteAuthor", requireLogin, async (req, res) => {
    const { authorId } = req.query;
    await query(`DELETE FROM authors WHERE authorId = ?`, [authorId]);
    res.redirect("/authors");
});


app.get("/quotes", requireLogin, async (req, res) => {
    const quotes = await query(
        `SELECT q.quoteId,
                q.quote,
                q.category AS categoryName,
                a.firstName,
                a.lastName
         FROM quotes q
         JOIN authors a ON q.authorId = a.authorId
         ORDER BY q.quoteId DESC`
    );

    res.render("quotes", { quotes });
});

app.get("/newQuote", requireLogin, async (req, res) => {
    const authors = await query(
        `SELECT authorId, firstName, lastName
         FROM authors
         ORDER BY lastName, firstName`
    );

    const categories = await query(
        `SELECT DISTINCT category
         FROM quotes
         WHERE category IS NOT NULL AND category <> ''
         ORDER BY category`
    );

    res.render("newQuote", { authors, categories });
});

app.post("/newQuote", requireLogin, async (req, res) => {
    const { quote, authorId, category } = req.body;

    await query(
        `INSERT INTO quotes (quote, authorId, category)
         VALUES (?, ?, ?)`,
        [quote, authorId, category]
    );

    res.redirect("/quotes");
});

app.get("/updateQuote", requireLogin, async (req, res) => {
    const { quoteId } = req.query;

    const [quoteInfo] = await query(
        `SELECT * FROM quotes WHERE quoteId = ?`,
        [quoteId]
    );

    const authors = await query(
        `SELECT authorId, firstName, lastName
         FROM authors
         ORDER BY lastName, firstName`
    );

    const categories = await query(
        `SELECT DISTINCT category
         FROM quotes
         WHERE category IS NOT NULL AND category <> ''
         ORDER BY category`
    );

    res.render("updateQuote", { quoteInfo, authors, categories });
});

app.post("/updateQuote", requireLogin, async (req, res) => {
    const { quoteId, quote, authorId, category } = req.body;

    await query(
        `UPDATE quotes
         SET quote = ?, authorId = ?, category = ?
         WHERE quoteId = ?`,
        [quote, authorId, category, quoteId]
    );

    res.redirect("/quotes");
});

app.get("/deleteQuote", requireLogin, async (req, res) => {
    const { quoteId } = req.query;
    await query(`DELETE FROM quotes WHERE quoteId = ?`, [quoteId]);
    res.redirect("/quotes");
});


app.listen(3000, () => {
    console.log("Express server running");
});



