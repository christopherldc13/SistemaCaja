const sql = require('mssql/msnodesqlv8');

// Configuración para usar el driver nativo (igual que sqlcmd)
// Esto evita problemas de puertos TCP/IP al usar Shared Memory o Named Pipes
const config = {
    server: 'AUXBASDAT01\\CHRISTOPHER',
    database: 'caja_bancaria',
    options: {
        trustedConnection: true,
        enableArithAbort: true,
        trustServerCertificate: true
    },
    // No especificamos 'driver' aquí porque ya cargamos 'mssql/msnodesqlv8'
    // No especificamos puerto ni instanceName para dejar que el driver nativo resuelva
};

// Pool de conexiones
let pool = null;

async function getConnection() {
    try {
        if (pool) {
            return pool;
        }
        pool = await sql.connect(config);
        console.log('✅ Conexión exitosa a SQL Server (Driver Nativo)');
        return pool;
    } catch (err) {
        console.error('❌ Error de conexión a SQL Server:', err);
        throw err;
    }
}

module.exports = {
    getConnection,
    sql
};
