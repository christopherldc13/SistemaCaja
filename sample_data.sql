-- =============================================
-- DATOS DE PRUEBA PARA EL SISTEMA
-- =============================================

USE caja_bancaria;
GO

-- Insertar Sucursales de prueba
IF NOT EXISTS (SELECT 1 FROM Sucursales WHERE nombre = 'Sucursal Principal')
BEGIN
    INSERT INTO Sucursales (nombre, direccion, telefono) VALUES
    ('Sucursal Principal', 'Av. 27 de Febrero, Santo Domingo', '809-555-0001'),
    ('Sucursal Norte', 'Av. Independencia, Santiago', '809-555-0002');
END
GO

-- Insertar Usuarios de prueba (NOTA: En producción usar hash de contraseñas)
IF NOT EXISTS (SELECT 1 FROM Usuarios WHERE username = 'admin')
BEGIN
    INSERT INTO Usuarios (id_sucursal, id_rol, nombre_completo, username, password_hash, estado) VALUES
    (1, 1, 'Administrador Sistema', 'admin', 'admin123', 'Activo'),
    (1, 3, 'Juan Pérez', 'cajero1', 'cajero123', 'Activo'),
    (2, 3, 'María García', 'cajero2', 'cajero123', 'Activo');
END
GO

-- Insertar Cajas
IF NOT EXISTS (SELECT 1 FROM Cajas WHERE nombre_identificador = 'Caja 1')
BEGIN
    INSERT INTO Cajas (id_sucursal, nombre_identificador, tipo) VALUES
    (1, 'Caja 1', 'Mixta'),
    (1, 'Caja 2', 'Bancaria'),
    (2, 'Caja 3', 'Comercial');
END
GO

-- Insertar Clientes de prueba
IF NOT EXISTS (SELECT 1 FROM Clientes WHERE documento_identidad = '001-0000001-0')
BEGIN
    INSERT INTO Clientes (nombre_completo, documento_identidad, direccion, telefono) VALUES
    ('Carlos Rodríguez', '001-0000001-0', 'Calle Primera #123', '809-111-1111'),
    ('Ana Martínez', '001-0000002-1', 'Calle Segunda #456', '809-222-2222'),
    ('Luis Fernández', '001-0000003-2', 'Calle Tercera #789', '809-333-3333');
END
GO

-- Insertar Cuentas Bancarias
IF NOT EXISTS (SELECT 1 FROM Cuentas_Bancarias WHERE numero_cuenta = '1000000001')
BEGIN
    INSERT INTO Cuentas_Bancarias (id_cliente, id_tipo_cuenta, numero_cuenta, saldo_actual, moneda, estado) VALUES
    (1, 1, '1000000001', 50000.00, 'DOP', 'Activa'),
    (2, 2, '1000000002', 75000.00, 'DOP', 'Activa'),
    (3, 1, '1000000003', 100000.00, 'DOP', 'Activa');
END
GO

-- Insertar Productos de prueba
IF NOT EXISTS (SELECT 1 FROM Productos WHERE codigo_barra = '7501234567890')
BEGIN
    INSERT INTO Productos (codigo_barra, descripcion, precio_unitario, impuesto_itbis, stock_actual) VALUES
    ('7501234567890', 'Arroz Premium 5lb', 250.00, 18.00, 100),
    ('7501234567891', 'Aceite Vegetal 1L', 180.00, 18.00, 50),
    ('7501234567892', 'Azúcar Blanca 2lb', 120.00, 18.00, 75),
    ('7501234567893', 'Leche Entera 1L', 95.00, 18.00, 60),
    ('7501234567894', 'Pan de Sandwich', 85.00, 18.00, 40);
END
GO

PRINT 'Datos de prueba insertados exitosamente';
GO
