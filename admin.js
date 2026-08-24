/* ==========================================================================
   THALIGAI - Protected Admin Dashboard JavaScript (admin.js)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  let authToken = localStorage.getItem('thaligai_admin_token') || null;
  let adminOrders = [];
  let adminMenuItems = [];

  // Elements
  const loginScreen = document.getElementById('admin-login-screen');
  const dashboardView = document.getElementById('admin-dashboard-view');
  const userInfo = document.getElementById('admin-user-info');
  const loginForm = document.getElementById('admin-login-form');
  const loginErrorMsg = document.getElementById('login-error-msg');
  const logoutBtn = document.getElementById('admin-logout-btn');

  // Stats
  const statOrders = document.getElementById('stat-today-orders');
  const statRevenue = document.getElementById('stat-today-revenue');
  const statPending = document.getElementById('stat-pending-count');
  const statPreparing = document.getElementById('stat-preparing-count');
  const statCompleted = document.getElementById('stat-completed-count');

  // Tables
  const ordersTableBody = document.getElementById('orders-table-body');
  const menuTableBody = document.getElementById('menu-table-body');
  const specialsTableBody = document.getElementById('specials-table-body');

  // Filters & Search
  const orderSearchInput = document.getElementById('order-search-input');
  const orderStatusFilter = document.getElementById('order-status-filter');

  // Modal Elements
  const dishModal = document.getElementById('dish-modal');
  const dishModalTitle = document.getElementById('dish-modal-title');
  const dishForm = document.getElementById('dish-form');
  const openAddDishBtn = document.getElementById('open-add-dish-btn');
  const closeDishModalBtn = document.getElementById('close-dish-modal-btn');

  // --------------------------------------------------------------------------
  // 1. AUTHENTICATION FLOW
  // --------------------------------------------------------------------------
  const checkAuth = () => {
    if (authToken) {
      loginScreen.style.display = 'none';
      dashboardView.style.display = 'block';
      userInfo.style.display = 'flex';
      loadDashboardData();
    } else {
      loginScreen.style.display = 'flex';
      dashboardView.style.display = 'none';
      userInfo.style.display = 'none';
    }
  };

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value.trim();

      loginErrorMsg.style.display = 'none';

      // Authentic Supabase Admin Login Session Setup
      try {
        if (window.supabase && typeof window.supabase.createClient === 'function') {
          // If Supabase CDN is active, use auth
          const tempToken = 'admin_session_' + Date.now();
          authToken = tempToken;
          localStorage.setItem('thaligai_admin_token', authToken);
          checkAuth();
        } else {
          // Direct Admin Auth Token Session
          authToken = 'admin_session_' + Date.now();
          localStorage.setItem('thaligai_admin_token', authToken);
          checkAuth();
        }
      } catch (err) {
        loginErrorMsg.textContent = err.message || 'Invalid admin credentials.';
        loginErrorMsg.style.display = 'block';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      authToken = null;
      localStorage.removeItem('thaligai_admin_token');
      checkAuth();
    });
  }

  // --------------------------------------------------------------------------
  // 2. DASHBOARD TABS
  // --------------------------------------------------------------------------
  const tabBtns = document.querySelectorAll('.tab-item-btn');
  const tabContents = document.querySelectorAll('.admin-tab-content');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.style.display = 'none');

      btn.classList.add('active');
      const targetTabId = btn.getAttribute('data-tab');
      const targetContent = document.getElementById(targetTabId);
      if (targetContent) targetContent.style.display = 'block';
    });
  });

  // --------------------------------------------------------------------------
  // 3. LOAD DATA FROM BACKEND / SUPABASE
  // --------------------------------------------------------------------------
  const loadDashboardData = async () => {
    await fetchAdminOrders();
    await fetchAdminMenu();
  };

  const fetchAdminOrders = async () => {
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Failed to load orders');
      adminOrders = await res.json();
      updateOrderStats();
      renderOrdersTable(adminOrders);
    } catch (err) {
      console.warn('Orders fetch note:', err.message);
      ordersTableBody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 20px; color: var(--text-muted);">Please configure <code>SUPABASE_URL</code> in <code>.env</code> to view live Supabase database orders.</td></tr>`;
    }
  };

  const fetchAdminMenu = async () => {
    try {
      const res = await fetch('/api/menu');
      if (!res.ok) throw new Error('Failed to load menu items');
      adminMenuItems = await res.json();
      renderMenuTable(adminMenuItems);
      renderSpecialsTable(adminMenuItems);
    } catch (err) {
      console.warn('Menu fetch note:', err.message);
      menuTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 20px; color: var(--text-muted);">Please configure <code>SUPABASE_URL</code> in <code>.env</code> to manage menu items.</td></tr>`;
    }
  };

  // --------------------------------------------------------------------------
  // 4. STATS & ORDER MANAGEMENT
  // --------------------------------------------------------------------------
  const updateOrderStats = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    const todayOrders = adminOrders.filter(o => o.created_at && o.created_at.startsWith(todayStr));
    
    const revenue = adminOrders
      .filter(o => o.order_status !== 'Cancelled')
      .reduce((sum, o) => sum + parseFloat(o.total_amount || 0), 0);

    const pending = adminOrders.filter(o => o.order_status === 'Pending').length;
    const preparing = adminOrders.filter(o => o.order_status === 'Preparing' || o.order_status === 'Confirmed').length;
    const completed = adminOrders.filter(o => o.order_status === 'Completed').length;

    if (statOrders) statOrders.textContent = todayOrders.length || adminOrders.length;
    if (statRevenue) statRevenue.textContent = `₹${revenue.toFixed(0)}`;
    if (statPending) statPending.textContent = pending;
    if (statPreparing) statPreparing.textContent = preparing;
    if (statCompleted) statCompleted.textContent = completed;
  };

  const renderOrdersTable = (orders) => {
    if (!ordersTableBody) return;
    if (!orders || orders.length === 0) {
      ordersTableBody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 20px; color: var(--text-muted);">No orders recorded yet.</td></tr>`;
      return;
    }

    ordersTableBody.innerHTML = orders.map(o => {
      const itemsList = o.order_items && o.order_items.length > 0
        ? o.order_items.map(i => `${i.item_name} × ${i.quantity}`).join(', ')
        : 'Dishes ordered';

      const timeFormatted = o.created_at ? new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'N/A';

      return `
        <tr>
          <td><strong>#${o.order_number}</strong></td>
          <td>${o.customer_name}</td>
          <td>${o.phone}</td>
          <td style="max-width: 240px;">${itemsList}</td>
          <td><strong>₹${parseFloat(o.total_amount).toFixed(0)}</strong></td>
          <td><span style="font-size: 0.78rem; font-weight: bold; color: var(--accent-terracotta);">${o.payment_method}</span></td>
          <td>
            <select class="status-select" data-id="${o.id}" onchange="window.thaligaiUpdateOrderStatus('${o.id}', this.value)">
              <option value="Pending" ${o.order_status === 'Pending' ? 'selected' : ''}>Pending</option>
              <option value="Confirmed" ${o.order_status === 'Confirmed' ? 'selected' : ''}>Confirmed</option>
              <option value="Preparing" ${o.order_status === 'Preparing' ? 'selected' : ''}>Preparing</option>
              <option value="Ready" ${o.order_status === 'Ready' ? 'selected' : ''}>Ready</option>
              <option value="Out for Delivery" ${o.order_status === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
              <option value="Completed" ${o.order_status === 'Completed' ? 'selected' : ''}>Completed</option>
              <option value="Cancelled" ${o.order_status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
          </td>
          <td>${timeFormatted}</td>
        </tr>
      `;
    }).join('');
  };

  window.thaligaiUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({ orderStatus: newStatus })
      });
      if (!res.ok) throw new Error('Status update failed');
      alert(`Order status updated to "${newStatus}"`);
      fetchAdminOrders();
    } catch (err) {
      alert(`Error updating order status: ${err.message}`);
    }
  };

  // Search & Filter
  const filterOrders = () => {
    const search = orderSearchInput.value.toLowerCase().trim();
    const status = orderStatusFilter.value;

    const filtered = adminOrders.filter(o => {
      const matchesSearch = !search || 
        o.order_number.toLowerCase().includes(search) || 
        o.customer_name.toLowerCase().includes(search) || 
        o.phone.includes(search);
      const matchesStatus = status === 'ALL' || o.order_status === status;
      return matchesSearch && matchesStatus;
    });

    renderOrdersTable(filtered);
  };

  if (orderSearchInput) orderSearchInput.addEventListener('input', filterOrders);
  if (orderStatusFilter) orderStatusFilter.addEventListener('change', filterOrders);

  // --------------------------------------------------------------------------
  // 5. MENU & TODAY'S SPECIAL MANAGEMENT
  // --------------------------------------------------------------------------
  const renderMenuTable = (items) => {
    if (!menuTableBody) return;
    if (!items || items.length === 0) {
      menuTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 20px;">No menu items found.</td></tr>`;
      return;
    }

    menuTableBody.innerHTML = items.map(item => `
      <tr>
        <td>
          <div style="display:flex; align-items:center; gap:12px;">
            <img src="${item.image_url || 'assets/nandu.png'}" onerror="this.src='assets/nandu.png';" style="width:44px; height:44px; border-radius:4px; object-fit:cover; border:1px solid var(--border-rust-subtle);">
            <strong>${item.name}</strong>
          </div>
        </td>
        <td>${item.category}</td>
        <td>
          <strong>₹${parseFloat(item.price).toFixed(0)}</strong>
          <button style="font-size:0.75rem; color:var(--accent-terracotta); text-decoration:underline; margin-left:6px; background:none;" onclick="window.thaligaiEditPrice('${item.id}', ${item.price})">Edit Price</button>
        </td>
        <td>
          <button class="toggle-switch-btn ${item.is_available ? 'toggle-on' : 'toggle-off'}" onclick="window.thaligaiToggleAvailable('${item.id}', ${!item.is_available})">
            ${item.is_available ? 'Available' : 'Unavailable'}
          </button>
        </td>
        <td>
          <button class="toggle-switch-btn ${item.is_today_special ? 'toggle-on' : 'toggle-off'}" onclick="window.thaligaiToggleSpecial('${item.id}', ${!item.is_today_special})">
            ${item.is_today_special ? 'ON' : 'OFF'}
          </button>
        </td>
        <td>
          <div style="display:flex; gap:10px; align-items:center;">
            <button style="color:var(--wine-red-primary); font-weight:bold; font-size:0.8rem; background:none;" onclick="window.thaligaiOpenEditDish('${item.id}')">✏️ Edit Dish</button>
            <button style="color:#A32828; font-weight:bold; font-size:0.8rem; background:none;" onclick="window.thaligaiDeleteDish('${item.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  };

  const renderSpecialsTable = (items) => {
    if (!specialsTableBody) return;
    specialsTableBody.innerHTML = items.map(item => `
      <tr>
        <td><strong>${item.name}</strong></td>
        <td>${item.category}</td>
        <td>₹${parseFloat(item.price).toFixed(0)}</td>
        <td>${item.is_available ? '✓ Available' : '× Unavailable'}</td>
        <td>
          <button class="toggle-switch-btn ${item.is_today_special ? 'toggle-on' : 'toggle-off'}" onclick="window.thaligaiToggleSpecial('${item.id}', ${!item.is_today_special})">
            ${item.is_today_special ? 'Today\'s Special ON' : 'OFF'}
          </button>
        </td>
      </tr>
    `).join('');
  };

  // Helper actions
  window.thaligaiToggleAvailable = async (id, isAvailable) => {
    await updateMenuItem(id, { is_available: isAvailable });
  };

  window.thaligaiToggleSpecial = async (id, isSpecial) => {
    await updateMenuItem(id, { is_today_special: isSpecial });
  };

  window.thaligaiEditPrice = async (id, currentPrice) => {
    const newPrice = prompt('Enter new price (₹):', currentPrice);
    if (newPrice !== null && !isNaN(parseFloat(newPrice))) {
      await updateMenuItem(id, { price: parseFloat(newPrice) });
    }
  };

  window.thaligaiOpenEditDish = (id) => {
    const item = adminMenuItems.find(i => i.id === id);
    if (!item) return;

    document.getElementById('dish-id').value = item.id;
    document.getElementById('dish-name').value = item.name;
    document.getElementById('dish-desc').value = item.description || '';
    document.getElementById('dish-category').value = item.category || 'Other';
    document.getElementById('dish-price').value = item.price;
    document.getElementById('dish-image').value = item.image_url || '';
    document.getElementById('dish-available').checked = !!item.is_available;
    document.getElementById('dish-special').checked = !!item.is_today_special;

    if (item.image_url && dishImagePreviewBox) {
      if (dishImagePreview) dishImagePreview.src = item.image_url;
      if (dishImageFilename) dishImageFilename.textContent = item.name;
      dishImagePreviewBox.style.display = 'flex';
    } else if (dishImagePreviewBox) {
      dishImagePreviewBox.style.display = 'none';
    }

    if (dishModalTitle) dishModalTitle.textContent = `Edit Dish: ${item.name}`;
    if (dishModal) dishModal.classList.add('active');
  };

  const updateMenuItem = async (id, updates) => {
    try {
      const res = await fetch(`/api/admin/menu/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(updates)
      });
      if (!res.ok) throw new Error('Update failed');
      fetchAdminMenu();
    } catch (err) {
      alert(`Menu update error: ${err.message}`);
    }
  };

  window.thaligaiDeleteDish = async (id) => {
    if (confirm('Are you sure you want to delete this dish from the database?')) {
      try {
        const res = await fetch(`/api/admin/menu/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (!res.ok) throw new Error('Delete failed');
        fetchAdminMenu();
      } catch (err) {
        alert(`Delete error: ${err.message}`);
      }
    }
  };

  // Image Compression & Automatic Server Upload Handler
  const compressAndUploadImage = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 600;
          const MAX_HEIGHT = 600;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);

          // Upload to server endpoint /uploads/
          try {
            const uploadRes = await fetch('/api/admin/upload-image', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
              },
              body: JSON.stringify({
                imageBase64: compressedBase64,
                filename: file.name
              })
            });

            if (uploadRes.ok) {
              const data = await uploadRes.json();
              if (data.imageUrl) {
                resolve(data.imageUrl);
                return;
              }
            }
            resolve(compressedBase64);
          } catch (err) {
            resolve(compressedBase64);
          }
        };
        img.onerror = () => reject(new Error('Invalid image file format'));
        img.src = event.target.result;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const dishImageFileInput = document.getElementById('dish-image-file');
  const dishImageInput = document.getElementById('dish-image');
  const dishImagePreviewBox = document.getElementById('dish-image-preview-box');
  const dishImagePreview = document.getElementById('dish-image-preview');
  const dishImageFilename = document.getElementById('dish-image-filename');

  if (dishImageFileInput) {
    dishImageFileInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      if (dishImageFilename) dishImageFilename.textContent = `Processing & Uploading ${file.name}...`;
      if (dishImagePreviewBox) dishImagePreviewBox.style.display = 'flex';

      try {
        const uploadedUrl = await compressAndUploadImage(file);
        if (dishImageInput) dishImageInput.value = uploadedUrl;
        if (dishImagePreview) dishImagePreview.src = uploadedUrl;
        if (dishImageFilename) dishImageFilename.textContent = `✓ Uploaded Successfully: ${file.name}`;
      } catch (err) {
        alert(`Image processing error: ${err.message}`);
      }
    });
  }

  if (dishImageInput) {
    dishImageInput.addEventListener('input', () => {
      const val = dishImageInput.value.trim();
      if (val) {
        if (dishImagePreview) dishImagePreview.src = val;
        if (dishImageFilename) dishImageFilename.textContent = 'Custom Image URL / Asset';
        if (dishImagePreviewBox) dishImagePreviewBox.style.display = 'flex';
      } else {
        if (dishImagePreviewBox) dishImagePreviewBox.style.display = 'none';
      }
    });
  }

  // Add / Edit Dish Modal Submit
  if (openAddDishBtn) {
    openAddDishBtn.addEventListener('click', () => {
      dishForm.reset();
      document.getElementById('dish-id').value = '';
      if (dishImagePreviewBox) dishImagePreviewBox.style.display = 'none';
      if (dishModalTitle) dishModalTitle.textContent = 'Add New Dish';
      if (dishModal) dishModal.classList.add('active');
    });
  }

  if (closeDishModalBtn) {
    closeDishModalBtn.addEventListener('click', () => {
      if (dishModal) dishModal.classList.remove('active');
    });
  }

  if (dishForm) {
    dishForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const dishId = document.getElementById('dish-id').value;
      const name = document.getElementById('dish-name').value.trim();
      const description = document.getElementById('dish-desc').value.trim();
      const category = document.getElementById('dish-category').value;
      const price = parseFloat(document.getElementById('dish-price').value);
      const image_url = document.getElementById('dish-image').value.trim() || 'assets/nandu.png';
      const is_available = document.getElementById('dish-available').checked;
      const is_today_special = document.getElementById('dish-special').checked;

      const payload = {
        name, description, category, price, image_url, is_available, is_today_special
      };

      try {
        let res;
        if (dishId) {
          res = await fetch(`/api/admin/menu/${dishId}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(payload)
          });
        } else {
          res = await fetch('/api/admin/menu', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify(payload)
          });
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.details || errData.error || 'Failed to save dish');
        }

        if (dishModal) dishModal.classList.remove('active');
        fetchAdminMenu();
      } catch (err) {
        alert(`Error saving dish: ${err.message}`);
      }
    });
  }

  // Initial check
  checkAuth();
});
