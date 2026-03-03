const API_URL = `http://${window.location.hostname}:3000/api`;

const AppState = {
    user: null,
    session: null,
    config: null,
    currentClient: null,
    cart: []
};

const formatCurrency = (amount) => {
    // Handle null, undefined, or NaN
    if (amount === null || amount === undefined || isNaN(amount)) {
        return 'RD$0.00';
    }
    return new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(amount);
};

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    toast.offsetHeight;
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

document.addEventListener('DOMContentLoaded', () => {
    init();
});

async function init() {
    await loadConfig();
    setupEventListeners();

    // Try to restore session from localStorage
    await restoreSession();

    setInterval(() => {
        if (AppState.session && AppState.session.id) {
            updateDashboardStats();
        }
    }, 15000);
}

// Save session to localStorage
function saveSessionToStorage() {
    if (AppState.user && AppState.session) {
        localStorage.setItem('bancoInfotep_session', JSON.stringify({
            user: AppState.user,
            session: AppState.session
        }));
    }
}

// Clear session from localStorage
function clearSessionFromStorage() {
    localStorage.removeItem('bancoInfotep_session');
}

// Restore session from localStorage
async function restoreSession() {
    try {
        const saved = localStorage.getItem('bancoInfotep_session');
        if (!saved) return;

        const data = JSON.parse(saved);
        if (!data.user || !data.session) return;

        // Verify session is still valid on server
        const res = await fetch(`${API_URL}/closing/summary?id_sesion=${data.session.id}`);
        const check = await res.json();

        // If session exists and is still open
        if (check.success && check.sesion && check.sesion.estado === 'Abierta') {
            AppState.user = data.user;
            AppState.session = data.session;

            // Show app layout directly
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('apertura-section').style.display = 'none';

            const appLayout = document.getElementById('app-layout');
            appLayout.style.display = 'flex';
            appLayout.classList.add('active');

            document.querySelector('.sidebar').style.transform = 'none';
            document.querySelector('.main-content').style.marginLeft = 'var(--sidebar-width)';

            document.getElementById('profile-name').textContent = AppState.user.nombre;
            document.getElementById('profile-role').textContent = AppState.user.rol;
            const initials = AppState.user.nombre.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            document.getElementById('avatar-initials').textContent = initials;

            const welcomeNameEl = document.getElementById('welcome-name');
            if (welcomeNameEl) welcomeNameEl.textContent = AppState.user.nombre;

            // Populate NCF dropdown
            const ncfSelect = document.getElementById('ncf-type');
            ncfSelect.innerHTML = '<option value="">Seleccionar NCF...</option>';
            AppState.config.ncf_types.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.codigo;
                opt.textContent = `${t.codigo} - ${t.descripcion}`;
                ncfSelect.appendChild(opt);
            });

            // Populate cash count form
            const cashContainer = document.getElementById('cash-count-form');
            cashContainer.innerHTML = '';
            AppState.config.denominaciones.forEach(d => {
                const row = document.createElement('div');
                row.style.cssText = 'display: flex; gap: 1rem; align-items: center; margin-bottom: 0.5rem; padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 4px;';
                row.innerHTML = `
                    <span style="flex: 1;">${d.tipo} ${d.valor}</span>
                    <input type="number" class="denom-input form-control" style="width: 80px;" data-id="${d.id_denominacion}" data-value="${d.valor}" placeholder="0" min="0">
                    <span class="denom-subtotal" style="width: 100px; text-align: right;">0.00</span>
                `;
                cashContainer.appendChild(row);
            });
            document.querySelectorAll('.denom-input').forEach(i => i.addEventListener('input', calculateCashTotal));

            showModule('dashboard');
            updateDashboardStats();
            showToast('Sesión restaurada', 'success');
        } else {
            // Session closed or invalid, clear storage
            clearSessionFromStorage();
        }
    } catch (err) {
        console.error('Error restoring session:', err);
        clearSessionFromStorage();
    }
}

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

function setupEventListeners() {
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('apertura-form').addEventListener('submit', handleApertura);

    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const module = item.getAttribute('data-module');
            showModule(module);
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
        });
    });

    const clientSearchInput = document.getElementById('client-search');
    clientSearchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            searchClients();
        }
    });
    document.getElementById('search-client-btn').addEventListener('click', searchClients);
    document.getElementById('transaction-form').addEventListener('submit', handleTransaction);
    document.getElementById('trans-tipo').addEventListener('change', (e) => {
        document.getElementById('cheque-section').style.display = e.target.value === 'Deposito' ? 'block' : 'none';
    });
    document.getElementById('cancel-trans-btn').addEventListener('click', () => {
        document.getElementById('transaction-section').style.display = 'none';
    });

    const productSearchInput = document.getElementById('product-search');
    let searchTimeout;

    productSearchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            searchProducts(e.target.value);
        }, 300);
    });

    productSearchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(searchTimeout);
            searchProducts(e.target.value);
        }
    });

    document.getElementById('process-sale-btn').addEventListener('click', processSale);
    document.getElementById('ncf-type').addEventListener('change', (e) => {
        const rncGroup = document.getElementById('rnc-group');
        const rncInput = document.getElementById('client-rnc');
        if (e.target.value === 'B01') {
            rncGroup.style.display = 'block';
            rncInput.setAttribute('required', 'true');
        } else {
            rncGroup.style.display = 'none';
            rncInput.removeAttribute('required');
            rncInput.value = '';
        }
    });

    const commercialNavItem = document.querySelector('[data-module="commercial"]');
    if (commercialNavItem) {
        commercialNavItem.addEventListener('click', () => {
            setTimeout(() => searchProducts(''), 100);
        });
    }

    document.getElementById('load-summary-btn').addEventListener('click', loadSessionSummary);
    document.getElementById('save-count-btn').addEventListener('click', saveCashCount);
    document.getElementById('close-session-btn').addEventListener('click', closeSession);
}

function showModule(moduleName) {
    document.querySelectorAll('.module').forEach(mod => {
        mod.style.display = 'none';
    });
    const moduleMap = {
        'dashboard': 'dashboard-module',
        'banking': 'banking-module',
        'commercial': 'commercial-module',
        'closing': 'closing-module',
        'admin-users': 'admin-users-module',
        'admin-products': 'admin-products-module',
        'admin-clients': 'admin-clients-module'
    };
    const moduleId = moduleMap[moduleName];
    if (moduleId) {
        const moduleEl = document.getElementById(moduleId);
        if (moduleEl) {
            moduleEl.style.display = 'block';
        }
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const btn = e.target.querySelector('button');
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
            await loadCajas();
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('apertura-section').style.display = 'flex';
            // document.getElementById('app-layout').classList.add('active');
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
            document.getElementById('apertura-section').style.display = 'none';

            // Show App Layout now
            const appLayout = document.getElementById('app-layout');
            appLayout.style.display = 'flex'; // Override inline display:none
            appLayout.classList.add('active');

            document.querySelector('.sidebar').style.transform = 'none';
            document.querySelector('.main-content').style.marginLeft = 'var(--sidebar-width)';
            showModule('dashboard');

            document.getElementById('profile-name').textContent = AppState.user.nombre;
            document.getElementById('profile-role').textContent = AppState.user.rol;
            const initials = AppState.user.nombre.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            document.getElementById('avatar-initials').textContent = initials;

            // Update welcome message
            const welcomeNameEl = document.getElementById('welcome-name');
            if (welcomeNameEl) {
                welcomeNameEl.textContent = AppState.user.nombre;
            }

            document.getElementById('dash-balance').textContent = formatCurrency(document.getElementById('monto-apertura').value);
            updateDashboardStats();

            const ncfSelect = document.getElementById('ncf-type');
            AppState.config.ncf_types.forEach(t => {
                const opt = document.createElement('option');
                opt.value = t.codigo;
                opt.textContent = `${t.codigo} - ${t.descripcion}`;
                ncfSelect.appendChild(opt);
            });

            const cashContainer = document.getElementById('cash-count-form');
            cashContainer.innerHTML = '';
            AppState.config.denominaciones.forEach(d => {
                const row = document.createElement('div');
                row.style.cssText = 'display: flex; gap: 1rem; align-items: center; margin-bottom: 0.5rem; padding: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 4px;';
                row.innerHTML = `
                    <span style="flex: 1;">${d.tipo} ${d.valor}</span>
                    <input type="number" class="denom-input form-control" style="width: 80px;" data-id="${d.id_denominacion}" data-value="${d.valor}" placeholder="0" min="0">
                    <span class="denom-subtotal" style="width: 100px; text-align: right;">0.00</span>
                `;
                cashContainer.appendChild(row);
            });
            document.querySelectorAll('.denom-input').forEach(i => i.addEventListener('input', calculateCashTotal));

            // Save session to localStorage for persistence
            saveSessionToStorage();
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
            return;
        }
    }
    if (confirm('¿Cerrar sesión de usuario?')) {
        // Clear session from localStorage
        clearSessionFromStorage();
        AppState.user = null;
        AppState.session = null;
        window.location.reload();
    }
}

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
        card.className = 'stat-card';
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
            document.getElementById('trans-saldo').value = formatCurrency(c.saldo_actual);

            // Auto-generate reference
            const timestamp = Date.now().toString().slice(-8);
            const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
            document.getElementById('trans-referencia').value = `TRX-${timestamp}-${random}`;

            document.getElementById('transaction-section').style.display = 'block';
            div.innerHTML = '';
        });
        div.appendChild(card);
    });
}

async function handleTransaction(e) {
    e.preventDefault();
    if (!confirm('¿Procesar transacción?')) return;

    // Auto-generate reference if empty
    let referencia = document.getElementById('trans-referencia').value;
    if (!referencia) {
        const timestamp = Date.now().toString().slice(-8);
        const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        referencia = `TRX-${timestamp}-${random}`;
    }

    const formData = {
        id_sesion: AppState.session.id,
        id_cuenta: document.getElementById('trans-id-cuenta').value,
        tipo_transaccion: document.getElementById('trans-tipo').value,
        monto: document.getElementById('trans-monto').value,
        referencia_documento: referencia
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
                    `Cliente: ${AppState.currentClient?.nombre_completo || 'N/A'}`,
                    `Cuenta: ${AppState.currentClient?.numero_cuenta || 'N/A'}`,
                    `Referencia: ${referencia}`,
                    `Tipo: ${formData.tipo_transaccion}`,
                    `Monto: ${formatCurrency(formData.monto)}`,
                    `Nuevo Saldo: ${formatCurrency(data.nuevo_saldo)}`
                ]
            });
            document.getElementById('trans-id-cuenta').value = '';
            document.getElementById('trans-cliente').value = '';
            document.getElementById('trans-cuenta').value = '';
            document.getElementById('transaction-section').style.display = 'none';
            updateDashboardStats();
        } else {
            showToast(data.error, 'error');
        }
    } catch (err) { showToast('Error en transacción', 'error'); }
}

async function searchProducts(searchTerm = '') {
    if (typeof searchTerm !== 'string') {
        searchTerm = document.getElementById('product-search').value;
    }

    try {
        const res = await fetch(`${API_URL}/commercial/products?search=${searchTerm}`);
        const data = await res.json();
        const div = document.getElementById('product-results');
        div.innerHTML = '';
        div.style.display = 'grid';
        div.style.gridTemplateColumns = 'repeat(auto-fill, minmax(140px, 1fr))';
        div.style.gap = '10px';
        div.style.marginTop = '15px';

        if (data.productos.length === 0) {
            div.style.display = 'block';
            div.innerHTML = '<div style="text-align:center;color:#666;">No hay productos</div>';
            return;
        }

        data.productos.forEach(p => {
            const card = document.createElement('div');
            card.className = 'form-card';
            card.style.padding = '10px';
            card.style.cursor = 'pointer';
            card.style.textAlign = 'center';
            card.style.border = '1px solid #333';

            let icon = 'fa-box';
            const name = p.descripcion.toLowerCase();
            if (name.includes('botella') || name.includes('agua') || name.includes('refresco')) icon = 'fa-wine-bottle';
            if (name.includes('pan') || name.includes('sandwich')) icon = 'fa-hamburger';

            card.innerHTML = `
                <div style="font-size: 1.5rem; color: var(--primary-color); margin-bottom: 5px;">
                    <i class="fa-solid ${icon}"></i>
                </div>
                <div style="font-size: 0.9rem; font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${p.descripcion}</div>
                <div style="color: var(--success-color); font-weight: bold;">${formatCurrency(p.precio_unitario)}</div>
            `;
            card.addEventListener('click', () => addToCart(p));
            div.appendChild(card);
        });
    } catch (err) { console.error(err); }
}

function addToCart(p) {
    const exists = AppState.cart.find(x => x.id_producto === p.id_producto);
    if (exists) {
        exists.cantidad++;
    } else {
        AppState.cart.push({ ...p, cantidad: 1, precio_venta: p.precio_unitario });
    }
    renderCart();
}

function renderCart() {
    const div = document.getElementById('cart-items');
    div.innerHTML = '';
    let subtotal = 0;

    AppState.cart.forEach((item, idx) => {
        subtotal += item.cantidad * item.precio_venta;
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; justify-content: space-between; gap: 8px; margin-bottom: 10px; font-size: 0.85rem; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 8px;';
        row.innerHTML = `
            <div style="flex: 1; min-width: 0;">
                <div style="font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 2px;">${item.descripcion}</div>
                <div style="font-size: 0.75em; color: #aaa;">${item.cantidad} x ${formatCurrency(item.precio_venta)}</div>
            </div>
            <div style="text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 3px;">
                <div style="font-weight: bold; white-space: nowrap;">${formatCurrency(item.cantidad * item.precio_venta)}</div>
                <i class="fa-solid fa-trash" style="color: #ff4444; cursor: pointer; font-size: 0.9em;" onclick="removeFromCart(${idx})"></i>
            </div>
        `;
        div.appendChild(row);
    });

    const cartCountBadge = document.getElementById('cart-count');
    if (cartCountBadge) {
        cartCountBadge.textContent = AppState.cart.length;
    }

    const itbis = subtotal * 0.18;
    const total = subtotal + itbis;

    document.getElementById('cart-subtotal').textContent = formatCurrency(subtotal);
    document.getElementById('cart-itbis').textContent = formatCurrency(itbis);
    document.getElementById('cart-total').textContent = formatCurrency(total);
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
            showToast('Venta Procesada Exitosa');

            const voucherData = {
                tipo: ncf === 'B01' ? 'CRÉDITO FISCAL' : 'FACTURA DE CONSUMO',
                detalles: [
                    `Subtotal: ${document.getElementById('cart-subtotal').textContent}`,
                    `ITBIS (18%): ${document.getElementById('cart-itbis').textContent}`,
                    `Total: ${formatCurrency(data.total_final)}`,
                    `NCF: ${data.ncf}`
                ],
                tipo_ncf: ncf,
                rnc_cliente: rncCliente,
                items: AppState.cart
            };

            showVoucher(voucherData);

            // Clear cart
            AppState.cart = [];
            renderCart();

            // Reset form fields
            document.getElementById('ncf-type').value = '';
            if (rncInput) rncInput.value = '';
            document.getElementById('payment-method').value = 'Efectivo';

            // Hide RNC field if visible
            const rncField = document.getElementById('rnc-field');
            if (rncField) rncField.style.display = 'none';

            updateDashboardStats();
        }
    } catch (err) { showToast('Error procesando venta', 'error'); }
}

async function updateDashboardStats() {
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

            const updateElement = (id, newVal) => {
                const el = document.getElementById(id);
                if (el && el.textContent !== newVal) {
                    el.style.opacity = '0.5';
                    el.textContent = newVal;
                    setTimeout(() => el.style.opacity = '1', 300);
                }
            };

            updateElement('dash-balance', formatCurrency(saldo));
            updateElement('dash-trans-count', (data.transacciones.total_count || 0).toString());
            updateElement('dash-sales', formatCurrency(ventas));

            // Count clients: invoices + transactions
            const totalClients = (data.facturas.cantidad || 0) + (data.transacciones.total_count || 0);
            updateElement('dash-clients', totalClients.toString());
        }
    } catch (err) {
        console.error('Error updating dashboard stats:', err);
    }
}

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
    try {
        const res = await fetch(`${API_URL}/closing/summary?id_sesion=${AppState.session.id}`);
        const data = await res.json();
        if (data.success) {
            document.getElementById('summary-apertura').textContent = formatCurrency(data.sesion.monto_apertura);
            document.getElementById('summary-facturas').textContent = formatCurrency(data.facturas.total_facturas || 0);

            const depositos = data.transacciones.total_depositos || 0;
            const retiros = data.transacciones.total_retiros || 0;
            document.getElementById('summary-depositos').textContent = formatCurrency(depositos);
            document.getElementById('summary-retiros').textContent = formatCurrency(retiros);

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
                difTexto = `Faltante: ${formatCurrency(Math.abs(dif))}`;
            } else if (dif > 0) {
                difTexto = `Sobrante: ${formatCurrency(dif)}`;
            } else {
                difTexto = `Cuadrado Perfecto`;
            }

            showVoucher({
                tipo: 'CIERRE DE TURNO',
                detalles: [
                    `Sistema: ${formatCurrency(data.resultado.monto_cierre_sistema)}`,
                    `Físico: ${formatCurrency(data.resultado.monto_cierre_fisico)}`,
                    difTexto
                ]
            });

            setTimeout(() => window.location.reload(), 3000);
        }
    } catch (err) { showToast('Error cerrando sesión', 'error'); }
}

function showVoucher(data) {
    const modal = document.getElementById('voucher-modal');
    const content = document.getElementById('voucher-content');

    // Build text content
    let txtContent = '════════════════════════════════\n';
    txtContent += '        BANCO INFOTEP\n';
    txtContent += '════════════════════════════════\n';
    txtContent += `        ${data.tipo}\n`;
    txtContent += '════════════════════════════════\n';
    txtContent += `Fecha: ${new Date().toLocaleString('es-DO')}\n`;
    txtContent += `Cajero: ${AppState.user.nombre}\n`;

    if (data.tipo_ncf === 'B01' && data.rnc_cliente) {
        txtContent += '────────────────────────────────\n';
        txtContent += `RNC Cliente: ${data.rnc_cliente}\n`;
    }

    txtContent += '────────────────────────────────\n';

    if (data.items && data.items.length > 0) {
        data.items.forEach(item => {
            txtContent += `${item.descripcion}\n`;
            txtContent += `  ${item.cantidad} x ${formatCurrency(item.precio_venta)} = ${formatCurrency(item.cantidad * item.precio_venta)}\n`;
        });
        txtContent += '────────────────────────────────\n';
    }

    data.detalles.forEach(d => {
        txtContent += `${d}\n`;
    });

    txtContent += '════════════════════════════════\n';
    txtContent += '   GRACIAS POR SU PREFERENCIA\n';
    txtContent += '════════════════════════════════\n';

    // Styled monospace HTML
    let html = `
    <div style="background: white; color: #1a1a1a; padding: 1.5rem; border-radius: 8px; font-family: 'Courier New', monospace; font-size: 13px; line-height: 1.5; max-width: 340px; margin: 0 auto; box-shadow: 0 4px 20px rgba(0,0,0,0.3);">
        <pre style="margin: 0; white-space: pre-wrap; word-wrap: break-word;">${txtContent}</pre>
    </div>`;

    content.innerHTML = html;

    const buttonContainer = modal.querySelector('.no-print');
    buttonContainer.innerHTML = `
        <button class="btn btn-secondary" onclick="document.getElementById('voucher-modal').style.display='none'" style="background: #64748b; color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 8px; font-weight: 600; cursor: pointer;">
            CERRAR
        </button>
        <button class="btn btn-primary" onclick="downloadVoucherTxt()" style="background: linear-gradient(135deg, #8b5cf6, #a855f7); color: white; border: none; padding: 0.75rem 1.5rem; border-radius: 8px; font-weight: 600; cursor: pointer;">
            <i class="fa-solid fa-download"></i> GUARDAR TXT
        </button>
    `;

    window.currentVoucherTxt = txtContent;

    modal.style.display = 'flex';
}

window.downloadVoucherTxt = function () {
    const txt = window.currentVoucherTxt;
    const filename = `voucher_${new Date().toISOString().split('T')[0]}_${Date.now()}.txt`;

    const blob = new Blob([txt], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);

    showToast('Voucher descargado correctamente', 'success');
};
