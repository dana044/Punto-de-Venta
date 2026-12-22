/**
 * @file auth.controller.js
 * @description Controlador de Autenticación adaptado a 3FN con bcryptjs (HU-42) y JWT (HU-43).
 * @author Camila Mariné Crespo Zurita (Tester - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 * @author Dana Carmona Santamaria (Tracker - Programadora XP)
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { findUserAuthByCorreo } = require('../models/user.model.js');
const { obtenerJwtSecret, obtenerJwtExpiresIn } = require('../middlewares/auth.middleware.js');

/**
 * Valida las credenciales del usuario contra su hash bcrypt y emite un token JWT.
 * El rol se obtiene exclusivamente de la base de datos a partir del correo.
 *
 * @async
 * @function login
 * @param {import('express').Request} req - Petición HTTP con `correo` y `contrasena`.
 * @param {import('express').Response} res - Respuesta HTTP con token y datos básicos del usuario.
 * @returns {Promise<Object>} Respuesta JSON con estado 200 o error correspondiente.
 */
const login = async (req, res) => {
  const { correo, contrasena } = req.body || {};
  const correoLimpio = typeof correo === 'string' ? correo.trim().toLowerCase() : '';

  if (!correoLimpio || typeof contrasena !== 'string' || contrasena.length === 0) {
    return res.status(400).json({ mensaje: 'Debes ingresar correo y contraseña.' });
  }

  try {
    const user = await findUserAuthByCorreo(correoLimpio);

    if (!user || !user.password) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
    }

    const passwordValida = await bcrypt.compare(contrasena, user.password);
    if (!passwordValida) {
      return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos.' });
    }

    if (!user.activo) {
      return res.status(403).json({ mensaje: 'Esta cuenta ha sido desactivada. Contacta al administrador.' });
    }

    const secret = obtenerJwtSecret();
    const expiresIn = obtenerJwtExpiresIn();
    const token = jwt.sign(
      {
        id: user.id,
        rolId: user.rolId,
        rol: user.role,
        nombre: user.nombreCompleto
      },
      secret,
      { expiresIn, algorithm: 'HS256' }
    );

    return res.status(200).json({
      mensaje: 'Inicio de sesión exitoso',
      token,
      usuario: {
        id: user.id,
        nombre: user.nombreCompleto,
        correo: user.correo,
        rolId: user.rolId,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Error al iniciar sesión:', error);
    return res.status(500).json({ mensaje: 'Ocurrió un error al iniciar sesión.' });
  }
};

module.exports = {
  login
};