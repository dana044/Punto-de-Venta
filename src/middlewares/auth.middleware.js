/**
 * @file auth.middleware.js
 * @description Middleware de autenticación con JWT, verificación de estado/rol en BD y autorización por rol (HU-43).
  * @author Stephanie Elizdeth Hernández Prieto (Manager - Programadora XP)
  * @author Camila Mariné Crespo Zurita (Tester - Programadora XP)
  * @author Citlaly Morales Viveros (Cliente - Programadora XP)
  * @version 1.2.0
  */

const jwt = require('jsonwebtoken');
const { getUserById } = require('../models/user.model.js');

/**
 * Obtiene y valida la clave secreta JWT desde las variables de entorno.
 * Nunca utiliza una clave fija de respaldo.
 *
 * @function obtenerJwtSecret
 * @returns {string} Clave secreta configurada en `process.env.JWT_SECRET`.
 * @throws {Error} Si `JWT_SECRET` no está definida o está vacía.
 */
const obtenerJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (typeof secret !== 'string' || !secret.trim()) {
    throw new Error('Falta configurar la variable de entorno JWT_SECRET.');
  }
  return secret.trim();
};

/**
 * Obtiene la duración configurada para los tokens JWT.
 *
 * @function obtenerJwtExpiresIn
 * @returns {string} Tiempo de expiración (por defecto `'8h'`).
 */
const obtenerJwtExpiresIn = () => {
  const expiresIn = process.env.JWT_EXPIRES_IN;
  if (typeof expiresIn === 'string' && expiresIn.trim()) {
    return expiresIn.trim();
  }
  return '8h';
};

/**
 * Verifica que la petición incluya un token JWT válido en el encabezado
 * `Authorization: Bearer <token>`, confirma en la base de datos que la
 * cuenta siga existiendo y activa, y coloca la identidad vigente en `req.user`.
 *
 * @async
 * @function verificarToken
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta HTTP.
 * @param {import('express').NextFunction} next - Siguiente middleware.
 * @returns {Promise<Object|void>} Respuesta 401/403/500 si falla o continúa con `next()`.
 */
const verificarToken = async (req, res, next) => {
  if (req.user && req._authDbVerificado === true) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.trim()) {
    return res.status(401).json({ mensaje: 'No autenticado. Falta el token de acceso.' });
  }

  const match = authHeader.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    return res.status(401).json({ mensaje: 'Formato de autorización inválido. Usa Bearer <token>.' });
  }

  let secret;
  try {
    secret = obtenerJwtSecret();
  } catch (error) {
    console.error('Error de configuración JWT:', error.message);
    return res.status(500).json({ mensaje: 'Error de configuración de autenticación en el servidor.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ mensaje: 'Tu sesión ha expirado. Inicia sesión nuevamente.' });
    }
    return res.status(401).json({ mensaje: 'Token de acceso inválido.' });
  }

  if (!decoded || typeof decoded !== 'object' || decoded.id === undefined || decoded.id === null || !decoded.rol) {
    return res.status(401).json({ mensaje: 'Token de acceso inválido.' });
  }

  try {
    const usuarioActual = await getUserById(decoded.id);

    if (!usuarioActual) {
      return res.status(401).json({ mensaje: 'La cuenta asociada a este token ya no existe.' });
    }

    if (!usuarioActual.activo) {
      return res.status(403).json({ mensaje: 'Esta cuenta ha sido desactivada. Contacta al administrador.' });
    }

    req.user = {
      id: usuarioActual.id,
      rolId: usuarioActual.rolId,
      rol: usuarioActual.role,
      nombre: usuarioActual.nombreCompleto
    };
    req._authDbVerificado = true;

    return next();
  } catch (error) {
    console.error('Error al verificar usuario en base de datos:', error);
    return res.status(500).json({ mensaje: 'Error interno al validar la sesión.' });
  }
};

/**
 * Restringe el acceso a una ruta según los roles permitidos.
 * Si `req.user` aún no ha sido establecido, ejecuta primero `verificarToken`.
 *
 * @function permitirRoles
 * @param {...string} rolesPermitidos - Nombres de los roles con permiso.
 * @returns {import('express').RequestHandler} Middleware de autorización.
 */
const permitirRoles = (...rolesPermitidos) => {
  const rolesNormalizados = rolesPermitidos.map((rol) => String(rol).toLowerCase());

  const validarRol = (req, res, next) => {
    if (rolesNormalizados.length === 0) {
      return next();
    }

    const rolUsuario = String(req.user.rol || '').toLowerCase();
    if (!rolesNormalizados.includes(rolUsuario)) {
      return res.status(403).json({ mensaje: 'No tienes permisos para realizar esta acción.' });
    }

    return next();
  };

  return (req, res, next) => {
    if (!req.user) {
      return verificarToken(req, res, () => validarRol(req, res, next));
    }
    return validarRol(req, res, next);
  };
};

module.exports = {
  obtenerJwtSecret,
  obtenerJwtExpiresIn,
  verificarToken,
  permitirRoles
};