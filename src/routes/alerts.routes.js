/**
 * @file alerts.routes.js
 * @description Rutas de las alertas automáticas de stock bajo (umbral fijo).
 * @author Jetzaly Josmery Tello Campos (Coach - Programadora XP)
 * @author Dana Carmona Santamaria (Tracker - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 * @version 2.1.0
 */

const express = require('express');
const router = express.Router();
const alertsController = require('../controllers/alerts.controller.js');
const { verificarToken, permitirRoles } = require('../middlewares/auth.middleware.js');

/**
 * Lista las alertas activas (productos por debajo del umbral mínimo fijo).
 * @route {GET} /api/alerts
 */
router.get(
  '/',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  alertsController.listarAlertas
);

/**
 * Lista las alertas de caducidad activas (lotes vencidos o próximos a
 * vencer dentro del umbral mínimo fijo).
 * @route {GET} /api/alerts/caducidad
 */
router.get(
  '/caducidad',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  alertsController.listarAlertasCaducidad
);

module.exports = router;