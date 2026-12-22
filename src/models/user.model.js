/**
 * @file user.model.js
 * @description Modelo de usuarios/empleados adaptado a la 3FN (uso de rol_id).
 * @author Camila Mariné Crespo Zurita (Tester - Programadora XP)
 * @author Dana Carmona Santamaria (Tracker - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 */

const pool = require('../config/db.js');

/**
 * Columnas públicas de `usuarios` con su rol. No incluyen `password`.
 * @constant {string}
 */
const COLUMNAS_PUBLICAS = 'u.id, u.nombre_completo, u.correo, u.rol_id, u.activo, r.nombre AS role_nombre';

/**
 * Columnas internas de autenticación: públicas más el hash `password`.
 * Solo deben usarse para `bcrypt.compare`, nunca para respuestas de la API.
 * @constant {string}
 */
const COLUMNAS_AUTH = `${COLUMNAS_PUBLICAS}, u.password`;

/**
 * Convierte una fila pública de `usuarios` (con join a roles) al formato
 * que usa la aplicación (camelCase). Nunca incluye la contraseña.
 *
 * @function mapRowToUser
 * @param {Object} row - Fila devuelta por MySQL.
 * @returns {Object} Usuario sin contraseña.
 */
function mapRowToUser(row) {
  return {
    id: row.id,
    nombreCompleto: row.nombre_completo,
    correo: row.correo,
    rolId: row.rol_id,
    role: row.role_nombre, // Traído desde la tabla roles mediante JOIN
    activo: !!row.activo
  };
}

/**
 * Convierte una fila interna de autenticación (incluye el hash `password`).
 *
 * @function mapRowToUserAuth
 * @param {Object} row - Fila devuelta por MySQL con la columna `password`.
 * @returns {Object} Usuario con el hash, solo para comparaciones internas.
 */
function mapRowToUserAuth(row) {
  return { ...mapRowToUser(row), password: row.password };
}

/**
 * Crea un nuevo empleado en la base de datos usando rol_id.
 */
async function createUser({ nombreCompleto, correo, password, rolId }) {
  const [result] = await pool.query(
    `INSERT INTO usuarios (nombre_completo, correo, password, rol_id)
     VALUES (?, ?, ?, ?)`,
    [nombreCompleto, correo, password, rolId || 2]
  );

  return getUserById(result.insertId);
}

/**
 * Devuelve todos los empleados registrados incluyendo el nombre de su rol.
 */
async function getAllUsers() {
  const [rows] = await pool.query(`
    SELECT ${COLUMNAS_PUBLICAS}
    FROM usuarios u
    JOIN roles r ON u.rol_id = r.id
    ORDER BY u.id
  `);
  return rows.map(mapRowToUser);
}

/**
 * Busca un empleado por su correo (sin distinguir mayúsculas ni espacios) y
 * devuelve sus datos públicos. No incluye la contraseña.
 *
 * @async
 * @function findUserByCorreo
 * @param {string} correo - Correo a buscar.
 * @returns {Promise<Object|null>} Usuario público o null si no existe.
 */
async function findUserByCorreo(correo) {
  const correoLimpio = String(correo || '').trim().toLowerCase();
  const [rows] = await pool.query(
    `SELECT ${COLUMNAS_PUBLICAS}
     FROM usuarios u
     JOIN roles r ON u.rol_id = r.id
     WHERE LOWER(TRIM(u.correo)) = ? LIMIT 1`,
    [correoLimpio]
  );
  return rows.length ? mapRowToUser(rows[0]) : null;
}

/**
 * Busca un empleado por su correo para autenticación e incluye el hash `password`.
 * Uso exclusivo del inicio de sesión (`bcrypt.compare`).
 *
 * @async
 * @function findUserAuthByCorreo
 * @param {string} correo - Correo a buscar.
 * @returns {Promise<Object|null>} Usuario con hash o null si no existe.
 */
async function findUserAuthByCorreo(correo) {
  const correoLimpio = String(correo || '').trim().toLowerCase();
  const [rows] = await pool.query(
    `SELECT ${COLUMNAS_AUTH}
     FROM usuarios u
     JOIN roles r ON u.rol_id = r.id
     WHERE LOWER(TRIM(u.correo)) = ? LIMIT 1`,
    [correoLimpio]
  );
  return rows.length ? mapRowToUserAuth(rows[0]) : null;
}

/**
 * Verifica si un correo ya está registrado en el sistema, sin importar el rol.
 * Excluye opcionalmente al propio empleado (para edición).
 *
 * @async
 * @function findUsuarioPorCorreo
 * @param {string} correo - Correo a validar.
 * @param {number|string|null} [excludeId=null] - ID del empleado a excluir.
 * @returns {Promise<Object|null>} Usuario público que ya usa el correo, o null.
 */
async function findUsuarioPorCorreo(correo, excludeId = null) {
  const params = [String(correo || '').trim().toLowerCase()];
  let sql = `SELECT ${COLUMNAS_PUBLICAS}
     FROM usuarios u
     JOIN roles r ON u.rol_id = r.id
     WHERE LOWER(TRIM(u.correo)) = ?`;
  if (excludeId) {
    sql += ' AND u.id != ?';
    params.push(excludeId);
  }
  const [rows] = await pool.query(sql + ' LIMIT 1', params);
  return rows.length ? mapRowToUser(rows[0]) : null;
}

/**
 * Busca un empleado por su correo y rolId.
 */
async function findByCorreoYRol(correo, rolId, excludeId = null) {
  const params = [correo, rolId];
  let sql = `SELECT ${COLUMNAS_PUBLICAS} FROM usuarios u JOIN roles r ON u.rol_id = r.id WHERE u.correo = ? AND u.rol_id = ?`;
  if (excludeId) { sql += ` AND u.id != ?`; params.push(excludeId); }
  const [rows] = await pool.query(sql + ' LIMIT 1', params);
  return rows.length ? mapRowToUser(rows[0]) : null;
}

/**
 * Busca un empleado por su id. Devuelve datos públicos (sin contraseña).
 */
async function getUserById(id) {
  const [rows] = await pool.query(`
    SELECT ${COLUMNAS_PUBLICAS}
    FROM usuarios u
    JOIN roles r ON u.rol_id = r.id
    WHERE u.id = ? LIMIT 1
  `, [id]);
  return rows.length ? mapRowToUser(rows[0]) : null;
}

/**
 * Busca un empleado por su id incluyendo el hash `password`.
 * Uso exclusivo para verificar contraseñas con `bcrypt.compare`.
 *
 * @async
 * @function getUserAuthById
 * @param {number|string} id - Identificador del empleado.
 * @returns {Promise<Object|null>} Usuario con hash o null si no existe.
 */
async function getUserAuthById(id) {
  const [rows] = await pool.query(`
    SELECT ${COLUMNAS_AUTH}
    FROM usuarios u
    JOIN roles r ON u.rol_id = r.id
    WHERE u.id = ? LIMIT 1
  `, [id]);
  return rows.length ? mapRowToUserAuth(rows[0]) : null;
}

/**
 * Devuelve los administradores activos (sin contraseña), para el selector de autorización.
 *
 * @async
 * @function getAdministradoresActivos
 * @returns {Promise<Object[]>} Lista de administradores activos sin datos sensibles.
 */
async function getAdministradoresActivos() {
  const [rows] = await pool.query(`
    SELECT ${COLUMNAS_PUBLICAS}
    FROM usuarios u
    JOIN roles r ON u.rol_id = r.id
    WHERE r.nombre = 'administrador' AND u.activo = 1
    ORDER BY u.nombre_completo
  `);
  return rows.map(mapRowToUser);
}

/**
 * Actualiza los datos generales de un empleado (incluyendo rol_id).
 */
async function updateUser(id, { nombreCompleto, correo, rolId, password }) {
  if (password) {
    await pool.query(
      `UPDATE usuarios SET nombre_completo = ?, correo = ?, rol_id = ?, password = ? WHERE id = ?`,
      [nombreCompleto, correo, rolId, password, id]
    );
  } else {
    await pool.query(
      `UPDATE usuarios SET nombre_completo = ?, correo = ?, rol_id = ? WHERE id = ?`,
      [nombreCompleto, correo, rolId, id]
    );
  }
  return getUserById(id);
}

async function setUserActivo(id, activo) {
  await pool.query(`UPDATE usuarios SET activo = ? WHERE id = ?`, [activo, id]);
  return getUserById(id);
}

async function deleteUser(id) {
  const [result] = await pool.query(`DELETE FROM usuarios WHERE id = ?`, [id]);
  return result.affectedRows > 0;
}

module.exports = {
  createUser,
  getAllUsers,
  findUserByCorreo,
  findUserAuthByCorreo,
  findUsuarioPorCorreo,
  findByCorreoYRol,
  getUserById,
  getUserAuthById,
  getAdministradoresActivos,
  updateUser,
  setUserActivo,
  deleteUser
};