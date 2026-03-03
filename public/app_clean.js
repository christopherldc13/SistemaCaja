// =============================================
// ESTADO GLOBAL DE LA APLICACIÓN
// =============================================
const AppState = {
    user: null,
    session: null,
    config: {
        denominaciones: [],
        ncf_types: [],
        roles: []
    },
    cart: [],
    currentClient: null
};

// Dynamic API URL - works both locally and from network
const API_URL = `http://${window.location.hostname}:3000/api`;

// =============================================
// UTILIDADES UI/UX MEJORADAS
// =============================================

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let iconClass = 'fa-check-circle';
    if (type === 'error') iconClass = 'fa-exclamation-circle';
    if (type === 'info') iconClass = 'fa-info-circle';

    toast.innerHTML = `
        <i class="fa-solid ${iconClass} toast-icon"></i>
        <div class="toast-content">
            <h4>${type.charAt(0).toUpperCase() + type.slice(1)}</h4>
            <p>${message}</p>
        </div>
    `;

    container.appendChild(toast);

    // Remove after 3 seconds
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function formatCurrency(amount) {
    if (amount === undefined || amount === null) return 'DOP 0.00';
    return `DOP ${parseFloat(amount).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// =============================================
// NAVEGACIÓN Y LAYOUT
// =============================================

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const modules = document.querySelectorAll('.module');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const moduleId = item.dataset.module;

            // Update Sidebar
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Update Main Content
            modules.forEach(mod => {
                mod.style.display = 'none';
                mod.classList.remove('active');
            });

            const targetModule = document.getElementById(`${moduleId}-module`);
            if (targetModule) {
                targetModule.style.display = 'block';
                targetModule.classList.add('active');
            }
        });
    });
}

function showAppLayout() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('app-layout').classList.add('active');

    // Update Profile Info
    document.getElementById('profile-name').textContent = AppState.user.nombre.split(' ')[0]; // First name only
    document.getElementById('profile-role').textContent = AppState.user.rol;
    document.getElementById('avatar-initials').textContent = AppState.user.nombre.charAt(0);
}

// =============================================
// INICIALIZACIÓN
// =============================================
document.addEventListener('DOMContentLoaded', async () => {
    initNavigation();

    // Check if configuration needs to be loaded (can do this silently)
    loadConfig();

    // Listeners
    setupEventListeners();
});

async function loadConfig() {
    try {
        const response = await fetch(`${API_URL}/config/init`);
        const data = await response.json();
        if (data.success) {
            AppState.config = data;
        }
    } catch (error) {
        console.error('Error cargando configuración inicial');
    }
}

// =============================================
// EVENT LISTENERS
// =============================================
function setupEventListeners() {
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('apertura-form').addEventListener('submit', handleApertura);

    // Banking
    document.getElementById('search-client-btn').addEventListener('click', searchClients);
    document.getElementById('transaction-form').addEventListener('submit', handleTransaction);
    document.getElementById('trans-tipo').addEventListener('change', (e) => {
        document.getElementById('cheque-section').style.display = e.target.value === 'Deposito' ? 'block' : 'none';
    });

    // Commercial
    document.getElementById('search-product-btn').addEventListener('click', searchProducts);
    document.getElementById('process-sale-btn').addEventListener('click', processSale);
    document.getElementById('ncf-type').addEventListener('change', (e) => {
        const rncGroup = document.getElementById('rnc-group');
        const rncInput = document.getElementById('client-rnc');

        // B01 = Crédito Fiscal
        if (e.target.value === 'B01') {
            rncGroup.style.display = 'block';
            rncInput.setAttribute('required', 'true');
        } else {
            rncGroup.style.display = 'none';
            rncInput.removeAttribute('required');
            rncInput.value = ''; // Clean on hide
        }
    });

    // Closing
    document.getElementById('load-summary-btn').addEventListener('click', loadSessionSummary);
    document.getElementById('save-count-btn').addEventListener('click', saveCashCount);
    document.getElementById('close-session-btn').addEventListener('click', closeSession);
}


// =============================================
// LOGIN Y APERTURA
// =============================================
async function handleLogin(e) {
    e.preventDefault();
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const btn = e.target.querySelector('button');

    // Loading State
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verificando...';
    btn.disabled = true;

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: usernameInput.value,
                password: passwordInput.value
            })
        });

        const data = await response.json();

        if (data.success) {
            AppState.user = data.user;
            showToast(`Bienvenido, ${data.user.nombre}`);

            // Check Session Flow
            await loadCajas();
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('apertura-section').style.display = 'block';
            document.getElementById('app-layout').classList.add('active');

            // Hide sidebar initially until session is open
            document.querySelector('.sidebar').style.transform = 'translateX(-100%)';
            document.querySelector('.main-content').style.marginLeft = '0';

        } else {
            showToast(data.error || 'Credenciales inválidas', 'error');
        }
    } catch (error) {
        showToast('Error de conexión con el servidor', 'error');
    } finally {
        btn.innerHTML = 'Ingresar';
        btn.disabled = false;
    }
}

async function loadCajas() {
    try {
        const response = await fetch(`${API_URL}/session/cajas?id_sucursal=${AppState.user.id_sucursal}`);
        const data = await response.json();
        const select = document.getElementById('caja-select');
        select.innerHTML = '';
        data.cajas.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id_caja;
            opt.textContent = `${c.nombre_identificador} - ${c.tipo}`;
            select.appendChild(opt);
        });
    } catch (err) { console.error(err); }
}

async function handleApertura(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true;

    try {
        const response = await fetch(`${API_URL}/session/open`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_caja: document.getElementById('caja-select').value,
                id_usuario: AppState.user.id,
                monto_apertura: document.getElementById('monto-apertura').value
            })
        });
        const data = await response.json();

        if (data.success) {
            AppState.session = { id: data.id_sesion };
            showToast('Turno abierto exitosamente');

            // Restore Sidebar
            document.querySelector('.sidebar').style.transform = 'none';
            document.querySelector('.main-content').style.marginLeft = 'var(--sidebar-width)';
            document.getElementById('apertura-section').style.display = 'none';
            document.getElementById('dashboard-module').style.display = 'block'; // Show home

            // UPDATE DASHBOARD WELCOME
            const dashTitle = document.querySelector('#dashboard-module h1') || document.createElement('h1');
            if (!document.querySelector('#dashboard-module h1')) {
                document.querySelector('#dashboard-module').prepend(dashTitle);
            }
            dashTitle.innerHTML = `Bienvenido, <span style="color: var(--primary-color);">${AppState.user.nombre}</span>`;

            // Init Dashboard Stats
            document.getElementById('dash-balance').textContent = formatCurrency(document.getElementById('monto-apertura').value);

            // Init NCF Select
            const ncfSelect = document.getElementById('ncf-type');
            AppState.config.ncf_types.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.codigo;
                opt.textContent = `${t.codigo} - ${t.descripcion}`;
                ncfSelect.appendChild(opt);
            });

            // Init Cash Count Form
            const cashContainer = document.getElementById('cash-count-form');
            cashContainer.innerHTML = '';
            AppState.config.denominaciones.forEach(d => {
                const row = document.createElement('div');
                row.style.cssText = 'display: flex; gap: 1rem; align-items: center; margin-bottom: 0.5rem; padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 4px;';
                row.innerHTML = `
                    <span style="flex: 1;">${d.tipo} ${d.valor}</span>
                    <input type="number" class="denom-input form-control" style="width: 80px;" data-id="${d.id_denominacion}" data-value="${d.valor}" placeholder="0">
                    <span class="denom-subtotal" style="width: 100px; text-align: right;">0.00</span>
                `;
                cashContainer.appendChild(row);
            });
            // Add listeners
            document.querySelectorAll('.denom-input').forEach(i => i.addEventListener('input', calculateCashTotal));

        } else {
            showToast(data.error, 'error');
        }
    } catch (err) {
        showToast('Error al abrir caja', 'error');
    } finally {
        btn.disabled = false;
    }
}

async function handleLogout() {
    if (AppState.session && AppState.session.id) {
        if (confirm('Tiene una sesión abierta. ¿Desea cerrarla antes de salir?')) {
            await closeSession();
            return; // closeSession handles reload
        }
    }

    if (confirm('¿Cerrar sesión de usuario?')) {
        window.location.reload();
    }
}

// =============================================
// LOGICA DE BANCARIO, COMERCIAL Y CIERRE
// =============================================

// BANCARIO
async function searchClients() {
    const val = document.getElementById('client-search').value;
    if (!val) return showToast('Ingrese un criterio de búsqueda', 'info');

    const res = await fetch(`${API_URL}/banking/clients?search=${val}`);
    const data = await res.json();

    const div = document.getElementById('client-results');
    div.innerHTML = '';

    if (data.clientes.length === 0) return showToast('Cliente no encontrado', 'info');

    data.clientes.forEach(c => {
        const card = document.createElement('div');
        card.className = 'stat-card'; // Reuse style
        card.style.marginBottom = '1rem';
        card.style.cursor = 'pointer';
        card.innerHTML = `
            <div style="flex: 1;">
                <h4>${c.nombre_completo}</h4>
                <div style="color: var(--text-muted); font-size: 0.9rem;">
                    <i class="fa-solid fa-id-card"></i> ${c.documento_identidad} | 
                    <i class="fa-solid fa-piggy-bank"></i> ${c.numero_cuenta || 'Sin Cuenta'}
                </div>
            </div>
            <div style="text-align: right;">
                <h3 style="color: var(--success-color);">${formatCurrency(c.saldo_actual)}</h3>
            </div>
        `;
        card.addEventListener('click', () => {
            AppState.currentClient = c;
            document.getElementById('trans-id-cuenta').value = c.id_cuenta;
            document.getElementById('trans-cliente').value = c.nombre_completo;
            document.getElementById('trans-cuenta').value = c.numero_cuenta;
            document.getElementById('transaction-section').style.display = 'block';
            div.innerHTML = ''; // Clear results
        });
        div.appendChild(card);
    });
}

async function handleTransaction(e) {
    e.preventDefault();
    if (!confirm('¿Procesar transacción?')) return;

    // ... (Use same logic as before but with showToast)
    const formData = {
        id_sesion: AppState.session.id,
        id_cuenta: document.getElementById('trans-id-cuenta').value,
        tipo_transaccion: document.getElementById('trans-tipo').value,
        monto: document.getElementById('trans-monto').value,
        referencia_documento: document.getElementById('trans-referencia').value
    };

    try {
        const res = await fetch(`${API_URL}/banking/transaction`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        const data = await res.json();

        if (data.success) {
            showToast('Transacción Exitosa');
            showVoucher({
                tipo: 'TRANSACCIÓN BANCARIA',
                detalles: [
                    `Tipo: ${formData.tipo_transaccion}`,
                    `Monto: ${formatCurrency(formData.monto)}`,
                    `Nuevo Saldo: ${formatCurrency(data.nuevo_saldo)}`
                ]
            });
            document.getElementById('trans-id-cuenta').value = '';
            document.getElementById('trans-cliente').value = '';
            document.getElementById('trans-cuenta').value = '';

            updateDashboardStats(); // Actualizar dashboard

        } else {
            showToast(data.error, 'error');
        }
    } catch (err) { showToast('Error en transacción', 'error'); }
}


// COMERCIAL
async function searchProducts() {
    const val = document.getElementById('product-search').value;
    if (!val) return;

    const res = await fetch(`${API_URL}/commercial/products?search=${val}`);
    const data = await res.json();
    const div = document.getElementById('product-results');
    div.innerHTML = '';

    data.productos.forEach(p => {
        const row = document.createElement('div');
        row.style.cssText = 'padding: 0.75rem; border-bottom: 1px solid var(--border-color); cursor: pointer; display: flex; justify-content: space-between;';
        row.innerHTML = `<span>${p.descripcion}</span> <span style="font-weight: bold;">${formatCurrency(p.precio_unitario)}</span>`;
        row.addEventListener('click', () => {
            const exists = AppState.cart.find(x => x.id_producto === p.id_producto);
            if (exists) exists.cantidad++;
            else AppState.cart.push({ ...p, cantidad: 1, precio_venta: p.precio_unitario });
            renderCart();
        });
        div.appendChild(row);
    });
}

function renderCart() {
    const div = document.getElementById('cart-items');
    div.innerHTML = '';
    let subtotal = 0;

    AppState.cart.forEach((item, idx) => {
        subtotal += item.cantidad * item.precio_venta;
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; justify-content: space-between; margin-bottom: 0.5rem; font-size: 0.9rem;';
        row.innerHTML = `
            <div>${item.cantidad} x ${item.descripcion.substring(0, 15)}...</div>
            <div>${formatCurrency(item.cantidad * item.precio_venta)} <i class="fa-solid fa-times" style="color: red; cursor: pointer; margin-left: 5px;" onclick="removeFromCart(${idx})"></i></div>
        `;
        div.appendChild(row);
    });

    const itbis = subtotal * 0.18;
    document.getElementById('cart-subtotal').textContent = formatCurrency(subtotal);
    document.getElementById('cart-itbis').textContent = formatCurrency(itbis);
    document.getElementById('cart-total').textContent = formatCurrency(subtotal + itbis);
}

window.removeFromCart = (idx) => {
    AppState.cart.splice(idx, 1);
    renderCart();
};

async function processSale() {
    if (AppState.cart.length === 0) return showToast('Carrito vacío', 'warning');

    const ncf = document.getElementById('ncf-type').value;
    if (!ncf) return showToast('Seleccione NCF', 'warning');

    let rncCliente = null;
    const rncInput = document.getElementById('client-rnc');

    if (ncf === 'B01') {
        rncCliente = rncInput ? rncInput.value.trim() : '';
        if (!rncCliente) return showToast('El RNC/Cédula es obligatorio para Crédito Fiscal', 'warning');
    }

    try {
        const res = await fetch(`${API_URL}/commercial/invoice`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id_sesion: AppState.session.id,
                ncf: `${ncf}00000001`,
                tipo_ncf: ncf,
                rnc_cliente: rncCliente,
                items: AppState.cart,
                metodo_pago: document.getElementById('payment-method').value
            })
        });
        const data = await res.json();

        if (data.success) {
            showToast('Venta Procesada');
            showVoucher({
                tipo: ncf === 'B01' ? 'CRÉDITO FISCAL' : 'FACTURA DE CONSUMO',
                detalles: [
                    `Total: ${formatCurrency(data.total_final)}`,
                    `NCF: ${data.ncf}`
                ],
                tipo_ncf: ncf,
                rnc_cliente: rncCliente
            });
            AppState.cart = [];
            renderCart();
            updateDashboardStats();
        }
    } catch (err) { showToast('Error procesando venta', 'error'); }
}

// =============================================
// DASHBOARD STATS
// =============================================
async function updateDashboardStats() {
    // Only update if logged in and session active
    if (!AppState.session || !AppState.session.id) return;

    try {
        const res = await fetch(`${API_URL}/closing/summary?id_sesion=${AppState.session.id}`);
        const data = await res.json();

        if (data.success) {
            const apertura = data.sesion.monto_apertura || 0;
            const depositos = data.transacciones.total_depositos || 0;
            const retiros = data.transacciones.total_retiros || 0;
            const ventas = data.facturas.total_facturas || 0;

            const saldo = (apertura + depositos + ventas) - retiros;

            // Update DOM
            const saldoEl = document.getElementById('dash-saldo');
            if (saldoEl) saldoEl.textContent = formatCurrency(saldo);

            const transEl = document.getElementById('dash-trans-count');
            if (transEl) transEl.textContent = data.transacciones.total_count || '-';

            const ventasEl = document.getElementById('dash-ventas');
            if (ventasEl) ventasEl.textContent = formatCurrency(ventas);
        }
    } catch (err) {
        console.error('Error updating dashboard stats:', err);
    }
}

// =============================================
// CIERRE DE CAJA
// =============================================

function calculateCashTotal(e) {
    const input = e.target;
    const val = parseInt(input.value) || 0;
    const denom = parseFloat(input.dataset.value);
    input.nextElementSibling.textContent = formatCurrency(val * denom);

    let total = 0;
    document.querySelectorAll('.denom-input').forEach(i => {
        total += (parseInt(i.value) || 0) * parseFloat(i.dataset.value);
    });
    document.getElementById('total-fisico').textContent = formatCurrency(total);
}

async function loadSessionSummary() {
    console.log('Loading summary...');
    try {
        const res = await fetch(`${API_URL}/closing/summary?id_sesion=${AppState.session.id}`);
        const data = await res.json();
        if (data.success) {
            document.getElementById('summary-apertura').textContent = formatCurrency(data.sesion.monto_apertura);
            document.getElementById('summary-facturas').textContent = formatCurrency(data.facturas.total_facturas || 0);

            // Banking Summary
            const depositos = data.transacciones.total_depositos || 0;
            const retiros = data.transacciones.total_retiros || 0;
            document.getElementById('summary-depositos').textContent = formatCurrency(depositos);
            document.getElementById('summary-retiros').textContent = formatCurrency(retiros); // Show withdrawals as positive number in summary usually

            // Calculated System Total
            // Apertura + Depositos - Retiros + Ventas
            const totalSistema = (data.sesion.monto_apertura + depositos + (data.facturas.total_facturas || 0)) - retiros;
            document.getElementById('total-sistema').textContent = formatCurrency(totalSistema);
        }
    } catch (err) { console.error(err); }
}

async function saveCashCount() {
    const inputs = document.querySelectorAll('.denom-input');
    const conteo = [];

    inputs.forEach(i => {
        const cantidad = parseInt(i.value) || 0;
        if (cantidad > 0) {
            conteo.push({
                id_denominacion: parseInt(i.dataset.id),
                cantidad: cantidad
            });
        }
    });

    if (conteo.length === 0) {
        if (!confirm('¿Está seguro de guardar un conteo en CERO?')) return;
    }

    try {
        const res = await fetch(`${API_URL}/closing/count`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_sesion: AppState.session.id, conteo })
        });
        const data = await res.json();
        if (data.success) {
            showToast('Conteo Guardado Correctamente', 'success');
        } else {
            showToast(data.error || 'Error al guardar', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Error de red', 'error');
    }
}

async function closeSession() {
    if (!confirm('¿Cerrar caja definitivamente?')) return;

    // Auto-save count before closing
    await saveCashCount();

    try {
        const res = await fetch(`${API_URL}/closing/close`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_sesion: AppState.session.id })
        });
        const data = await res.json();
        if (data.success) {
            showToast('Caja Cerrada Correctamente');

            const dif = data.resultado.diferencia;
            let difTexto;
            if (dif < 0) {
                difTexto = `❌ Faltante: ${formatCurrency(Math.abs(dif))}`;
            } else if (dif > 0) {
                difTexto = `✅ Sobrante: ${formatCurrency(dif)}`;
            } else {
                difTexto = `✅ Cuadrado`;
            }

            showVoucher({
                tipo: 'CIERRE DE TURNO',
                detalles: [
                    `Sistema: ${formatCurrency(data.resultado.monto_cierre_sistema)}`,
                    `Físico: ${formatCurrency(data.resultado.monto_cierre_fisico)}`,
                    difTexto
                ]
            });
            setTimeout(() => window.location.reload(), 5000);
        }
    } catch (err) { showToast('Error cerrando caja', 'error'); }
}


// =============================================
// DASHBOARD STATS
// =============================================
async function updateDashboardStats() {
    // Only update if logged in and session active
    if (!AppState.session || !AppState.session.id) return;

    try {
        const res = await fetch(`${API_URL}/closing/summary?id_sesion=${AppState.session.id}`);
        const data = await res.json();

        if (data.success) {
            const apertura = data.sesion.monto_apertura || 0;
            const depositos = data.transacciones.total_depositos || 0;
            const retiros = data.transacciones.total_retiros || 0;
            const ventas = data.facturas.total_facturas || 0;

            const saldo = (apertura + depositos + ventas) - retiros;

            // Update DOM
            const saldoEl = document.getElementById('dash-saldo');
            if (saldoEl) saldoEl.textContent = formatCurrency(saldo);

            const transEl = document.getElementById('dash-trans-count');
            if (transEl) transEl.textContent = data.transacciones.total_count || '-';

            const ventasEl = document.getElementById('dash-ventas');
            if (ventasEl) ventasEl.textContent = formatCurrency(ventas);
        }
    } catch (err) {
        console.error('Error updating dashboard stats:', err);
    }
}

// =============================================
// CIERRE DE CAJA
// =============================================

function calculateCashTotal(e) {
    const input = e.target;
    const val = parseInt(input.value) || 0;
    const denom = parseFloat(input.dataset.value);
    input.nextElementSibling.textContent = formatCurrency(val * denom);

    let total = 0;
    document.querySelectorAll('.denom-input').forEach(i => {
        total += (parseInt(i.value) || 0) * parseFloat(i.dataset.value);
    });
    document.getElementById('total-fisico').textContent = formatCurrency(total);
}

async function loadSessionSummary() {
    console.log('Loading summary...');
    try {
        const res = await fetch(`${API_URL}/closing/summary?id_sesion=${AppState.session.id}`);
        const data = await res.json();
        if (data.success) {
            document.getElementById('summary-apertura').textContent = formatCurrency(data.sesion.monto_apertura);
            document.getElementById('summary-facturas').textContent = formatCurrency(data.facturas.total_facturas || 0);

            // Banking Summary
            const depositos = data.transacciones.total_depositos || 0;
            const retiros = data.transacciones.total_retiros || 0;
            document.getElementById('summary-depositos').textContent = formatCurrency(depositos);
            document.getElementById('summary-retiros').textContent = formatCurrency(retiros); // Show withdrawals as positive number in summary usually

            // Calculated System Total
            // Apertura + Depositos - Retiros + Ventas
            const totalSistema = (data.sesion.monto_apertura + depositos + (data.facturas.total_facturas || 0)) - retiros;
            document.getElementById('total-sistema').textContent = formatCurrency(totalSistema);
        }
    } catch (err) { console.error(err); }
}

async function saveCashCount() {
    const inputs = document.querySelectorAll('.denom-input');
    const conteo = [];

    inputs.forEach(i => {
        const cantidad = parseInt(i.value) || 0;
        if (cantidad > 0) {
            conteo.push({
                id_denominacion: parseInt(i.dataset.id),
                cantidad: cantidad
            });
        }
    });

    if (conteo.length === 0) {
        if (!confirm('¿Está seguro de guardar un conteo en CERO?')) return;
    }

    try {
        const res = await fetch(`${API_URL}/closing/count`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_sesion: AppState.session.id, conteo })
        });
        const data = await res.json();
        if (data.success) {
            showToast('Conteo Guardado Correctamente', 'success');
        } else {
            showToast(data.error || 'Error al guardar', 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Error de red', 'error');
    }
}

async function closeSession() {
    if (!confirm('¿Cerrar caja definitivamente?')) return;

    // Auto-save count before closing
    await saveCashCount();

    try {
        const res = await fetch(`${API_URL}/closing/close`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_sesion: AppState.session.id })
        });
        const data = await res.json();
        if (data.success) {
            showToast('Caja Cerrada Correctamente');

            const dif = data.resultado.diferencia;
            let difTexto;
            if (dif < 0) {
                difTexto = `❌ Faltante: ${formatCurrency(Math.abs(dif))}`;
            } else if (dif > 0) {
                difTexto = `✅ Sobrante: ${formatCurrency(dif)}`;
            } else {
                difTexto = `✅ Cuadrado`;
            }

            showVoucher({
                tipo: 'CIERRE DE TURNO',
                detalles: [
                    `Sistema: ${formatCurrency(data.resultado.monto_cierre_sistema)}`,
                    `Físico: ${formatCurrency(data.resultado.monto_cierre_fisico)}`,
                    difTexto
                ]
            });
            setTimeout(() => window.location.reload(), 5000);
        }
    } catch (err) { showToast('Error cerrando caja', 'error'); }
}

// VOUCHER PROFESIONAL (Formato Impresora Térmica)
function showVoucher(data) {
    const modal = document.getElementById('voucher-modal');
    const content = document.getElementById('voucher-content');

    const now = new Date();
    const fecha = now.toLocaleDateString('es-DO', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const hora = now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Función helper para alinear texto a la derecha
    const alignRight = (label, value, totalWidth = 42) => {
        const fullText = label + value;
        const spaces = totalWidth - fullText.length;
        return label + ' '.repeat(Math.max(spaces, 1)) + value;
    };

    const centerText = (text, width = 42) => {
        const spaces = Math.floor((width - text.length) / 2);
        return ' '.repeat(Math.max(spaces, 0)) + text;
    };

    const doubleLine = '='.repeat(42);
    const singleLine = '-'.repeat(42);

    // Sección RNC (solo para B01)
    let rncSection = '';
    if (data.tipo_ncf === 'B01') {
        rncSection = `
${singleLine}
${alignRight('RNC Empresa: ', '402-001743')}
${alignRight('RNC Cliente: ', data.rnc_cliente || 'N/A')}`;
    }

    // Construir detalles con formato mejorado
    let detallesFormatted = '';
    data.detalles.forEach(d => {
        const parts = d.split(':');
        if (parts.length === 2) {
            const label = parts[0].trim() + ':';
            const value = parts[1].trim();

            // Verificar si contiene emojis (Faltante/Sobrante/Cuadrado)
            if (value.includes('❌') || value.includes('✅')) {
                // Para diferencias, mostrar completo
                detallesFormatted += `\n${centerText(value)}`;
            } else {
                // Para montos normales, alinear a la derecha
                detallesFormatted += `\n${alignRight(label, value)}`;
            }
        } else {
            detallesFormatted += `\n${d}`;
        }
    });

    content.innerHTML = `
        <div style="
            width: 320px;
            background: white;
            color: black;
            font-family: 'Courier New', Courier, monospace;
            font-size: 13px;
            line-height: 1.5;
            padding: 15px 10px;
            margin: 0 auto;
        ">
            <pre style="margin: 0; white-space: pre; font-family: inherit; font-size: inherit;">
${centerText('╔════════════════════════════════════════╗')}
${centerText('║      BANCO INFOTEP                   ║')}
${centerText('║      RNC: 402-001743                 ║')}
${centerText('╚════════════════════════════════════════╝')}

${centerText('Av. Principal #123')}
${centerText('Tel: (809) 555-1234')}
${doubleLine}
${centerText(data.tipo)}
${doubleLine}
${alignRight('Fecha: ', fecha)}
${alignRight('Hora: ', hora)}${rncSection}
${singleLine}${detallesFormatted}
${doubleLine}
${centerText('*** GRACIAS POR SU PREFERENCIA ***')}
${centerText('www.bancoinfotep.com')}
${centerText('Sistema de Caja v1.0')}
            </pre>
        </div>
    `;
    modal.style.display = 'flex';
}
