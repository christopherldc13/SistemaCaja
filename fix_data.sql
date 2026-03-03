USE caja_bancaria;
GO

-- =============================================
-- 1. DEPENDENCIAS BÁSICAS (ROLES, TIPOS, ETC)
-- =============================================

-- Roles
IF NOT EXISTS (SELECT 1 FROM Roles WHERE nombre_rol = 'Administrador') INSERT INTO Roles (nombre_rol) VALUES ('Administrador');
IF NOT EXISTS (SELECT 1 FROM Roles WHERE nombre_rol = 'Supervisor de Caja') INSERT INTO Roles (nombre_rol) VALUES ('Supervisor de Caja');
IF NOT EXISTS (SELECT 1 FROM Roles WHERE nombre_rol = 'Cajero Bancario') INSERT INTO Roles (nombre_rol) VALUES ('Cajero Bancario');
IF NOT EXISTS (SELECT 1 FROM Roles WHERE nombre_rol = 'Cajero Comercial') INSERT INTO Roles (nombre_rol) VALUES ('Cajero Comercial');

-- Tipos de Cuenta
IF NOT EXISTS (SELECT 1 FROM Tipos_Cuenta WHERE nombre = 'Cuenta de Ahorros') INSERT INTO Tipos_Cuenta (nombre, tasa_interes) VALUES ('Cuenta de Ahorros', 2.50);
IF NOT EXISTS (SELECT 1 FROM Tipos_Cuenta WHERE nombre = 'Cuenta Corriente') INSERT INTO Tipos_Cuenta (nombre, tasa_interes) VALUES ('Cuenta Corriente', 0.00);
IF NOT EXISTS (SELECT 1 FROM Tipos_Cuenta WHERE nombre = 'Préstamo Personal') INSERT INTO Tipos_Cuenta (nombre, tasa_interes) VALUES ('Préstamo Personal', 18.00);

-- Denominaciones
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 2000) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (2000.00, 'Billete', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 1000) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (1000.00, 'Billete', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 500) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (500.00, 'Billete', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 200) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (200.00, 'Billete', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 100) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (100.00, 'Billete', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 50) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (50.00, 'Billete', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 25) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (25.00, 'Moneda', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 10) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (10.00, 'Moneda', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 5) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (5.00, 'Moneda', 'DOP');
IF NOT EXISTS (SELECT 1 FROM Denominaciones WHERE valor = 1) INSERT INTO Denominaciones (valor, tipo, moneda) VALUES (1.00, 'Moneda', 'DOP');

-- Sucursales
IF NOT EXISTS (SELECT 1 FROM Sucursales WHERE nombre = 'Sucursal Principal') 
    INSERT INTO Sucursales (nombre, direccion, telefono) VALUES ('Sucursal Principal', 'Av. 27 de Febrero, Santo Domingo', '809-555-0001');

IF NOT EXISTS (SELECT 1 FROM Sucursales WHERE nombre = 'Sucursal Norte') 
    INSERT INTO Sucursales (nombre, direccion, telefono) VALUES ('Sucursal Norte', 'Av. Independencia, Santiago', '809-555-0002');
GO

-- =============================================
-- 2. USUARIOS Y CAJAS (Con Lookup de IDs)
-- =============================================
DECLARE @IdSucursalMain INT = (SELECT TOP 1 id_sucursal FROM Sucursales WHERE nombre = 'Sucursal Principal');
DECLARE @IdSucursalNorte INT = (SELECT TOP 1 id_sucursal FROM Sucursales WHERE nombre = 'Sucursal Norte');

DECLARE @IdRolAdmin INT = (SELECT TOP 1 id_rol FROM Roles WHERE nombre_rol = 'Administrador');
DECLARE @IdRolCajeroB INT = (SELECT TOP 1 id_rol FROM Roles WHERE nombre_rol = 'Cajero Bancario');
DECLARE @IdRolCajeroC INT = (SELECT TOP 1 id_rol FROM Roles WHERE nombre_rol = 'Cajero Comercial');

-- Usuarios
IF NOT EXISTS (SELECT 1 FROM Usuarios WHERE username = 'admin')
BEGIN
    INSERT INTO Usuarios (id_sucursal, id_rol, nombre_completo, username, password_hash, estado)
    VALUES (@IdSucursalMain, @IdRolAdmin, 'Administrador Sistema', 'admin', 'admin123', 'Activo');
END

IF NOT EXISTS (SELECT 1 FROM Usuarios WHERE username = 'cajero1')
BEGIN
    INSERT INTO Usuarios (id_sucursal, id_rol, nombre_completo, username, password_hash, estado)
    VALUES (@IdSucursalMain, @IdRolCajeroB, 'Juan Pérez', 'cajero1', 'cajero123', 'Activo');
END

IF NOT EXISTS (SELECT 1 FROM Usuarios WHERE username = 'cajero2')
BEGIN
    INSERT INTO Usuarios (id_sucursal, id_rol, nombre_completo, username, password_hash, estado)
    VALUES (@IdSucursalNorte, @IdRolCajeroC, 'María García', 'cajero2', 'cajero123', 'Activo');
END

-- Cajas
IF NOT EXISTS (SELECT 1 FROM Cajas WHERE nombre_identificador = 'Caja 1')
    INSERT INTO Cajas (id_sucursal, nombre_identificador, tipo) VALUES (@IdSucursalMain, 'Caja 1', 'Mixta');

IF NOT EXISTS (SELECT 1 FROM Cajas WHERE nombre_identificador = 'Caja 2')
    INSERT INTO Cajas (id_sucursal, nombre_identificador, tipo) VALUES (@IdSucursalMain, 'Caja 2', 'Bancaria');

IF NOT EXISTS (SELECT 1 FROM Cajas WHERE nombre_identificador = 'Caja 3')
    INSERT INTO Cajas (id_sucursal, nombre_identificador, tipo) VALUES (@IdSucursalNorte, 'Caja 3', 'Comercial');
GO

-- =============================================
-- 3. CLIENTES, CUENTAS Y PRODUCTOS
-- =============================================

-- Clientes
IF NOT EXISTS (SELECT 1 FROM Clientes WHERE documento_identidad = '001-0000001-0')
    INSERT INTO Clientes (nombre_completo, documento_identidad, direccion, telefono) VALUES ('Carlos Rodríguez', '001-0000001-0', 'Calle Primera #123', '809-111-1111');

IF NOT EXISTS (SELECT 1 FROM Clientes WHERE documento_identidad = '001-0000002-1')
    INSERT INTO Clientes (nombre_completo, documento_identidad, direccion, telefono) VALUES ('Ana Martínez', '001-0000002-1', 'Calle Segunda #456', '809-222-2222');

-- Cuentas (Lookup de IDs)
DECLARE @IdCliente1 INT = (SELECT TOP 1 id_cliente FROM Clientes WHERE documento_identidad = '001-0000001-0');
DECLARE @IdCliente2 INT = (SELECT TOP 1 id_cliente FROM Clientes WHERE documento_identidad = '001-0000002-1');
DECLARE @IdTipoAhorro INT = (SELECT TOP 1 id_tipo_cuenta FROM Tipos_Cuenta WHERE nombre = 'Cuenta de Ahorros');
DECLARE @IdTipoCorriente INT = (SELECT TOP 1 id_tipo_cuenta FROM Tipos_Cuenta WHERE nombre = 'Cuenta Corriente');

IF NOT EXISTS (SELECT 1 FROM Cuentas_Bancarias WHERE numero_cuenta = '1000000001')
    INSERT INTO Cuentas_Bancarias (id_cliente, id_tipo_cuenta, numero_cuenta, saldo_actual, moneda, estado) 
    VALUES (@IdCliente1, @IdTipoAhorro, '1000000001', 50000.00, 'DOP', 'Activa');

IF NOT EXISTS (SELECT 1 FROM Cuentas_Bancarias WHERE numero_cuenta = '1000000002')
    INSERT INTO Cuentas_Bancarias (id_cliente, id_tipo_cuenta, numero_cuenta, saldo_actual, moneda, estado) 
    VALUES (@IdCliente2, @IdTipoCorriente, '1000000002', 75000.00, 'DOP', 'Activa');

-- Productos
IF NOT EXISTS (SELECT 1 FROM Productos WHERE codigo_barra = '7501234567890')
    INSERT INTO Productos (codigo_barra, descripcion, precio_unitario, impuesto_itbis, stock_actual) 
    VALUES ('7501234567890', 'Arroz Premium 5lb', 250.00, 18.00, 100);

IF NOT EXISTS (SELECT 1 FROM Productos WHERE codigo_barra = '7501234567891')
    INSERT INTO Productos (codigo_barra, descripcion, precio_unitario, impuesto_itbis, stock_actual) 
    VALUES ('7501234567891', 'Aceite Vegetal 1L', 180.00, 18.00, 50);

PRINT '=== CARGA DE DATOS COMPLETADA CON ÉXITO ===';
GO
