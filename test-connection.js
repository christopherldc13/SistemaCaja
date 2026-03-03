const sql = require('mssql');

// =============================================
// CONFIGURACIONES ALTERNATIVAS
// Prueba cada una hasta encontrar la que funcione
// =============================================

// OPCIÓN 1: Con puerto específico (más confiable)
const config1 = {
    server: 'AUXBASDAT01',
    database: 'caja_bancaria',
    authentication: {
        type: 'ntlm',
        options: {
            domain: '',
            userName: '',
            password: ''
        }
    },
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true,
        port: 1433, // Puerto por defecto, cámbialo si es diferente
        connectTimeout: 30000,
        requestTimeout: 30000
    }
};

// OPCIÓN 2: Con instancia nombrada (requiere SQL Browser)
const config2 = {
    server: 'AUXBASDAT01',
    database: 'caja_bancaria',
    authentication: {
        type: 'ntlm',
        options: {
            domain: '',
            userName: '',
            password: ''
        }
    },
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true,
        instanceName: 'CHRISTOPHER',
        connectTimeout: 30000,
        requestTimeout: 30000
    }
};

// OPCIÓN 3: Formato servidor\instancia directo
const config3 = {
    server: 'AUXBASDAT01\\CHRISTOPHER',
    database: 'caja_bancaria',
    authentication: {
        type: 'ntlm',
        options: {
            domain: '',
            userName: '',
            password: ''
        }
    },
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true,
        connectTimeout: 30000,
        requestTimeout: 30000
    }
};

// =============================================
// FUNCIÓN DE PRUEBA
// =============================================
async function testConnection(config, name) {
    console.log(`\n🔍 Probando ${name}...`);
    try {
        const pool = await sql.connect(config);
        console.log(`✅ ${name} - CONEXIÓN EXITOSA`);

        // Probar una consulta simple
        const result = await pool.request().query('SELECT @@VERSION as version, DB_NAME() as database');
        console.log(`   Base de datos: ${result.recordset[0].database}`);
        console.log(`   Versión: ${result.recordset[0].version.substring(0, 50)}...`);

        await pool.close();
        return true;
    } catch (err) {
        console.log(`❌ ${name} - FALLÓ`);
        console.log(`   Error: ${err.message}`);
        return false;
    }
}

// =============================================
// EJECUTAR PRUEBAS
// =============================================
async function runTests() {
    console.log('='.repeat(60));
    console.log('DIAGNÓSTICO DE CONEXIÓN A SQL SERVER');
    console.log('='.repeat(60));

    const configs = [
        { config: config1, name: 'OPCIÓN 1: Puerto específico (1433)' },
        { config: config2, name: 'OPCIÓN 2: Instancia nombrada' },
        { config: config3, name: 'OPCIÓN 3: Servidor\\Instancia' }
    ];

    for (const { config, name } of configs) {
        const success = await testConnection(config, name);
        if (success) {
            console.log('\n' + '='.repeat(60));
            console.log('✅ CONFIGURACIÓN EXITOSA ENCONTRADA');
            console.log('='.repeat(60));
            console.log('\nCopia esta configuración en db.js:');
            console.log(JSON.stringify(config, null, 2));
            return;
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log('❌ NINGUNA CONFIGURACIÓN FUNCIONÓ');
    console.log('='.repeat(60));
    console.log('\nPosibles soluciones:');
    console.log('1. Verifica que SQL Server Browser esté corriendo');
    console.log('2. Verifica el puerto de la instancia CHRISTOPHER');
    console.log('3. Ejecuta en SQL Server: SELECT @@SERVERNAME, @@VERSION');
    console.log('4. Verifica la configuración de red de SQL Server');
}

runTests().catch(console.error);
