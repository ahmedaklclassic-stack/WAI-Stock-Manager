import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const db = new Database("stock_manager.db");

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    barcode TEXT UNIQUE,
    category_id INTEGER,
    purchase_price REAL DEFAULT 0,
    selling_price REAL DEFAULT 0,
    stock_quantity INTEGER DEFAULT 0,
    min_stock_level INTEGER DEFAULT 0,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    balance REAL DEFAULT 0 -- Positive means they owe us, negative means we owe them (credit)
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    address TEXT,
    balance REAL DEFAULT 0 -- Positive means we owe them, negative means they owe us
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shift_id INTEGER,
    supplier_id INTEGER,
    total_amount REAL NOT NULL,
    paid_amount REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shift_id) REFERENCES shifts(id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
  );

  CREATE TABLE IF NOT EXISTS purchase_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    purchase_id INTEGER,
    product_id INTEGER,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    FOREIGN KEY (purchase_id) REFERENCES purchases(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE IF NOT EXISTS financial_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shift_id INTEGER,
    entity_type TEXT NOT NULL, -- 'customer' or 'supplier'
    entity_id INTEGER NOT NULL,
    type TEXT NOT NULL, -- 'payment', 'sale', 'purchase'
    amount REAL NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shift_id) REFERENCES shifts(id)
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL -- 'admin' or 'cashier'
  );

  CREATE TABLE IF NOT EXISTS shifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    end_time DATETIME,
    initial_cash REAL DEFAULT 0,
    expected_cash REAL DEFAULT 0,
    actual_cash REAL,
    difference REAL DEFAULT 0,
    status TEXT DEFAULT 'open',
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shift_id INTEGER,
    customer_id INTEGER,
    total_amount REAL NOT NULL,
    tax_amount REAL DEFAULT 0,
    discount_amount REAL DEFAULT 0,
    payment_method TEXT NOT NULL, -- 'cash', 'visa', 'mixed'
    cash_paid REAL DEFAULT 0,
    visa_paid REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shift_id) REFERENCES shifts(id),
    FOREIGN KEY (customer_id) REFERENCES customers(id)
  );

  CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER,
    product_id INTEGER,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    cost_price REAL NOT NULL,
    FOREIGN KEY (sale_id) REFERENCES sales(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  -- Seed default settings if not exists
  INSERT OR IGNORE INTO settings (key, value) VALUES ('currency', 'EGP');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('tax_enabled', 'true');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('tax_rate', '14');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('store_name', 'WAI Stock Manager');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('manager_balance', '0');

  -- Seed default admin if not exists
  INSERT OR IGNORE INTO users (username, password, role) VALUES ('admin', 'admin', 'admin');
  INSERT OR IGNORE INTO users (username, password, role) VALUES ('cashier', '123', 'cashier');
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Auth Routes
  app.post("/api/auth/login", (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password) as any;
    if (user) {
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // API Routes
  app.get("/api/settings", (req, res) => {
    const settings = db.prepare("SELECT * FROM settings").all();
    const settingsObj = settings.reduce((acc: any, curr: any) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
    res.json(settingsObj);
  });

  app.post("/api/settings", (req, res) => {
    const { settings } = req.body;
    const updateStmt = db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
    const transaction = db.transaction((items) => {
      for (const [key, value] of Object.entries(items)) {
        updateStmt.run(key, String(value));
      }
    });
    transaction(settings);
    res.json({ success: true });
  });

  app.get("/api/products", (req, res) => {
    const products = db.prepare(`
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id
    `).all();
    res.json(products);
  });

  app.post("/api/products", (req, res) => {
    const { name, barcode, category_id, purchase_price, selling_price, stock_quantity, min_stock_level } = req.body;
    const info = db.prepare(`
      INSERT INTO products (name, barcode, category_id, purchase_price, selling_price, stock_quantity, min_stock_level)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, barcode, category_id, purchase_price, selling_price, stock_quantity, min_stock_level);
    res.json({ id: info.lastInsertRowid });
  });

  app.put("/api/products/:id", (req, res) => {
    const { id } = req.params;
    const { name, barcode, category_id, purchase_price, selling_price, stock_quantity, min_stock_level } = req.body;
    db.prepare(`
      UPDATE products 
      SET name = ?, barcode = ?, category_id = ?, purchase_price = ?, selling_price = ?, stock_quantity = ?, min_stock_level = ?
      WHERE id = ?
    `).run(name, barcode, category_id, purchase_price, selling_price, stock_quantity, min_stock_level, id);
    res.json({ success: true });
  });

  app.delete("/api/products/:id", (req, res) => {
    const { id } = req.params;
    db.prepare("DELETE FROM products WHERE id = ?").run(id);
    res.json({ success: true });
  });

  app.get("/api/categories", (req, res) => {
    const categories = db.prepare("SELECT * FROM categories").all();
    res.json(categories);
  });

  app.post("/api/categories", (req, res) => {
    const { name } = req.body;
    const info = db.prepare("INSERT INTO categories (name) VALUES (?)").run(name);
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/customers", (req, res) => {
    const customers = db.prepare("SELECT * FROM customers").all();
    res.json(customers);
  });

  app.post("/api/customers", (req, res) => {
    const { name, phone, email, address } = req.body;
    const info = db.prepare("INSERT INTO customers (name, phone, email, address) VALUES (?, ?, ?, ?)")
      .run(name, phone, email, address);
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/shifts/current", (req, res) => {
    const shift = db.prepare("SELECT * FROM shifts WHERE status = 'open' ORDER BY id DESC LIMIT 1").get();
    res.json(shift || null);
  });

  app.get("/api/shifts/history", (req, res) => {
    const shifts = db.prepare(`
      SELECT s.*, u.username 
      FROM shifts s 
      LEFT JOIN users u ON s.user_id = u.id 
      ORDER BY s.id DESC
    `).all();
    res.json(shifts);
  });

  app.post("/api/shifts/open", (req, res) => {
    const { initial_cash, user_id } = req.body;
    const info = db.prepare("INSERT INTO shifts (initial_cash, user_id, status) VALUES (?, ?, 'open')").run(initial_cash, user_id);
    res.json({ id: info.lastInsertRowid });
  });

  app.post("/api/shifts/close", (req, res) => {
    const { id, actual_cash } = req.body;
    
    const transaction = db.transaction(() => {
      const shift = db.prepare("SELECT * FROM shifts WHERE id = ?").get(id) as any;
      if (!shift) throw new Error("Shift not found");

      const summary = db.prepare(`
        SELECT 
          (SELECT COALESCE(SUM(cash_paid), 0) FROM sales WHERE shift_id = ?) as sales_cash,
          (SELECT COALESCE(SUM(paid_amount), 0) FROM purchases WHERE shift_id = ?) as purchases_cash,
          (SELECT COALESCE(SUM(amount), 0) FROM financial_transactions WHERE shift_id = ? AND entity_type = 'customer' AND type = 'payment') as customer_payments,
          (SELECT COALESCE(SUM(amount), 0) FROM financial_transactions WHERE shift_id = ? AND entity_type = 'supplier' AND type = 'payment') as supplier_payments
      `).get(id, id, id, id) as any;

      const expected_cash = shift.initial_cash + summary.sales_cash + summary.customer_payments - summary.purchases_cash - summary.supplier_payments;
      const difference = actual_cash - expected_cash;

      db.prepare(`
        UPDATE shifts 
        SET end_time = CURRENT_TIMESTAMP, actual_cash = ?, expected_cash = ?, difference = ?, status = 'closed' 
        WHERE id = ?
      `).run(actual_cash, expected_cash, difference, id);

      // Handover to manager: Update manager_balance in settings
      db.prepare("UPDATE settings SET value = CAST(CAST(value AS REAL) + ? AS TEXT) WHERE key = 'manager_balance'")
        .run(actual_cash);
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to close shift" });
    }
  });

  app.post("/api/sales", (req, res) => {
    const { shift_id, customer_id, total_amount, tax_amount, discount_amount, payment_method, cash_paid, visa_paid, items } = req.body;
    
    const transaction = db.transaction(() => {
      const saleInfo = db.prepare(`
        INSERT INTO sales (shift_id, customer_id, total_amount, tax_amount, discount_amount, payment_method, cash_paid, visa_paid)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(shift_id, customer_id, total_amount, tax_amount, discount_amount, payment_method, cash_paid, visa_paid);
      
      const sale_id = saleInfo.lastInsertRowid;
      const totalPaid = cash_paid + visa_paid;
      const debtAmount = total_amount - totalPaid;

      if (!customer_id && debtAmount > 0) {
        throw new Error("لا يسمح بالبيع الآجل للعملاء غير المسجلين. يرجى دفع المبلغ كاملاً.");
      }

      if (customer_id && debtAmount !== 0) {
        db.prepare("UPDATE customers SET balance = balance + ? WHERE id = ?").run(debtAmount, customer_id);
        db.prepare(`
          INSERT INTO financial_transactions (shift_id, entity_type, entity_id, type, amount, description)
          VALUES (?, 'customer', ?, 'sale', ?, ?)
        `).run(shift_id, customer_id, total_amount, `فاتورة بيع رقم ${sale_id}`);
      }
      
      const insertItem = db.prepare(`
        INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, cost_price)
        VALUES (?, ?, ?, ?, ?)
      `);
      
      const updateStock = db.prepare(`
        UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?
      `);
      
      for (const item of items) {
        const product = db.prepare("SELECT purchase_price, stock_quantity FROM products WHERE id = ?").get() as any;
        if (!product) {
          throw new Error(`Product not found: ${item.product_id}`);
        }
        if (product.stock_quantity < item.quantity) {
          throw new Error(`Insufficient stock for product: ${item.product_id}`);
        }
        insertItem.run(sale_id, item.product_id, item.quantity, item.unit_price, product.purchase_price);
        updateStock.run(item.quantity, item.product_id);
      }
      
      return sale_id;
    });
    
    try {
      const sale_id = transaction();
      res.json({ id: sale_id });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to process sale" });
    }
  });

  app.post("/api/purchases", (req, res) => {
    const { shift_id, supplier_id, total_amount, paid_amount, items } = req.body;
    
    const transaction = db.transaction(() => {
      const purchaseInfo = db.prepare(`
        INSERT INTO purchases (shift_id, supplier_id, total_amount, paid_amount)
        VALUES (?, ?, ?, ?)
      `).run(shift_id, supplier_id, total_amount, paid_amount);
      
      const purchase_id = purchaseInfo.lastInsertRowid;
      const debtAmount = total_amount - paid_amount;

      if (supplier_id && debtAmount !== 0) {
        db.prepare("UPDATE suppliers SET balance = balance + ? WHERE id = ?").run(debtAmount, supplier_id);
      }

      if (supplier_id) {
        db.prepare(`
          INSERT INTO financial_transactions (shift_id, entity_type, entity_id, type, amount, description)
          VALUES (?, 'supplier', ?, 'purchase', ?, ?)
        `).run(shift_id, supplier_id, total_amount, `فاتورة شراء رقم ${purchase_id}`);
        
        if (paid_amount > 0) {
           db.prepare(`
            INSERT INTO financial_transactions (shift_id, entity_type, entity_id, type, amount, description)
            VALUES (?, 'supplier', ?, 'payment', ?, ?)
          `).run(shift_id, supplier_id, paid_amount, `سداد فاتورة شراء رقم ${purchase_id}`);
        }
      }
      
      const insertItem = db.prepare(`
        INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_price)
        VALUES (?, ?, ?, ?)
      `);
      
      const updateStock = db.prepare(`
        UPDATE products SET stock_quantity = stock_quantity + ?, purchase_price = ? WHERE id = ?
      `);
      
      for (const item of items) {
        insertItem.run(purchase_id, item.product_id, item.quantity, item.unit_price);
        updateStock.run(item.quantity, item.unit_price, item.product_id);
      }
      
      return purchase_id;
    });
    
    try {
      const purchase_id = transaction();
      res.json({ id: purchase_id });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to process purchase" });
    }
  });

  app.post("/api/products/bulk", (req, res) => {
    const { products } = req.body;
    
    const insertStmt = db.prepare(`
      INSERT INTO products (name, barcode, category_id, purchase_price, selling_price, stock_quantity, min_stock_level)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction((prods) => {
      for (const p of prods) {
        insertStmt.run(
          p.name, 
          p.barcode, 
          p.category_id || null, 
          p.purchase_price || 0, 
          p.selling_price || 0, 
          p.stock_quantity || 0, 
          p.min_stock_level || 0
        );
      }
    });

    try {
      transaction(products);
      res.json({ success: true, count: products.length });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Failed to import products" });
    }
  });

  app.get("/api/suppliers", (req, res) => {
    const suppliers = db.prepare("SELECT * FROM suppliers").all();
    res.json(suppliers);
  });

  app.post("/api/suppliers", (req, res) => {
    const { name, phone, email, address } = req.body;
    const info = db.prepare("INSERT INTO suppliers (name, phone, email, address) VALUES (?, ?, ?, ?)")
      .run(name, phone, email, address);
    res.json({ id: info.lastInsertRowid });
  });

  app.post("/api/transactions", (req, res) => {
    const { shift_id, entity_type, entity_id, amount, description } = req.body;
    
    const transaction = db.transaction(() => {
      // Record the financial transaction
      db.prepare(`
        INSERT INTO financial_transactions (shift_id, entity_type, entity_id, type, amount, description)
        VALUES (?, ?, ?, 'payment', ?, ?)
      `).run(shift_id || null, entity_type, entity_id, amount, description);

      // Update balance
      if (entity_type === 'customer') {
        db.prepare("UPDATE customers SET balance = balance - ? WHERE id = ?").run(amount, entity_id);
      } else {
        db.prepare("UPDATE suppliers SET balance = balance - ? WHERE id = ?").run(amount, entity_id);
      }
    });

    try {
      transaction();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to process transaction" });
    }
  });

  app.get("/api/stats/financial", (req, res) => {
    const customerDebts = db.prepare("SELECT SUM(balance) as total FROM customers WHERE balance > 0").get() as any;
    const supplierDebts = db.prepare("SELECT SUM(balance) as total FROM suppliers WHERE balance > 0").get() as any;
    res.json({
      receivable: customerDebts.total || 0,
      payable: supplierDebts.total || 0
    });
  });
  app.get("/api/transactions/:entity_type/:entity_id", (req, res) => {
    const { entity_type, entity_id } = req.params;
    const transactions = db.prepare(`
      SELECT * FROM financial_transactions 
      WHERE entity_type = ? AND entity_id = ? 
      ORDER BY created_at DESC
    `).all(entity_type, entity_id);
    res.json(transactions);
  });

  app.get("/api/shifts/:id/summary", (req, res) => {
    const { id } = req.params;
    
    const sales = db.prepare(`
      SELECT SUM(cash_paid) as cash, SUM(visa_paid) as visa 
      FROM sales WHERE shift_id = ?
    `).get(id) as any;

    const purchases = db.prepare(`
      SELECT SUM(paid_amount) as cash 
      FROM purchases WHERE shift_id = ?
    `).get(id) as any;

    const customerPayments = db.prepare(`
      SELECT SUM(amount) as cash 
      FROM financial_transactions 
      WHERE shift_id = ? AND entity_type = 'customer' AND type = 'payment'
    `).get(id) as any;

    const supplierPayments = db.prepare(`
      SELECT SUM(amount) as cash 
      FROM financial_transactions 
      WHERE shift_id = ? AND entity_type = 'supplier' AND type = 'payment'
    `).get(id) as any;
    
    res.json({
      sales_cash: sales.cash || 0,
      sales_visa: sales.visa || 0,
      purchases_cash: purchases.cash || 0,
      customer_payments: customerPayments.cash || 0,
      supplier_payments: supplierPayments.cash || 0
    });
  });

  app.get("/api/reports/daily", (req, res) => {
    const sales = db.prepare(`
      SELECT date(created_at) as date, SUM(total_amount) as total, COUNT(*) as count
      FROM sales
      GROUP BY date(created_at)
      ORDER BY date DESC
    `).all();
    res.json(sales);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
