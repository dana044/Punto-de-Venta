/**
 * @file suppliers.routes.js
 * @description Rutas para la gestión de proveedores (HU-18, HU-19).
 * @author Alfonso Mendoza Vásquez (Doomsayer - Programador XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 */

const express = require('express');
const router = express.Router();
const suppliersController = require('../controllers/suppliers.controller');
const { verificarToken, permitirRoles } = require('../middlewares/auth.middleware.js');

// HU-18: Rutas para listar todos y registrar un nuevo proveedor (solo administrador)
router.get(
    '/',
    verificarToken,
    permitirRoles('administrador'),
    suppliersController.getSuppliers
);
router.post(
    '/',
    verificarToken,
    permitirRoles('administrador'),
    suppliersController.createSupplier
);

// HU-19: Rutas para editar y dar de baja (lógica) a un proveedor (solo administrador)
router.put(
    '/:id',
    verificarToken,
    permitirRoles('administrador'),
    suppliersController.updateSupplier
);
router.delete(
    '/:id',
    verificarToken,
    permitirRoles('administrador'),
    suppliersController.deactivateSupplier
);
// HU-19: Ruta para reactivar un distribuidor en la base de datos (solo administrador).
router.put(
    '/:id/reactivate',
    verificarToken,
    permitirRoles('administrador'),
    suppliersController.reactivateSupplier
);

module.exports = router;