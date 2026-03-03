// Additional functions for admin.js - CRUD handlers

const AdminCRUD = {
    // Modal openers
    openUserModal: (userId = null) => {
        // Role check: only admin can manage users
        if (AppState.user.id_rol !== 1) {
            showToast('Solo administradores pueden gestionar usuarios', 'error');
            return;
        }

        document.getElementById('modal-user-title').textContent = userId ? 'Editar Usuario' : 'Nuevo Usuario';
        document.getElementById('user-id').value = userId || '';
        document.getElementById('form-user').reset();
        document.getElementById('modal-user').style.display = 'flex';
    },

    openProductModal: (productId = null) => {
        document.getElementById('modal-product-title').textContent = productId ? 'Editar Producto' : 'Nuevo Producto';
        document.getElementById('product-id').value = productId || '';
        document.getElementById('form-product').reset();
        document.getElementById('modal-product').style.display = 'flex';
    },

    open ClientModal: (clientId = null) => {
        document.getElementById('modal-client-title').textContent = clientId ? 'Editar Cliente' : 'Nuevo Cliente';
        document.getElementById('client-id').value = clientId || '';
        document.getElementById('form-client').reset();
        document.getElementById('modal-client').style.display = 'flex';
    },

    // Save handlers
    saveUser: async (e) => {
        e.preventDefault();
        const username = document.getElementById('user-username').value;
        const password = document.getElementById('user-password').value;
        const nombre = document.getElementById('user-nombre').value;
        const id_rol = document.getElementById('user-rol').value;
        const id_sucursal = document.getElementById('user-sucursal').value;

        try {
            const res = await fetch(`${API_URL}/admin/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password, nombre, id_rol, id_sucursal })
            });
            const data = await res.json();

            if (data.success) {
                showToast('Usuario guardado exitosamente');
                closeModal('modal-user');
                AdminModule.loadUsers(); // Refresh list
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
            const res = await fetch(`${API_URL}/admin/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ codigo, descripcion, precio, stock })
            });
            const data = await res.json();

            if (data.success) {
                showToast('Producto guardado exitosamente');
                closeModal('modal-product');
                AdminModule.loadProducts(); // Refresh list
            } else {
                showToast(data.error || 'Error al guardar', 'error');
            }
        } catch (err) {
            showToast('Error de red', 'error');
        }
    },

    saveClient: async (e) => {
        e.preventDefault();
        const nombre = document.getElementById('client-nombre').value;
        const cedula = document.getElementById('client-cedula').value;
        const telefono = document.getElementById('client-telefono').value || null;
        const direccion = document.getElementById('client-direccion').value || null;

        try {
            const res = await fetch(`${API_URL}/admin/clients`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ nombre, cedula, telefono, direccion })
            });
            const data = await res.json();

            if (data.success) {
                showToast('Cliente guardado exitosamente');
                closeModal('modal-client');
                AdminModule.loadClients(); // Refresh list
            } else {
                showToast(data.error || 'Error al guardar', 'error');
            }
        } catch (err) {
            showToast('Error de red', 'error');
        }
    }
};

// Merge into AdminModule
Object.assign(AdminModule, AdminCRUD);
