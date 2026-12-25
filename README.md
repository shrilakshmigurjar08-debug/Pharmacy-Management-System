# Pharmacy Database Management System (PDMS)

A web-based Pharmacy ERP and Database Management System designed to streamline pharmacy operations, automate inventory tracking, manage patient records, and log point-of-sale (POS) transactions.

---

## 📋 Overview

Managing a pharmacy requires accurate tracking of medications, expiration dates, supplier shipments, and sensitive patient records. This system replaces manual ledger-keeping and fragmented spreadsheets with a centralized, normalized relational database. Every sale automatically updates inventory stock levels in real time and maintains a secure audit trail of administrative actions.

---

## ✨ Key Features

* **Role-Based Authentication:** Secure login and session management with `Admin` and `Staff` access controls (`authGuard` and `adminGuard`) using `bcryptjs` password hashing.
* **Real-Time Dashboard:** Displays daily total sales, low-stock alerts (`stock_quantity < 10`), and alerts for medicines expiring within 30 days.
* **Inventory Management:** Full CRUD operations for the medicine catalog, including generic names, categories, dosages, pricing, stock quantities, and expiry dates.
* **Point of Sale (POS) & Billing:** Search medicines by brand or generic name, process customer sales, generate itemized bill previews, and automatically deduct sold quantities from stock via SQL triggers and backend logic.
* **Customer & Supplier Management:** Maintain centralized records of customers (Admin-restricted CRUD) and pharmaceutical suppliers linked to medicines.
* **Reporting:** Generate chronological sales reports and 30-day medication expiry reports.

---

## 🛠️ Tech Stack

* **Backend:** Node.js, Express.js (`express`, `express-session`, `body-parser`)
* **Database:** MySQL (`mysql2/promise`)
* **Security:** `bcryptjs` for password hashing
* **Frontend:** HTML, CSS, Vanilla JavaScript (served statically from `/public`)

---

## 🗄️ Database Schema

The MySQL database (`medicine_db`) consists of 7 normalized tables and an automated inventory trigger:

1. `Employees` — Stores staff credentials and roles (`Admin`, `Staff`).
2. `Medicines` — Stores drug details, pricing, stock counts, and expiry dates.
3. `Suppliers` — Stores vendor names, contact details, and addresses.
4. `Medicine_Suppliers` — Junction table mapping many-to-many relationships between medicines and suppliers.
5. `Customers` — Stores patient/customer contact details.
6. `Sales` — Logs billing headers, timestamps, total amounts, and foreign keys to customers and employees.
7. `Sale_Details` — Logs line-item medicine quantities and prices per sale.
8. **Trigger (`update_stock_after_sale`):** Automatically decrements `stock_quantity` in `Medicines` after a new row is inserted into `Sale_Details`.

---

## 🚀 Getting Started

### Prerequisites

* [Node.js](https://nodejs.org "Node.js official download") (v16 or higher recommended)
* [MySQL Server](https://mysql.com "MySQL Community Downloads") (or XAMPP/phpMyAdmin)

### Installation & Setup

1. **Clone the repository**
   ```bash
   git clone <your-repository-url>
   cd pharmacy-management-system
   ```

2. **Install dependencies**
   ```bash
   npm install express mysql2 bcryptjs body-parser express-session
   ```

3. **Set up the MySQL Database**
   * Open MySQL or phpMyAdmin and create a database named `medicine_db`:
     ```sql
     CREATE DATABASE medicine_db;
     USE medicine_db;
     ```
   * Run the `CREATE TABLE` statements for `Employees`, `Medicines`, `Suppliers`, `Medicine_Suppliers`, `Customers`, `Sales`, and `Sale_Details`.
   * Create the stock update trigger:
     ```sql
     DELIMITER //
     CREATE TRIGGER update_stock_after_sale
     AFTER INSERT ON Sale_Details
     FOR EACH ROW
     BEGIN
         UPDATE Medicines
         SET stock_quantity = stock_quantity - NEW.quantity
         WHERE medicine_id = NEW.medicine_id;
     END;
     //
     DELIMITER ;
     ```

4. **Configure Database Connection**
   Update the MySQL connection pool credentials in your server file (`server.js` / `app.js`):
   ```javascript
   const db = mysql.createPool({
       host: 'localhost',
       user: 'root',
       password: '', // Add your MySQL password here
       database: 'medicine_db'
   });
   ```

5. **Run the Application**
   ```bash
   node server.js
   ```
   Open your browser and navigate to `http://localhost:3000`.

---

## 📂 Project Structure

```text
├── public/                 # Static frontend files
│   ├── login.html          # Employee login page
│   ├── dashboard.html      # Main overview & alerts
│   ├── inventory.html      # Medicine catalog CRUD
│   ├── sales.html          # POS billing & invoice preview
│   ├── suppliers.html      # Supplier management
│   ├── customers.html      # Customer management
│   └── reports.html        # Sales & expiry reports
├── schema.sql              # Database tables and triggers
├── server.js               # Express server & API routes
└── package.json
```

---

## 🔌 API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/login` | Public | Authenticates employee and initializes session |
| `GET` | `/logout` | Authenticated | Destroys active session |
| `GET` | `/dashboard-data` | Authenticated | Fetches low stock, expiring medicines, and daily sales |
| `GET / POST` | `/medicines` | Authenticated | Retrieves all medicines or adds a new medicine |
| `PUT / DELETE` | `/medicines/:id` | Authenticated | Updates or deletes a specific medicine |
| `GET / POST` | `/suppliers-data`, `/suppliers` | Authenticated | Retrieves or adds suppliers |
| `GET / POST` | `/customers-data`, `/customers` | Admin | Retrieves or adds customers |
| `PUT / DELETE` | `/customers/:id` | Admin | Updates or deletes customer records |
| `POST` | `/sales` | Authenticated | Processes a sale and logs line items |
| `GET` | `/reports/sales` | Authenticated | Retrieves chronological sales history |
| `GET` | `/reports/expiry` | Authenticated | Retrieves medicines expiring within 30 days |
| `GET` | `/search-medicines` | Authenticated | Searches medicines by name or generic name |

---
