/**
 * @file migrar-passwords.js
 * @description Script único e idempotente para migrar contraseñas existentes
 *              de texto plano a hashes bcrypt en la tabla `usuarios` (HU-42).
 *              Uso: node scripts/migrar-passwords.js
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const bcrypt = require('bcryptjs');
const db = require('../src/config/db.js');

const SALT_ROUNDS = 10;
const REGEX_BCRYPT = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

/**
 * Recorre la tabla `usuarios` dentro de una transacción y reemplaza por su
 * hash bcrypt únicamente las contraseñas que aún no tienen formato bcrypt.
 *
 * @async
 * @function migrarPasswords
 * @returns {Promise<void>}
 */
const migrarPasswords = async () => {
    const connection = await db.getConnection();
    let migradas = 0;
    let omitidas = 0;
    let sinPassword = 0;

    try {
        await connection.beginTransaction();

        const [usuarios] = await connection.query(
            'SELECT id, correo, password FROM usuarios FOR UPDATE'
        );

        for (const usuario of usuarios) {
            if (typeof usuario.password !== 'string' || usuario.password.length === 0) {
                sinPassword += 1;
                console.warn(`Usuario omitido por contraseña vacía (id=${usuario.id}, correo=${usuario.correo}).`);
                continue;
            }

            if (REGEX_BCRYPT.test(usuario.password)) {
                omitidas += 1;
                continue;
            }

            const passwordHash = await bcrypt.hash(usuario.password, SALT_ROUNDS);
            await connection.execute(
                'UPDATE usuarios SET password = ? WHERE id = ?',
                [passwordHash, usuario.id]
            );
            migradas += 1;
        }

        await connection.commit();
        console.log(
            `Migración completada. Total: ${usuarios.length} | Migradas: ${migradas} | Ya cifradas: ${omitidas} | Vacías omitidas: ${sinPassword}.`
        );
    } catch (error) {
        await connection.rollback();
        console.error('Error durante la migración de contraseñas; no se aplicaron cambios:', error.message);
        process.exitCode = 1;
    } finally {
        connection.release();
        await db.end();
    }
};

migrarPasswords();