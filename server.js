const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { getConnection, sql } = require('./db');

const app = express();

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// =============================================
// SECCIÓN 1: AUTENTICACIÓN Y CONFIGURACIÓN
// =============================================

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        const pool = await getConnection();

        const result = await pool.request()
            .input('username', sql.NVarChar, username)
            .query(`
                SELECT u.id_usuario, u.nombre_completo, u.username, u.id_sucursal, u.id_rol, 
                       r.nombre_rol, s.nombre as nombre_sucursal
                FROM Usuarios u
                INNER JOIN Roles r ON u.id_rol = r.id_rol
                LEFT JOIN Sucursales s ON u.id_sucursal = s.id_sucursal
                WHERE u.username = @username AND u.estado = 'Activo'
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({ error: 'Usuario no encontrado o inactivo' });
        }

        const user = result.recordset[0];

        // En producción, aquí deberías validar el hash de la contraseña
        // Por ahora, comparación simple (NO USAR EN PRODUCCIÓN)
        // Validar contraseña
        const passResult = await pool.request()
            .input('username', sql.NVarChar, username)
            .input('password', sql.NVarChar, password)
            .query(`
                SELECT u.*, r.nombre_rol, s.nombre as nombre_sucursal 
                FROM Usuarios u
                INNER JOIN Roles r ON u.id_rol = r.id_rol
                INNER JOIN Sucursales s ON u.id_sucursal = s.id_sucursal
                WHERE u.username = @username AND u.password_hash = @password
            `);

        if (passResult.recordset.length === 0) {
            return res.status(401).json({ error: 'Contraseña incorrecta' });
        }

        const userData = passResult.recordset[0];
        console.log('Login exitoso para:', userData.username, '(ID:', userData.id_usuario, ')');

        // Verificar si tiene sesión activa
        const sessionCheck = await pool.request()
            .input('uid', sql.Int, userData.id_usuario)
            .query("SELECT TOP 1 id_sesion, id_caja, monto_apertura FROM Sesiones_Caja WHERE id_usuario = @uid AND estado = 'Abierta'");

        const activeSession = sessionCheck.recordset[0] || null;
        if (activeSession) console.log('Sesión activa encontrada:', activeSession);

        res.json({
            success: true,
            user: {
                id: userData.id_usuario,
                nombre: userData.nombre_completo,
                username: userData.username,
                rol: userData.nombre_rol,
                id_rol: userData.id_rol,
                sucursal: userData.nombre_sucursal,
                id_sucursal: userData.id_sucursal
            },
            activeSession // Info de sesión si existe
        });
    } catch (err) {
        console.error('Error en login:', err);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Configuración inicial (Denominaciones, NCF, Roles)
app.get('/api/config/init', async (req, res) => {
    try {
        const pool = await getConnection();

        // Obtener denominaciones
        const denomResult = await pool.request()
            .query('SELECT * FROM Denominaciones ORDER BY valor DESC');

        // Obtener tipos de NCF (hardcoded por ahora, puedes crear una tabla)
        const ncfTypes = [
            { id: 1, codigo: 'B01', descripcion: 'Crédito Fiscal' },
            { id: 2, codigo: 'B02', descripcion: 'Consumo Final' },
            { id: 3, codigo: 'B14', descripcion: 'Régimen Especial' },
            { id: 4, codigo: 'B15', descripcion: 'Gubernamental' }
        ];

        // Obtener roles
        const rolesResult = await pool.request()
            .query('SELECT * FROM Roles');

        res.json({
            success: true,
            denominaciones: denomResult.recordset,
            ncf_types: ncfTypes,
            roles: rolesResult.recordset
        });
    } catch (err) {
        console.error('Error obteniendo configuración:', err);
        res.status(500).json({ error: 'Error obteniendo configuración' });
    }
});

// =============================================
// SECCIÓN 2: SESIONES DE CAJA
// =============================================

// Abrir sesión de caja
app.post('/api/session/open', async (req, res) => {
    try {
        const { id_caja, id_usuario, monto_apertura } = req.body;
        const pool = await getConnection();

        // Verificar que no haya una sesión abierta para esta caja
        const checkResult = await pool.request()
            .input('id_caja', sql.Int, id_caja)
            .query('SELECT * FROM Sesiones_Caja WHERE id_caja = @id_caja AND estado = \'Abierta\'');

        if (checkResult.recordset.length > 0) {
            return res.status(400).json({ error: 'Ya existe una sesión abierta para esta caja' });
        }

        const result = await pool.request()
            .input('id_caja', sql.Int, id_caja)
            .input('id_usuario', sql.Int, id_usuario)
            .input('monto_apertura', sql.Decimal(15, 2), monto_apertura)
            .query(`
                INSERT INTO Sesiones_Caja (id_caja, id_usuario, monto_apertura, fecha_apertura, estado)
                OUTPUT INSERTED.id_sesion
                VALUES (@id_caja, @id_usuario, @monto_apertura, GETDATE(), 'Abierta')
            `);

        res.json({
            success: true,
            id_sesion: result.recordset[0].id_sesion,
            mensaje: 'Sesión abierta exitosamente'
        });
    } catch (err) {
        console.error('Error abriendo sesión:', err);
        res.status(500).json({ error: 'Error abriendo sesión' });
    }
});

// Obtener cajas disponibles
app.get('/api/session/cajas', async (req, res) => {
    try {
        const { id_sucursal } = req.query;
        const pool = await getConnection();

        const result = await pool.request()
            .input('id_sucursal', sql.Int, id_sucursal)
            .query('SELECT * FROM Cajas WHERE id_sucursal = @id_sucursal');

        res.json({ success: true, cajas: result.recordset });
    } catch (err) {
        console.error('Error obteniendo cajas:', err);
        res.status(500).json({ error: 'Error obteniendo cajas' });
    }
});

// =============================================
// SECCIÓN 3: MÓDULO BANCARIO
// =============================================

// Buscar clientes
app.get('/api/banking/clients', async (req, res) => {
    try {
        const { search } = req.query;
        const pool = await getConnection();

        const result = await pool.request()
            .input('search', sql.NVarChar, `%${search}%`)
            .query(`
                SELECT c.*, cb.id_cuenta, cb.numero_cuenta, cb.saldo_actual, cb.moneda, cb.estado as estado_cuenta,
                       tc.nombre as tipo_cuenta
                FROM Clientes c
                LEFT JOIN Cuentas_Bancarias cb ON c.id_cliente = cb.id_cliente
                LEFT JOIN Tipos_Cuenta tc ON cb.id_tipo_cuenta = tc.id_tipo_cuenta
                WHERE c.documento_identidad LIKE @search 
                   OR c.nombre_completo LIKE @search
                   OR cb.numero_cuenta LIKE @search
            `);

        res.json({ success: true, clientes: result.recordset });
    } catch (err) {
        console.error('Error buscando clientes:', err);
        res.status(500).json({ error: 'Error buscando clientes' });
    }
});

// Realizar transacción bancaria
app.post('/api/banking/transaction', async (req, res) => {
    try {
        const {
            id_sesion,
            id_cuenta,
            tipo_transaccion,
            monto,
            referencia_documento,
            cheque_data // { numero_cheque, banco_emisor, es_propio }
        } = req.body;

        const pool = await getConnection();
        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            // Obtener saldo actual
            const saldoResult = await transaction.request()
                .input('id_cuenta', sql.Int, id_cuenta)
                .query('SELECT saldo_actual FROM Cuentas_Bancarias WHERE id_cuenta = @id_cuenta');

            const saldoActual = saldoResult.recordset[0].saldo_actual;
            let nuevoSaldo = saldoActual;

            // Calcular nuevo saldo
            if (tipo_transaccion === 'Deposito') {
                nuevoSaldo = parseFloat(saldoActual) + parseFloat(monto);
            } else if (tipo_transaccion === 'Retiro') {
                if (parseFloat(saldoActual) < parseFloat(monto)) {
                    await transaction.rollback();
                    return res.status(400).json({ error: 'Saldo insuficiente' });
                }
                nuevoSaldo = parseFloat(saldoActual) - parseFloat(monto);
            }

            // Verificar si requiere IF01 (>$10,000 USD o equivalente en DOP ~600,000)
            const requiere_if01 = parseFloat(monto) > 600000 ? 1 : 0;

            // Insertar transacción
            const transResult = await transaction.request()
                .input('id_sesion', sql.Int, id_sesion)
                .input('id_cuenta', sql.Int, id_cuenta)
                .input('tipo_transaccion', sql.NVarChar, tipo_transaccion)
                .input('monto', sql.Decimal(18, 2), monto)
                .input('referencia', sql.NVarChar, referencia_documento || null)
                .input('requiere_if01', sql.Bit, requiere_if01)
                .query(`
                    INSERT INTO Transacciones_Bancarias 
                    (id_sesion, id_cuenta, tipo_transaccion, monto, referencia_documento, requiere_if01, fecha_hora)
                    OUTPUT INSERTED.id_transaccion
                    VALUES (@id_sesion, @id_cuenta, @tipo_transaccion, @monto, @referencia, @requiere_if01, GETDATE())
                `);

            const id_transaccion = transResult.recordset[0].id_transaccion;

            // Si es un cheque, registrarlo
            if (cheque_data && cheque_data.numero_cheque) {
                await transaction.request()
                    .input('id_transaccion', sql.Int, id_transaccion)
                    .input('numero_cheque', sql.NVarChar, cheque_data.numero_cheque)
                    .input('banco_emisor', sql.NVarChar, cheque_data.banco_emisor)
                    .input('es_propio', sql.Bit, cheque_data.es_propio)
                    .query(`
                        INSERT INTO Cheques (id_transaccion, numero_cheque, banco_emisor, es_propio, estado)
                        VALUES (@id_transaccion, @numero_cheque, @banco_emisor, @es_propio, 'Depositado')
                    `);
            }

            // Actualizar saldo
            await transaction.request()
                .input('id_cuenta', sql.Int, id_cuenta)
                .input('nuevo_saldo', sql.Decimal(18, 2), nuevoSaldo)
                .query('UPDATE Cuentas_Bancarias SET saldo_actual = @nuevo_saldo WHERE id_cuenta = @id_cuenta');

            await transaction.commit();

            res.json({
                success: true,
                id_transaccion,
                nuevo_saldo: nuevoSaldo,
                requiere_if01: requiere_if01 === 1,
                mensaje: 'Transacción realizada exitosamente'
            });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        console.error('Error en transacción:', err);
        res.status(500).json({ error: 'Error procesando transacción' });
    }
});

// Registrar reporte IF01
app.post('/api/compliance/if01', async (req, res) => {
    try {
        const { id_transaccion, motivo_reporte, datos_identificacion_cliente } = req.body;
        const pool = await getConnection();

        await pool.request()
            .input('id_transaccion', sql.Int, id_transaccion)
            .input('motivo', sql.NVarChar, motivo_reporte)
            .input('datos', sql.NVarChar, datos_identificacion_cliente)
            .query(`
                INSERT INTO Reportes_IF01 (id_transaccion, motivo_reporte, datos_identificacion_cliente, fecha_reporte)
                VALUES (@id_transaccion, @motivo, @datos, GETDATE())
            `);

        res.json({ success: true, mensaje: 'Reporte IF01 registrado' });
    } catch (err) {
        console.error('Error registrando IF01:', err);
        res.status(500).json({ error: 'Error registrando reporte' });
    }
});

// =============================================
// SECCIÓN 4: MÓDULO COMERCIAL
// =============================================

// Buscar productos
app.get('/api/commercial/products', async (req, res) => {
    try {
        const { search } = req.query;
        const pool = await getConnection();

        let query = 'SELECT TOP 50 * FROM Productos';
        if (search && search.trim() !== '') {
            query += ` WHERE descripcion LIKE @search OR codigo_barra LIKE @search`;
        }

        const request = pool.request();
        if (search && search.trim() !== '') {
            request.input('search', sql.NVarChar, `%${search}%`);
        }

        const result = await request.query(query);
        res.json({ success: true, productos: result.recordset });
    } catch (err) {
        console.error('Error buscando productos:', err);
        res.status(500).json({ error: 'Error buscando productos' });
    }
});

app.post('/api/commercial/invoice', async (req, res) => {
    try {
        const {
            id_sesion,
            id_cliente,
            ncf,
            tipo_ncf,
            items, // [{ id_producto, cantidad, precio_venta }]
            metodo_pago
        } = req.body;

        const pool = await getConnection();

        // ===== AUTO-GENERATE NCF =====
        let secuenciaResult = await pool.request()
            .input('tipo', sql.NVarChar, tipo_ncf)
            .query('SELECT ultimo_numero FROM NCF_Secuencias WHERE tipo_ncf = @tipo');

        let siguienteNumero;
        if (secuenciaResult.recordset.length === 0) {
            siguienteNumero = 1;
            await pool.request()
                .input('tipo', sql.NVarChar, tipo_ncf)
                .input('num', sql.Int, siguienteNumero)
                .query('INSERT INTO NCF_Secuencias (tipo_ncf, ultimo_numero) VALUES (@tipo, @num)');
        } else {
            siguienteNumero = secuenciaResult.recordset[0].ultimo_numero + 1;
            await pool.request()
                .input('tipo', sql.NVarChar, tipo_ncf)
                .input('num', sql.Int, siguienteNumero)
                .query('UPDATE NCF_Secuencias SET ultimo_numero = @num WHERE tipo_ncf = @tipo');
        }

        const ncfGenerado = `${tipo_ncf}${siguienteNumero.toString().padStart(8, '0')}`;
        // ===== END NCF GENERATION =====

        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            // Calcular totales
            let subtotal = 0;
            let total_itbis = 0;

            for (const item of items) {
                const itemSubtotal = item.cantidad * item.precio_venta;
                subtotal += itemSubtotal;
                total_itbis += itemSubtotal * 0.18; // 18% ITBIS
            }

            const total_final = subtotal + total_itbis;

            // Insertar factura
            const facturaResult = await transaction.request()
                .input('id_sesion', sql.Int, id_sesion)
                .input('id_cliente', sql.Int, id_cliente || null)
                .input('ncf', sql.NVarChar, ncfGenerado)
                .input('tipo_ncf', sql.NVarChar, tipo_ncf)
                .input('subtotal', sql.Decimal(15, 2), subtotal)
                .input('total_itbis', sql.Decimal(15, 2), total_itbis)
                .input('total_final', sql.Decimal(15, 2), total_final)
                .input('metodo_pago', sql.NVarChar, metodo_pago)
                .query(`
                    INSERT INTO Facturas (id_sesion, id_cliente, ncf, tipo_ncf, subtotal, total_itbis, total_final, metodo_pago, fecha_emision)
                    OUTPUT INSERTED.id_factura
                    VALUES (@id_sesion, @id_cliente, @ncf, @tipo_ncf, @subtotal, @total_itbis, @total_final, @metodo_pago, GETDATE())
                `);

            const id_factura = facturaResult.recordset[0].id_factura;

            // Insertar detalles y actualizar stock
            for (const item of items) {
                const itemSubtotal = item.cantidad * item.precio_venta;
                const itbis_aplicado = itemSubtotal * 0.18;

                await transaction.request()
                    .input('id_factura', sql.Int, id_factura)
                    .input('id_producto', sql.Int, item.id_producto)
                    .input('cantidad', sql.Int, item.cantidad)
                    .input('precio_venta', sql.Decimal(12, 2), item.precio_venta)
                    .input('itbis', sql.Decimal(12, 2), itbis_aplicado)
                    .query(`
                        INSERT INTO Detalle_Factura (id_factura, id_producto, cantidad, precio_venta, itbis_aplicado)
                        VALUES (@id_factura, @id_producto, @cantidad, @precio_venta, @itbis)
                    `);

                // Actualizar stock
                await transaction.request()
                    .input('id_producto', sql.Int, item.id_producto)
                    .input('cantidad', sql.Int, item.cantidad)
                    .query('UPDATE Productos SET stock_actual = stock_actual - @cantidad WHERE id_producto = @id_producto');
            }

            await transaction.commit();

            res.json({
                success: true,
                id_factura,
                ncf: ncfGenerado,
                subtotal,
                total_itbis,
                total_final,
                mensaje: 'Factura creada exitosamente'
            });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        console.error('Error creando factura:', err);
        res.status(500).json({ error: 'Error creando factura' });
    }
});

// =============================================
// SECCIÓN 5: CIERRE Y ARQUEO
// =============================================

// Guardar conteo de efectivo
app.post('/api/closing/count', async (req, res) => {
    try {
        const { id_sesion, conteo } = req.body; // conteo: [{ id_denominacion, cantidad }]
        const pool = await getConnection();

        // Eliminar conteos anteriores de esta sesión
        await pool.request()
            .input('id_sesion', sql.Int, id_sesion)
            .query('DELETE FROM Arqueo_Detalle WHERE id_sesion = @id_sesion');

        // Insertar nuevo conteo
        for (const item of conteo) {
            // Obtener valor de la denominación
            const denomResult = await pool.request()
                .input('id_denominacion', sql.Int, item.id_denominacion)
                .query('SELECT valor FROM Denominaciones WHERE id_denominacion = @id_denominacion');

            const valor = denomResult.recordset[0].valor;
            const subtotal = item.cantidad * valor;

            await pool.request()
                .input('id_sesion', sql.Int, id_sesion)
                .input('id_denominacion', sql.Int, item.id_denominacion)
                .input('cantidad', sql.Int, item.cantidad)
                .input('subtotal', sql.Decimal(15, 2), subtotal)
                .query(`
                    INSERT INTO Arqueo_Detalle (id_sesion, id_denominacion, cantidad, subtotal)
                    VALUES (@id_sesion, @id_denominacion, @cantidad, @subtotal)
                `);
        }

        res.json({ success: true, mensaje: 'Conteo guardado exitosamente' });
    } catch (err) {
        console.error('Error guardando conteo:', err);
        res.status(500).json({ error: 'Error guardando conteo' });
    }
});

// Cerrar sesión
app.post('/api/closing/close', async (req, res) => {
    try {
        const { id_sesion } = req.body;
        const pool = await getConnection();

        // Llamar al stored procedure
        const result = await pool.request()
            .input('id_sesion', sql.Int, id_sesion)
            .execute('sp_RealizarCierreCaja');

        res.json({
            success: true,
            resultado: result.recordset[0],
            mensaje: 'Sesión cerrada exitosamente'
        });
    } catch (err) {
        console.error('Error cerrando sesión:', err);
        res.status(500).json({ error: 'Error cerrando sesión' });
    }
});

// Obtener resumen de sesión
app.get('/api/closing/summary', async (req, res) => {
    try {
        const { id_sesion } = req.query;
        const pool = await getConnection();

        // Obtener datos de la sesión
        const sesionResult = await pool.request()
            .input('id_sesion', sql.Int, id_sesion)
            .query('SELECT * FROM Sesiones_Caja WHERE id_sesion = @id_sesion');

        // Calcular total del sistema (transacciones)
        const transResult = await pool.request()
            .input('id_sesion', sql.Int, id_sesion)
            .query(`
                SELECT 
                    SUM(CASE WHEN tipo_transaccion = 'Deposito' THEN monto ELSE 0 END) as total_depositos,
                    SUM(CASE WHEN tipo_transaccion = 'Retiro' THEN monto ELSE 0 END) as total_retiros,
                    COUNT(*) as total_count
                FROM Transacciones_Bancarias
                WHERE id_sesion = @id_sesion
            `);

        // Calcular total de facturas
        const factResult = await pool.request()
            .input('id_sesion', sql.Int, id_sesion)
            .query('SELECT SUM(total_final) as total_facturas, COUNT(*) as cantidad FROM Facturas WHERE id_sesion = @id_sesion');

        // Obtener arqueo
        const arqueoResult = await pool.request()
            .input('id_sesion', sql.Int, id_sesion)
            .query('SELECT SUM(subtotal) as total_fisico FROM Arqueo_Detalle WHERE id_sesion = @id_sesion');

        res.json({
            success: true,
            sesion: sesionResult.recordset[0],
            transacciones: transResult.recordset[0],
            facturas: factResult.recordset[0],
            arqueo: arqueoResult.recordset[0]
        });
    } catch (err) {
        console.error('Error obteniendo resumen:', err);
        res.status(500).json({ error: 'Error obteniendo resumen' });
    }
});

// =============================================
// RUTAS ADMINISTRATIVAS (CRUD)
// =============================================

// --- USUARIOS ---
app.get('/api/admin/users', async (req, res) => {
    try {
        const pool = await getConnection();
        const result = await pool.request().query(`
            SELECT u.id_usuario, u.username, u.nombre_completo, u.estado, u.id_rol, u.id_sucursal, r.nombre_rol 
            FROM Usuarios u
            JOIN Roles r ON u.id_rol = r.id_rol
        `);
        res.json({ success: true, users: result.recordset });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/users', async (req, res) => {
    try {
        const { username, password, nombre, id_rol, id_sucursal } = req.body;
        const pool = await getConnection();

        await pool.request()
            .input('user', sql.NVarChar, username)
            .input('pass', sql.NVarChar, password)
            .input('nom', sql.NVarChar, nombre)
            .input('rol', sql.Int, id_rol)
            .input('suc', sql.Int, id_sucursal)
            .query(`
                INSERT INTO Usuarios (username, password_hash, nombre_completo, id_rol, id_sucursal, estado)
                VALUES (@user, @pass, @nom, @rol, @suc, 'Activo')
            `);

        res.json({ success: true, message: 'Usuario creado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- PRODUCTOS ---
app.get('/api/admin/products', async (req, res) => {
    try {
        const pool = await getConnection();
        const result = await pool.request().query('SELECT * FROM Productos');
        res.json({ success: true, products: result.recordset });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/products', async (req, res) => {
    try {
        const { codigo, descripcion, precio, stock } = req.body;
        const pool = await getConnection();

        await pool.request()
            .input('cod', sql.NVarChar, codigo)
            .input('desc', sql.NVarChar, descripcion)
            .input('pre', sql.Decimal(12, 2), precio)
            .input('stk', sql.Int, stock)
            .query(`
                IF EXISTS (SELECT 1 FROM Productos WHERE codigo_barra = @cod)
                    UPDATE Productos SET descripcion=@desc, precio_unitario=@pre, stock_actual=@stk WHERE codigo_barra=@cod
                ELSE
                    INSERT INTO Productos (codigo_barra, descripcion, precio_unitario, stock_actual, impuesto_itbis)
                    VALUES (@cod, @desc, @pre, @stk, 18.00)
            `);

        res.json({ success: true, message: 'Producto guardado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// --- CLIENTES ---
app.get('/api/admin/clients', async (req, res) => {
    try {
        const pool = await getConnection();
        const result = await pool.request().query(`
            SELECT c.id_cliente, c.nombre_completo, c.documento_identidad, c.telefono, c.direccion,
                   cb.numero_cuenta, cb.saldo_actual
            FROM Clientes c
            LEFT JOIN Cuentas_Bancarias cb ON c.id_cliente = cb.id_cliente
        `);
        res.json({ success: true, clients: result.recordset });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/admin/clients', async (req, res) => {
    try {
        const { nombre, cedula, direccion, telefono, saldo_inicial } = req.body;
        const pool = await getConnection();
        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            // Create the client
            const clientResult = await transaction.request()
                .input('nom', sql.NVarChar, nombre)
                .input('ced', sql.NVarChar, cedula)
                .input('dir', sql.NVarChar, direccion)
                .input('tel', sql.NVarChar, telefono)
                .query(`
                    INSERT INTO Clientes (nombre_completo, documento_identidad, direccion, telefono)
                    OUTPUT INSERTED.id_cliente
                    VALUES (@nom, @ced, @dir, @tel)
                `);

            const id_cliente = clientResult.recordset[0].id_cliente;

            // Generate account number (simple format: 1000000 + id)
            const numero_cuenta = (1000000 + id_cliente).toString();

            // Create bank account for the client
            await transaction.request()
                .input('id_cliente', sql.Int, id_cliente)
                .input('numero_cuenta', sql.NVarChar, numero_cuenta)
                .input('saldo', sql.Decimal(18, 2), saldo_inicial || 0)
                .query(`
                    INSERT INTO Cuentas_Bancarias (id_cliente, id_tipo_cuenta, numero_cuenta, saldo_actual, moneda, estado)
                    VALUES (@id_cliente, 1, @numero_cuenta, @saldo, 'DOP', 'Activa')
                `);

            await transaction.commit();

            res.json({
                success: true,
                id_cliente,
                numero_cuenta,
                mensaje: 'Cliente y cuenta bancaria creados exitosamente'
            });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        console.error('Error creating client:', err);
        res.status(500).json({ error: err.message });
    }
});

// --- PUT ENDPOINTS (UPDATE) ---

app.put('/api/admin/clients/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nombre, cedula, direccion, telefono } = req.body;
        const pool = await getConnection();

        await pool.request()
            .input('id', sql.Int, id)
            .input('nom', sql.NVarChar, nombre)
            .input('ced', sql.NVarChar, cedula)
            .input('dir', sql.NVarChar, direccion)
            .input('tel', sql.NVarChar, telefono)
            .query(`
                UPDATE Clientes 
                SET nombre_completo=@nom, documento_identidad=@ced, direccion=@dir, telefono=@tel
                WHERE id_cliente = @id
            `);

        res.json({ success: true, message: 'Cliente actualizado' });
    } catch (err) {
        console.error('Error PUT admin/clients:', err);
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/admin/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { username, nombre, id_rol, id_sucursal, password } = req.body;
        const pool = await getConnection();

        const request = pool.request()
            .input('id', sql.Int, id)
            .input('user', sql.NVarChar, username)
            .input('nom', sql.NVarChar, nombre)
            .input('rol', sql.Int, id_rol)
            .input('suc', sql.Int, id_sucursal);

        let query = `
            UPDATE Usuarios 
            SET username=@user, nombre_completo=@nom, id_rol=@rol, id_sucursal=@suc
        `;

        if (password && password.trim() !== '') {
            request.input('pass', sql.NVarChar, password);
            query += `, password_hash=@pass`;
        }

        query += ` WHERE id_usuario = @id`;

        await request.query(query);

        res.json({ success: true, message: 'Usuario actualizado' });
    } catch (err) {
        console.error('Error PUT admin/users:', err);
        res.status(500).json({ error: err.message });
    }
});

// =============================================
// START SERVER (Network Accessible)
// =============================================
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // Escuchar en todas las interfaces de red

app.listen(PORT, HOST, () => {
    console.log(`\n🚀 Servidor corriendo en http://localhost:${PORT}`);

    // Obtener y mostrar la IP local
    const os = require('os');
    const networkInterfaces = os.networkInterfaces();

    console.log('\n📡 Acceso desde la red local:');
    Object.keys(networkInterfaces).forEach(interfaceName => {
        networkInterfaces[interfaceName].forEach(iface => {
            // Solo mostrar IPv4 y no loopback
            if (iface.family === 'IPv4' && !iface.internal) {
                console.log(`   http://${iface.address}:${PORT}`);
            }
        });
    });

    console.log('\n✅ Rutas Admin registradas: /api/admin/users, /api/admin/products, /api/admin/clients (CRUD)');
    getConnection(); // Inicializar conexión
});


