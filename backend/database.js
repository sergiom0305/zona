import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envFilePath = path.join(__dirname, '.env');
if (fs.existsSync(envFilePath)) {
  process.loadEnvFile(envFilePath);
}

const requiredDatabaseVariables = [
  'DB_HOST',
  'DB_USER',
  'DB_PASSWORD',
  'DB_NAME',
];

for (const variable of requiredDatabaseVariables) {
  if (!process.env[variable]) {
    throw new Error(`Falta la variable de entorno ${variable}`);
  }
}

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  queueLimit: 0,
  enableKeepAlive: true,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});

const parseDetails = (details) => {
  if (Array.isArray(details)) return details;
  if (typeof details !== 'string') return [];

  try {
    const parsed = JSON.parse(details);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const mapProduct = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  price: Number(row.price),
  description: row.description,
  details: parseDetails(row.details),
  image: row.image_path || null,
});

const mapRequest = (row) => ({
  id: row.id,
  type: row.request_type === 'loan' ? 'Préstamo' : 'Mercado del hogar',
  productName: row.product_name || null,
  amount: Number(row.amount),
  installments: Number(row.installments),
  monthlyPayment: Number(row.monthly_payment),
  total: Number(row.total),
  status: row.status,
  createdAt: new Date(row.created_at).toISOString(),
});

export const getProducts = async () => {
  const [rows] = await pool.query(
    'SELECT id, name, category, price, description, details, image_path FROM products ORDER BY created_at'
  );
  return rows.map(mapProduct);
};

export const getProductById = async (id) => {
  const [rows] = await pool.query(
    'SELECT id, name, category, price, description, details, image_path FROM products WHERE id = ?',
    [id]
  );
  return rows[0] ? mapProduct(rows[0]) : null;
};

export const createProduct = async (product) => {
  await pool.execute(
    `INSERT INTO products (id, name, category, price, description, details, image_path)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      product.id,
      product.name,
      product.category,
      product.price,
      product.description,
      JSON.stringify(product.details),
      product.image,
    ]
  );
  return product;
};

export const updateProduct = async (id, product) => {
  const [result] = await pool.execute(
    `UPDATE products
     SET name = ?, category = ?, price = ?, description = ?, details = ?, image_path = ?
     WHERE id = ?`,
    [
      product.name,
      product.category,
      product.price,
      product.description,
      JSON.stringify(product.details),
      product.image,
      id,
    ]
  );
  return result.affectedRows > 0;
};

export const deleteProduct = async (id) => {
  const [result] = await pool.execute('DELETE FROM products WHERE id = ?', [id]);
  return result.affectedRows > 0;
};

export const createProfileSession = async (cedula, tokenHash, expiresAt) => {
  await pool.execute(
    'INSERT INTO profile_sessions (token_hash, employee_cedula, expires_at) VALUES (?, ?, ?)',
    [tokenHash, cedula, expiresAt]
  );
};

export const getProfileSession = async (tokenHash) => {
  const [rows] = await pool.query(
    `SELECT employee_cedula
     FROM profile_sessions
     WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP()`,
    [tokenHash]
  );
  return rows[0]?.employee_cedula || null;
};

export const createRequest = async (request) => {
  await pool.execute(
    `INSERT INTO requests (
       id, employee_cedula, request_type, product_id, product_name,
       amount, installments, monthly_payment, total, status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      request.id,
      request.employeeCedula,
      request.requestType,
      request.productId,
      request.productName,
      request.amount,
      request.installments,
      request.monthlyPayment,
      request.total,
      request.status,
    ]
  );
};

export const getRequestsByEmployee = async (cedula) => {
  const [rows] = await pool.query(
    `SELECT id, request_type, product_name, amount, installments,
            monthly_payment, total, status, created_at
     FROM requests
     WHERE employee_cedula = ?
     ORDER BY created_at DESC`,
    [cedula]
  );
  return rows.map(mapRequest);
};
