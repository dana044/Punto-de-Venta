/**
 * @file db.js
 * @description Configuración de la conexión a la base de datos MySQL.
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 * @version 1.1.0
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'punto_de_venta',
  waitForConnections: true,
  connectionLimit: 10
});

module.exports = pool;
