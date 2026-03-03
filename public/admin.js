// =============================================
// MÓDULO DE ADMINISTRACIÓN
// =============================================

const AdminModule = {
    // Local storage of fetched data for editing
    users: [],
    products: [],
    clients: [],

    // Admin elevation (for cashiers needing admin access)
    adminElevated: false,
    pendingAction: null,
    pendingParam: null,

    // Check if current user needs elevation for restricted actions
    needsElevation: () => {
        // id_rol === 1 is Admin, no elevation needed
        return AppState.user && AppState.user.id_rol !== 1;
    },

    // Request admin elevation
    requestElevation: (action, param = null) => {
        AdminModule.pendingAction = action;
        AdminModule.pendingParam = param;
        document.getElementById('admin-action-pending').value = action;
        document.getElementById('admin-action-param').value = param || '';
        document.getElementById('form-admin-auth').reset();
        document.getElementById('modal-admin-auth').style.display = 'flex';
    },

    // Handle admin auth form
    handleAdminAuth: async (e) => {
        e.preventDefault();
        console.log('handleAdminAuth called');

        const username = document.getElementById('admin-auth-user').value;
        const password = document.getElementById('admin-auth-pass').value;

        console.log('Attempting admin auth for:', username);

        try {
            // Verify admin credentials
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            console.log('Auth response:', data);

            if (data.success && data.user.id_rol === 1) {
                // Admin verified, execute pending action
                closeModal('modal-admin-auth');
                AdminModule.adminElevated = true;

                const action = AdminModule.pendingAction;
                const param = AdminModule.pendingParam;

                console.log('Executing action:', action, 'with param:', param);

                if (action === 'openUserModal') {
                    AdminModule._openUserModalDirect(param);
                } else if (action === 'openProductModal') {
                    AdminModule._openProductModalDirect(param);
                }

                // Clear elevation after action (will expire on next action)
                AdminModule.adminElevated = false;
                AdminModule.pendingAction = null;
                AdminModule.pendingParam = null;

                showToast('Acceso autorizado', 'success');
            } else if (data.success && data.user.id_rol !== 1) {
                showToast('El usuario no tiene permisos de administrador', 'error');
            } else {
                showToast(data.error || 'Credenciales inválidas', 'error');
            }
        } catch (err) {
            console.error('Admin auth error:', err);
            showToast('Error de conexión', 'error');
        }
    },

    init: () => {
        // Listeners para navegación admin
        document.querySelectorAll('.nav-item[data-module^="admin-"]').forEach(item => {
            item.addEventListener('click', () => {
                const module = item.dataset.module;
                if (module === 'admin-users') AdminModule.loadUsers();
                if (module === 'admin-products') AdminModule.loadProducts();
                if (module === 'admin-clients') AdminModule.loadClients();
            });
        });

        // Listeners para botones "Nuevo"
        AdminModule.initFormHandlers();
    },

    initFormHandlers: () => {
        // User form
        document.getElementById('form-user')?.addEventListener('submit', AdminModule.saveUser);
        document.getElementById('form-product')?.addEventListener('submit', AdminModule.saveProduct);
        document.getElementById('form-client')?.addEventListener('submit', AdminModule.saveClient);

        // Admin elevation form
        document.getElementById('form-admin-auth')?.addEventListener('submit', AdminModule.handleAdminAuth);

        // Load dropdowns for user form
        AdminModule.loadUserFormData();
    },

    loadUserFormData: async () => {
        try {
            const res = await fetch(`${API_URL}/config/init`);
            const data = await res.json();

            // Populate Role dropdown
            const roleSelect = document.getElementById('user-rol');
            if (roleSelect && data.roles) {
                roleSelect.innerHTML = '<option value="">Seleccionar...</option>';
                data.roles.forEach(r => {
                    roleSelect.innerHTML += `<option value="${r.id_rol}">${r.nombre_rol}</option>`;
                });
            }

            // Populate Sucursal dropdown
            const sucursalSelect = document.getElementById('user-sucursal');
            if (sucursalSelect) {
                sucursalSelect.innerHTML = `
                    <option value="">Seleccionar...</option>
                    <option value="1">Sucursal Principal</option>
                `;
            }
        } catch (err) {
            console.error('Error loading form data:', err);
        }
    },

    // --- USUARIOS ---
    loadUsers: async () => {
        const container = document.getElementById('admin-users-module').querySelector('.table-container');
        container.innerHTML = '<div style="padding: 2rem; text-align: center;"><i class="fa-solid fa-spinner fa-spin"></i> Cargando usuarios...</div>';

        try {
            const res = await fetch(`${API_URL}/admin/users`);
            const data = await res.json();

            if (!data.success) throw new Error(data.error);
            AdminModule.users = data.users; // Store for editing

            let html = `
                <table>
                    <thead>
                        <tr>
                            <th>Usuario</th>
                            <th>Nombre</th>
                            <th>Rol</th>
                            <th>Estado</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            data.users.forEach(u => {
                html += `
                    <tr>
                        <td><i class="fa-solid fa-user-circle" style="margin-right:0.5rem;"></i> ${u.username}</td>
                        <td>${u.nombre_completo}</td>
                        <td><span class="badge warning">${u.nombre_rol}</span></td>
                        <td><span class="badge ${u.estado === 'Activo' ? 'success' : 'danger'}">${u.estado}</span></td>
                        <td>
                            <button class="btn btn-secondary" onclick="AdminModule.openUserModal(${u.id_usuario})" style="padding: 0.25rem 0.5rem; font-size: 0.75rem;"><i class="fa-solid fa-edit"></i></button>
                        </td>
                    </tr>
                `;
            });

            html += '</tbody></table>';
            container.innerHTML = html;

        } catch (error) {
            container.innerHTML = `<div style="padding: 2rem; color: var(--danger-color);">Error: ${error.message}</div>`;
        }
    },

    // --- PRODUCTOS ---
    loadProducts: async () => {
        const container = document.getElementById('admin-products-module').querySelector('.table-container');
        container.innerHTML = '<div style="padding: 2rem; text-align: center;"><i class="fa-solid fa-spinner fa-spin"></i> Cargando productos...</div>';

        try {
            const res = await fetch(`${API_URL}/admin/products`);
            const data = await res.json();

            if (!data.success) throw new Error(data.error);
            AdminModule.products = data.products;

            let html = `
                <table>
                    <thead>
                        <tr>
                            <th>Código</th>
                            <th>Descripción</th>
                            <th>Precio</th>
                            <th>Stock</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            data.products.forEach(p => {
                html += `
                    <tr>
                        <td><b>${p.codigo_barra}</b></td>
                        <td>${p.descripcion}</td>
                        <td>${formatCurrency(p.precio_unitario)}</td>
                        <td><span class="badge ${p.stock_actual < 10 ? 'danger' : 'success'}">${p.stock_actual}</span></td>
                        <td>
                            <button class="btn btn-secondary" onclick="AdminModule.openProductModal('${p.codigo_barra}')" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-edit"></i></button>
                        </td>
                    </tr>
                `;
            });
            html += '</tbody></table>';
            container.innerHTML = html;
        } catch (error) {
            container.innerHTML = `<div style="padding: 2rem; color: var(--danger-color);">Error: ${error.message}</div>`;
        }
    },

    // --- CLIENTES ---
    loadClients: async () => {
        let moduleFn = document.getElementById('admin-clients-module');
        if (!moduleFn) return;

        const container = moduleFn.querySelector('.table-container');
        container.innerHTML = '<div style="padding: 2rem; text-align: center;"><i class="fa-solid fa-spinner fa-spin"></i> Cargando clientes...</div>';

        try {
            const res = await fetch(`${API_URL}/admin/clients`);
            const data = await res.json();

            if (!data.success) throw new Error(data.error);
            AdminModule.clients = data.clients;

            let html = `
                <table>
                    <thead>
                        <tr>
                            <th>Nombre</th>
                            <th>Cédula</th>
                            <th>Teléfono</th>
                            <th>Cuenta #</th>
                            <th>Saldo</th>
                            <th>Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            data.clients.forEach(c => {
                html += `
                    <tr>
                        <td><i class="fa-solid fa-user" style="margin-right:0.5rem;"></i> ${c.nombre_completo}</td>
                        <td>${c.documento_identidad}</td>
                        <td>${c.telefono || '-'}</td>
                        <td>${c.numero_cuenta || 'N/A'}</td>
                        <td><b>${formatCurrency(c.saldo_actual)}</b></td>
                        <td>
                            <button class="btn btn-secondary" onclick="AdminModule.openClientModal(${c.id_cliente})" style="padding: 0.25rem 0.5rem;"><i class="fa-solid fa-edit"></i></button>
                        </td>
                    </tr>
                `;
            });
            html += '</tbody></table>';
            container.innerHTML = html;
        } catch (error) {
            container.innerHTML = `<div style="padding: 2rem; color: var(--danger-color);">Error: ${error.message}</div>`;
        }
    },

    // Modal openers
    openUserModal: (userId = null) => {
        // Check if elevation needed (not admin)
        if (AdminModule.needsElevation()) {
            AdminModule.requestElevation('openUserModal', userId);
            return;
        }
        AdminModule._openUserModalDirect(userId);
    },

    // Direct opener (used after elevation or for admins)
    _openUserModalDirect: (userId = null) => {
        document.getElementById('modal-user-title').textContent = userId ? 'Editar Usuario' : 'Nuevo Usuario';
        document.getElementById('user-id').value = userId || '';
        document.getElementById('form-user').reset();

        if (userId) {
            const user = AdminModule.users.find(u => u.id_usuario == userId);
            if (user) {
                document.getElementById('user-username').value = user.username;
                document.getElementById('user-nombre').value = user.nombre_completo;
                // Set rol and sucursal dropdowns
                if (user.id_rol) {
                    document.getElementById('user-rol').value = user.id_rol;
                }
                if (user.id_sucursal) {
                    document.getElementById('user-sucursal').value = user.id_sucursal;
                }
            }
        }

        document.getElementById('modal-user').style.display = 'flex';
    },

    openProductModal: (productId = null) => {
        // Check if elevation needed (not admin)
        if (AdminModule.needsElevation()) {
            AdminModule.requestElevation('openProductModal', productId);
            return;
        }
        AdminModule._openProductModalDirect(productId);
    },

    // Direct opener (used after elevation or for admins)
    _openProductModalDirect: (productId = null) => {
        document.getElementById('modal-product-title').textContent = productId ? 'Editar Producto' : 'Nuevo Producto';
        document.getElementById('product-id').value = productId || '';
        document.getElementById('form-product').reset();

        if (productId) {
            const prod = AdminModule.products.find(p => p.codigo_barra == productId);
            if (prod) {
                document.getElementById('product-codigo').value = prod.codigo_barra;
                document.getElementById('product-descripcion').value = prod.descripcion;
                document.getElementById('product-precio').value = prod.precio_unitario;
                document.getElementById('product-stock').value = prod.stock_actual;
                document.getElementById('product-codigo').disabled = true;
            }
        } else {
            document.getElementById('product-codigo').disabled = false;
        }

        document.getElementById('modal-product').style.display = 'flex';
    },

    openClientModal: (clientId = null) => {
        document.getElementById('modal-client-title').textContent = clientId ? 'Editar Cliente' : 'Nuevo Cliente';
        document.getElementById('client-id').value = clientId || '';
        document.getElementById('form-client').reset();

        // Show/hide saldo inicial field (only for new clients)
        const saldoGroup = document.getElementById('saldo-inicial-group');
        if (saldoGroup) {
            saldoGroup.style.display = clientId ? 'none' : 'block';
        }

        if (clientId) {
            const client = AdminModule.clients.find(c => c.id_cliente == clientId);
            if (client) {
                document.getElementById('client-nombre').value = client.nombre_completo;
                document.getElementById('client-cedula').value = client.documento_identidad;
                document.getElementById('client-telefono').value = client.telefono;
                document.getElementById('client-direccion').value = client.direccion;
            }
        }

        document.getElementById('modal-client').style.display = 'flex';
    },

    // Save handlers
    saveUser: async (e) => {
        e.preventDefault();
        const id = document.getElementById('user-id').value;
        const username = document.getElementById('user-username').value;
        const password = document.getElementById('user-password').value;
        const nombre = document.getElementById('user-nombre').value;
        const id_rol = document.getElementById('user-rol').value;
        const id_sucursal = document.getElementById('user-sucursal').value;

        // If Editing and no password provided, it will be handled by backend

        try {
            const url = id ? `${API_URL}/admin/users/${id}` : `${API_URL}/admin/users`;
            const method = id ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, nombre, id_rol, id_sucursal })
            });
            const data = await res.json();

            if (data.success) {
                showToast(`Usuario ${id ? 'actualizado' : 'guardado'} exitosamente`);
                closeModal('modal-user');
                AdminModule.loadUsers();
            } else {
                showToast(data.error || 'Error al guardar', 'error');
            }
        } catch (err) {
            showToast('Error de red', 'error');
        }
    },

    saveProduct: async (e) => {
        e.preventDefault();
        const codigo = document.getElementById('product-codigo').value;
        const descripcion = document.getElementById('product-descripcion').value;
        const precio = parseFloat(document.getElementById('product-precio').value);
        const stock = parseInt(document.getElementById('product-stock').value);

        try {
            // Products uses upsert logic on POST
            const res = await fetch(`${API_URL}/admin/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ codigo, descripcion, precio, stock })
            });
            const data = await res.json();

            if (data.success) {
                showToast('Producto guardado exitosamente');
                closeModal('modal-product');
                AdminModule.loadProducts();
            } else {
                showToast(data.error || 'Error al guardar', 'error');
            }
        } catch (err) {
            showToast('Error de red', 'error');
        }
    },

    saveClient: async (e) => {
        e.preventDefault();
        const id = document.getElementById('client-id').value;
        const nombre = document.getElementById('client-nombre').value;
        const cedula = document.getElementById('client-cedula').value;
        const telefono = document.getElementById('client-telefono').value || null;
        const direccion = document.getElementById('client-direccion').value || null;
        const saldo_inicial = parseFloat(document.getElementById('client-saldo')?.value) || 0;

        try {
            const url = id ? `${API_URL}/admin/clients/${id}` : `${API_URL}/admin/clients`;
            const method = id ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, cedula, telefono, direccion, saldo_inicial })
            });
            const data = await res.json();

            if (data.success) {
                const msg = id
                    ? 'Cliente actualizado exitosamente'
                    : `Cliente creado exitosamente. Cuenta: ${data.numero_cuenta}`;
                showToast(msg);
                closeModal('modal-client');
                AdminModule.loadClients();
            } else {
                showToast(data.error || 'Error al guardar', 'error');
            }
        } catch (err) {
            showToast('Error de red', 'error');
        }
    }
};

// Auto-init specific admin features
document.addEventListener('DOMContentLoaded', AdminModule.init);
