/**
 * @file employees.controller.js
 * @description Controlador para el alta de empleados y sus credenciales de acceso y administración de cuentas.
 * @author Dana Carmona Santamaria (Tracker - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 * @author Camila Mariné Crespo Zurita (Tester - Programadora XP)
 */

const bcrypt = require('bcryptjs');
const {
  createUser,
  getAllUsers,
  findUsuarioPorCorreo,
  getUserById,
  getUserAuthById,
  updateUser,
  setUserActivo,
  deleteUser
} = require('../models/user.model.js');

const SALT_ROUNDS = 10;

/**
 * Indica si un error de MySQL corresponde a una violación de la restricción UNIQUE del correo.
 *
 * @function esCorreoDuplicadoBD
 * @param {Error} error - Error capturado al ejecutar la consulta.
 * @returns {boolean} True si el error es ER_DUP_ENTRY (errno 1062).
 */
const esCorreoDuplicadoBD = (error) => Boolean(error) && (error.code === 'ER_DUP_ENTRY' || error.errno === 1062);

/**
 * Registra un nuevo empleado vinculando su nombre, puesto y credenciales
 * de acceso (contraseña almacenada como hash bcrypt). Solo debe llegar aquí
 * una petición que ya pasó por permitirRoles('administrador') y validateEmployee.
 *
 * @function registrarEmpleado
 * @param {import('express').Request} req - Petición HTTP con los datos del empleado ya validados.
 * @param {import('express').Response} res - Respuesta HTTP de Express.
 * @returns {Promise<Object>} Respuesta JSON con el empleado creado (sin la contraseña) o el error correspondiente.
 */
const registrarEmpleado = async (req, res) => {
  const { nombreCompleto, correo, role, rol, password } = req.body;
  const rolFinal = role || rol;
  const correoLimpio = typeof correo === 'string' ? correo.trim().toLowerCase() : '';

  try {
    if (!nombreCompleto || !correoLimpio || !rolFinal || typeof password !== 'string' || !password.trim()) {
      return res.status(400).json({
        mensaje: 'Falta información. Debes completar nombre completo, correo, rol y contraseña.'
      });
    }

    const diccionarioRoles = { 'administrador': 1, 'cajero': 2, 'almacenista': 3 };
    const idRolNumerico = diccionarioRoles[rolFinal] || 2;

    // El correo es único en todo el sistema, sin distinguir el rol.
    const correoDuplicado = await findUsuarioPorCorreo(correoLimpio);
    if (correoDuplicado) {
      return res.status(409).json({ mensaje: 'Ese correo ya está registrado en el sistema. Usa un correo diferente.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const nuevoEmpleado = await createUser({
      nombreCompleto,
      correo: correoLimpio,
      password: passwordHash,
      rolId: idRolNumerico,
    });

    const { password: _passwordOculta, ...empleadoParaCliente } = nuevoEmpleado;

    return res.status(201).json({
      mensaje: 'Empleado registrado correctamente.',
      empleado: empleadoParaCliente
    });
  } catch (error) {
    if (esCorreoDuplicadoBD(error)) {
      return res.status(409).json({ mensaje: 'Ese correo ya está registrado en el sistema. Usa un correo diferente.' });
    }
    console.error('Error al registrar empleado:', error);
    return res.status(500).json({ mensaje: 'Ocurrió un error al registrar el empleado.' });
  }
};

/**
 * Consulta la lista general de empleados registrados en el sistema.
 *
 * @function listarEmpleados
 * @param {import('express').Request} req - Petición HTTP de Express.
 * @param {import('express').Response} res - Respuesta HTTP con la colección de empleados.
 * @returns {Promise<Object>} Respuesta JSON con estado 200 y la lista de empleados (sin contraseñas).
 */
const listarEmpleados = async (req, res) => {
  try {
    const usuarios = await getAllUsers();
    const empleados = usuarios.map(({ password, ...resto }) => resto);

    return res.status(200).json({
      total: empleados.length,
      empleados
    });
  } catch (error) {
    console.error('Error al listar empleados:', error);
    return res.status(500).json({ mensaje: 'Ocurrió un error al consultar los empleados.' });
  }
};

/**
 * Actualiza los datos generales de un empleado.
 * - Si el usuario cambia su propia contraseña, exige `oldPassword` y la valida con bcrypt.
 * - Si se restablece la contraseña de otro empleado, exige permisos de administrador sin requerir `oldPassword`.
 * - Si no se envía una nueva contraseña no vacía, conserva el hash existente.
 *
 * @function actualizarEmpleado
 * @param {import('express').Request} req - Petición HTTP con los datos a actualizar en el body y el ID en params.
 * @param {import('express').Response} res - Respuesta HTTP de Express.
 * @returns {Promise<Object>} Respuesta JSON con el empleado actualizado (sin contraseña) o mensaje de error.
 */
const actualizarEmpleado = async (req, res) => {
  const { id } = req.params;
  const { nombreCompleto, correo, role, rol, password, oldPassword } = req.body;
  const rolFinal = role || rol;
  const correoLimpio = typeof correo === 'string' ? correo.trim().toLowerCase() : correo;

  const diccionarioRoles = { 'administrador': 1, 'cajero': 2, 'almacenista': 3 };
  const IdRolNumerico = diccionarioRoles[rolFinal] || 2;

  if (!req.user || req.user.id === undefined || req.user.id === null) {
    return res.status(401).json({ mensaje: 'No autenticado. Falta la sesión del usuario.' });
  }

  try {
    const empleadoExiste = await getUserById(id);
    if (!empleadoExiste) {
      return res.status(404).json({ mensaje: 'El empleado no existe.' });
    }

    // El correo es único en todo el sistema, excluyendo al propio empleado.
    if (typeof correoLimpio === 'string' && correoLimpio) {
      const correoDuplicado = await findUsuarioPorCorreo(correoLimpio, id);
      if (correoDuplicado) {
        return res.status(409).json({ mensaje: 'Ese correo ya está registrado en el sistema. Usa un correo diferente.' });
      }
    }

    if (password !== undefined && password !== null && password !== '' && typeof password !== 'string') {
      return res.status(400).json({ mensaje: 'La nueva contraseña no tiene un formato válido.' });
    }

    const cambiarPassword = typeof password === 'string' && password.trim().length > 0;
    let passwordHash;

    if (cambiarPassword) {
      const esCambioPropio = Number(req.user.id) === Number(id);
      const esAdministrador = String(req.user.rol || '').toLowerCase() === 'administrador';

      if (esCambioPropio) {
        if (typeof oldPassword !== 'string' || !oldPassword) {
          return res.status(400).json({ mensaje: 'Debes proporcionar la contraseña anterior para hacer el cambio.' });
        }

        // El hash se consulta solo para comparar; nunca se devuelve en la respuesta.
        const empleadoConHash = await getUserAuthById(id);
        const oldPasswordValida = Boolean(empleadoConHash && empleadoConHash.password)
          && await bcrypt.compare(oldPassword, empleadoConHash.password);
        if (!oldPasswordValida) {
          return res.status(401).json({ mensaje: 'La contraseña anterior ingresada es incorrecta.' });
        }

        if (password === oldPassword) {
          return res.status(400).json({ mensaje: 'La nueva contraseña no puede ser igual a la contraseña actual.' });
        }
      } else if (!esAdministrador) {
        return res.status(403).json({ mensaje: 'Solo un administrador puede restablecer la contraseña de otro empleado.' });
      }

      passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    }

    const empleadoActualizado = await updateUser(id, {
      nombreCompleto,
      correo: correoLimpio,
      rolId: IdRolNumerico,
      password: passwordHash
    });
    const { password: _passwordOculta, ...empleadoParaCliente } = empleadoActualizado;

    return res.status(200).json({
      mensaje: 'Empleado actualizado correctamente.',
      empleado: empleadoParaCliente
    });
  } catch (error) {
    if (esCorreoDuplicadoBD(error)) {
      return res.status(409).json({ mensaje: 'Ese correo ya está registrado en el sistema. Usa un correo diferente.' });
    }
    console.error('Error al actualizar empleado:', error);
    return res.status(500).json({ mensaje: 'Ocurrió un error al actualizar el empleado.' });
  }
};

/**
 * Activa o desactiva la cuenta de un empleado.
 *
 * @function cambiarEstadoEmpleado
 * @param {import('express').Request} req - Petición HTTP con el parámetro `activo` en el body.
 * @param {import('express').Response} res - Respuesta HTTP de Express.
 * @returns {Promise<Object>} Respuesta JSON con la confirmación de cambio de estado (sin contraseña).
 */
const cambiarEstadoEmpleado = async (req, res) => {
  const { id } = req.params;
  const { activo } = req.body;

  try {
    const empleadoActualizado = await setUserActivo(id, activo);
    if (!empleadoActualizado) {
      return res.status(404).json({ mensaje: 'El empleado no existe.' });
    }

    const { password: _passwordOculta, ...empleadoParaCliente } = empleadoActualizado;
    const estadoTexto = activo ? 'activada' : 'desactivada';
    return res.status(200).json({
      mensaje: `La cuenta ha sido ${estadoTexto} correctamente.`,
      empleado: empleadoParaCliente
    });
  } catch (error) {
    console.error('Error al cambiar estado del empleado:', error);
    return res.status(500).json({ mensaje: 'Ocurrió un error al cambiar el estado del empleado.' });
  }
};

/**
 * Elimina definitivamente la cuenta de un empleado.
 *
 * @function eliminarEmpleado
 * @param {import('express').Request} req - Petición HTTP con el ID del empleado en los parámetros.
 * @param {import('express').Response} res - Respuesta HTTP de Express.
 * @returns {Promise<Object>} Respuesta JSON indicando si la eliminación fue exitosa.
 */
const eliminarEmpleado = async (req, res) => {
  const { id } = req.params;

  try {
    const eliminado = await deleteUser(id);
    if (!eliminado) {
      return res.status(404).json({ mensaje: 'El empleado no existe.' });
    }

    return res.status(200).json({ mensaje: 'Empleado eliminado correctamente.' });
  } catch (error) {
    console.error('Error al eliminar empleado:', error);
    return res.status(500).json({ mensaje: 'Ocurrió un error al eliminar el empleado.' });
  }
};

module.exports = {
  registrarEmpleado,
  listarEmpleados,
  actualizarEmpleado,
  cambiarEstadoEmpleado,
  eliminarEmpleado
};