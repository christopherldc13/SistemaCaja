# Sistema de Caja Bancaria y Comercial

Sistema completo de gestión de caja para operaciones bancarias y comerciales, desarrollado con Node.js y SQL Server.

## 🚀 Características

### Módulo de Seguridad
- ✅ Login con validación de usuarios y roles
- ✅ Apertura de caja con monto inicial
- ✅ Control de sesiones por caja

### Módulo Bancario
- ✅ Búsqueda de clientes por cédula, nombre o cuenta
- ✅ Depósitos y retiros con actualización de saldo
- ✅ Manejo de cheques (propios y de terceros)
- ✅ Alerta automática de cumplimiento (Ley 155-17) para transacciones >$10,000 USD
- ✅ Registro de reportes IF01

### Módulo Comercial (POS)
- ✅ Búsqueda de productos por código de barras o descripción
- ✅ Carrito de compras con cálculo automático
- ✅ Cálculo de ITBIS (18%) en tiempo real
- ✅ Selección de tipo de NCF (Crédito Fiscal, Consumo Final, etc.)
- ✅ Múltiples métodos de pago
- ✅ Actualización automática de inventario

### Módulo de Cierre y Arqueo
- ✅ Resumen del sistema (apertura, transacciones, facturas)
- ✅ Conteo de efectivo por denominación con cálculo en tiempo real
- ✅ Cierre automático con stored procedure
- ✅ Detección de sobrantes/faltantes

## 📋 Requisitos Previos

- Node.js (v14 o superior)
- SQL Server (con Windows Authentication)
- Servidor: `AUXBASDAT01\CHRISTOPHER`
- Base de datos: `caja_bancaria`

## 🛠️ Instalación

1. **Instalar dependencias:**
```bash
npm install
```

2. **Ejecutar el stored procedure en SQL Server:**
```bash
# Conectarse a SQL Server y ejecutar:
sqlcmd -S AUXBASDAT01\CHRISTOPHER -d caja_bancaria -i sp_RealizarCierreCaja.sql
```

3. **Cargar datos de prueba (opcional):**
```bash
sqlcmd -S AUXBASDAT01\CHRISTOPHER -d caja_bancaria -i sample_data.sql
```

## 🚀 Uso

1. **Iniciar el servidor:**
```bash
npm start
```

2. **Abrir el navegador:**
```
http://localhost:3000
```

3. **Credenciales de prueba:**
- Usuario: `admin` / Contraseña: `admin123`
- Usuario: `cajero1` / Contraseña: `cajero123`

## 📁 Estructura del Proyecto

```
SistemaCaja/
├── db.js                      # Configuración de conexión a SQL Server
├── server.js                  # API REST con Express
├── sp_RealizarCierreCaja.sql  # Stored Procedure para cierre
├── sample_data.sql            # Datos de prueba
├── package.json               # Dependencias
└── public/
    ├── index.html             # Interfaz principal
    ├── styles.css             # Estilos premium
    └── app.js                 # Lógica del frontend
```

## 🔌 API Endpoints

### Autenticación
- `POST /api/auth/login` - Login de usuario

### Configuración
- `GET /api/config/init` - Obtener denominaciones, NCF types, roles

### Sesiones
- `POST /api/session/open` - Abrir sesión de caja
- `GET /api/session/cajas` - Obtener cajas disponibles

### Bancario
- `GET /api/banking/clients` - Buscar clientes
- `POST /api/banking/transaction` - Realizar transacción
- `POST /api/compliance/if01` - Registrar reporte IF01

### Comercial
- `GET /api/commercial/products` - Buscar productos
- `POST /api/commercial/invoice` - Crear factura

### Cierre
- `GET /api/closing/summary` - Resumen de sesión
- `POST /api/closing/count` - Guardar conteo de efectivo
- `POST /api/closing/close` - Cerrar sesión (ejecuta SP)

## 🎨 Características de Diseño

- ✨ Interfaz moderna con glassmorphism
- 🌈 Gradientes y animaciones suaves
- 📱 Diseño responsive
- 🎯 Cálculos en tiempo real
- 🧾 Vouchers/Recibos imprimibles
- ⚠️ Alertas de cumplimiento normativo

## 🔒 Seguridad

⚠️ **IMPORTANTE**: Este sistema usa contraseñas en texto plano para demostración. En producción:
- Implementar bcrypt para hash de contraseñas
- Usar JWT para autenticación
- Implementar HTTPS
- Validar permisos por rol

## 📝 Notas Técnicas

- La conexión usa `msnodesqlv8` para Windows Authentication
- El ITBIS se calcula automáticamente al 18%
- Las transacciones >DOP 600,000 (~$10,000 USD) requieren IF01
- El cierre de caja usa un stored procedure para garantizar integridad

## 🤝 Soporte

Para problemas o preguntas, contactar al administrador del sistema.

---

**Desarrollado para cumplir con las normativas de INFOTEP y la Ley 155-17**
