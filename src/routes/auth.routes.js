/**
 * @field auth.routes.js
 * @description Define los endpoints para el control de acceso de los usuarios.
 * @author Camila Mariné Crespo Zurita (Tester - Programadora XP)
 */
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller.js');

/**
 * Endpoint para iniciar sesión.
 * Recibe credenciales y devuelve el token y rol validados.
 * Ruta base: /api/auth/login
 */
router.post('/login', authController.login);

module.exports = router;