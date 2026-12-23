import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { pool } from './database.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sourcePath = process.env.PRODUCTS_FILE
  || path.join(__dirname, 'data', 'products.json');

const products = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
if (!Array.isArray(products)) {
  throw new Error('El archivo de productos debe contener una lista');
}

const connection = await pool.getConnection();
try {
  await connection.beginTransaction();
  await connection.execute('DELETE FROM products');

  for (const product of products) {
    await connection.execute(
      `INSERT INTO products (
         id, name, category, price, description, details, image_path
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        product.id || randomUUID(),
        product.name,
        product.category,
        Number(product.price),
        product.description,
        JSON.stringify(product.details || []),
        product.image || null,
      ]
    );
  }

  await connection.commit();
  console.log(`Se migraron ${products.length} productos.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await pool.end();
}
