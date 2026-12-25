const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const bodyParser = require('body-parser');
const session = require('express-session');
const path = require('path');

const app = express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'pharmacy_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

// Connect to MySQL
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'medicine_db'
});

// Guards
function authGuard(req, res, next) {
  if (req.session.user) next();
  else res.redirect('/login.html');
}
function adminGuard(req, res, next) {
  if (req.session.user && req.session.user.role === 'Admin') next();
  else res.status(403).send('Admins only');
}

// Root route
app.get('/', (req, res) => res.redirect('/login.html'));

// Login
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const [rows] = await db.query('SELECT * FROM employees WHERE username = ?', [username]);

  if (rows.length && bcrypt.compareSync(password, rows[0].password_hash)) {
    req.session.user = { id: rows[0].employee_id, role: rows[0].role };
    res.redirect('/dashboard');
  } else res.status(401).send('Invalid credentials');
});

app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login.html')));
app.get('/session-info', (req, res) => res.json(req.session.user || {}));

// Page routes
app.get('/dashboard', authGuard, (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/inventory', authGuard, (req, res) => res.sendFile(path.join(__dirname, 'public', 'inventory.html')));
app.get('/sales', authGuard, (req, res) => res.sendFile(path.join(__dirname, 'public', 'sales.html')));
app.get('/reports', authGuard, (req, res) => res.sendFile(path.join(__dirname, 'public', 'reports.html')));
app.get('/suppliers', authGuard, (req, res) => res.sendFile(path.join(__dirname, 'public', 'suppliers.html')));
app.get('/customers', authGuard, (req, res) => res.sendFile(path.join(__dirname, 'public', 'customers.html')));

// Dashboard data
app.get('/dashboard-data', authGuard, async (req, res) => {
  try {
    const [lowStockRows] = await db.query(
      'SELECT medicine_id, name, stock_quantity FROM medicines WHERE stock_quantity < 10'
    );
    const [expiringRows] = await db.query(
      'SELECT medicine_id, name, expiry_date FROM medicines WHERE expiry_date < CURDATE() + INTERVAL 30 DAY'
    );
    const [sales] = await db.query(
      'SELECT SUM(total_amount) AS total FROM sales WHERE DATE(sale_date)=CURDATE()'
    );

    res.json({
      lowStock: lowStockRows,
      expiringSoon: expiringRows,
      totalSales: sales[0].total || 0
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error fetching dashboard data' });
  }
});

// Medicines CRUD
app.get('/medicines', authGuard, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM medicines');
  res.json(rows);
});
app.post('/medicines', adminGuard, async (req, res) => {
  const { name, generic_name, category, dosage, price, stock_quantity, expiry_date } = req.body;
  await db.query(
    'INSERT INTO medicines (name,generic_name,category,dosage,price,stock_quantity,expiry_date) VALUES (?,?,?,?,?,?,?)',
    [name, generic_name, category, dosage, price, stock_quantity, expiry_date]
  );
  res.send('Medicine added');
});
app.put('/medicines/:id', adminGuard, async (req, res) => {
  const { name, generic_name, category, dosage, price, stock_quantity, expiry_date } = req.body;
  await db.query(
    'UPDATE medicines SET name=?, generic_name=?, category=?, dosage=?, price=?, stock_quantity=?, expiry_date=? WHERE medicine_id=?',
    [name, generic_name, category, dosage, price, stock_quantity, expiry_date, req.params.id]
  );
  res.send('Medicine updated');
});
app.delete('/medicines/:id', adminGuard, async (req, res) => {
  await db.query('DELETE FROM medicines WHERE medicine_id = ?', [req.params.id]);
  res.send('Medicine deleted');
});

// Suppliers
app.get('/suppliers-data', authGuard, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM suppliers');
  res.json(rows);
});
app.post('/suppliers', adminGuard, async (req, res) => {
  const { supplier_name, contact_info, address } = req.body;
  await db.query(
    'INSERT INTO suppliers (supplier_name,contact_info,address) VALUES (?,?,?)',
    [supplier_name, contact_info, address]
  );
  res.send('Supplier added');
});

// Customers CRUD
app.get('/customers-data', authGuard, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM customers');
    res.json(rows);
  } catch (err) {
    console.error('Error fetching customers:', err);
    res.status(500).send('Error fetching customers');
  }
});

// Add new customer
app.post('/customers', authGuard, async (req, res) => {
  try {
    const { name, phone, email } = req.body;

    if (!name || !phone || !email) {
      return res.status(400).send('All fields are required');
    }

    await db.query(
      'INSERT INTO customers (name, phone, email) VALUES (?,?,?)',
      [name, phone, email]
    );
    res.send('Customer added');
  } catch (err) {
    console.error('Error adding customer:', err);
    res.status(500).send('Error adding customer');
  }
});

// Update customer
app.put('/customers/:id', authGuard, async (req, res) => {
  try {
    const { name, phone, email } = req.body;
    await db.query(
      'UPDATE customers SET name=?, phone=?, email=? WHERE customer_id=?',
      [name, phone, email, req.params.id]
    );
    res.send('Customer updated');
  } catch (err) {
    console.error('Error updating customer:', err);
    res.status(500).send('Error updating customer');
  }
});

// Delete customer
app.delete('/customers/:id', authGuard, async (req, res) => {
  try {
    await db.query('DELETE FROM customers WHERE customer_id=?', [req.params.id]);
    res.send('Customer deleted');
  } catch (err) {
    console.error('Error deleting customer:', err);
    res.status(500).send('Error deleting customer');
  }
});

// Lightweight list for dropdowns in Sales form
app.get('/customers-list', authGuard, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT customer_id, name FROM customers');
    res.json(rows);
  } catch (err) {
    console.error('Error fetching customer list:', err);
    res.status(500).send('Error fetching customer list');
  }
});

// Sales
app.post('/sales', authGuard, async (req, res) => {
  const { customer_id, employee_id, items } = req.body;
  let total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const [sale] = await db.query(
    'INSERT INTO sales (customer_id,employee_id,total_amount) VALUES (?,?,?)',
    [customer_id, employee_id, total]
  );

  for (let item of items) {
    await db.query(
      'INSERT INTO sale_details (sale_id,medicine_id,quantity,price) VALUES (?,?,?,?)',
      [sale.insertId, item.medicine_id, item.quantity, item.price]
    );
    // Decrease stock
    await db.query(
      'UPDATE medicines SET stock_quantity = stock_quantity - ? WHERE medicine_id = ?',
      [item.quantity, item.medicine_id]
    );
  }

  res.json({
    sale_id: sale.insertId,
    sale_date: new Date(),
    items: items.map(i => ({
      name: i.name,
      quantity: i.quantity,
      price: i.price,
      total: i.price * i.quantity
    })),
    grand_total: total
  });
});

// Reports
app.get('/reports/sales', authGuard, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM sales ORDER BY sale_date DESC');
  res.json(rows);
});
app.get('/reports/expiry', authGuard, async (req, res) => {
  const [rows] = await db.query('SELECT * FROM medicines WHERE expiry_date < CURDATE() + INTERVAL 30 DAY');
  res.json(rows);
});

// Search medicines
app.get('/search-medicines', authGuard, async (req, res) => {
  const q = req.query.q || '';
  try {
    const [rows] = await db.query(
      'SELECT * FROM medicines WHERE name LIKE ? OR generic_name LIKE ?',
      [`%${q}%`, `%${q}%`]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.listen(3000, () => console.log('Server running on http://localhost:3000'));