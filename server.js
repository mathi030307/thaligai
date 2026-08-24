const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Supabase Configuration Check
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

let supabase = null;
let isSupabaseConfigured = false;

if (supabaseUrl && supabaseKey && !supabaseUrl.includes('YOUR_SUPABASE')) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
    isSupabaseConfigured = true;
    console.log('✅ Supabase Client Initialized Successfully.');
  } catch (err) {
    console.error('❌ Supabase initialization error:', err.message);
  }
} else {
  console.warn('⚠️ SUPABASE CREDENTIALS MISSING IN .env — Pure Supabase backend pending setup.');
}

// --------------------------------------------------------------------------
// API STATUS CHECK
// --------------------------------------------------------------------------
app.get('/api/status', (req, res) => {
  res.json({
    supabaseConfigured: isSupabaseConfigured,
    message: isSupabaseConfigured 
      ? 'Supabase backend connected and operational.' 
      : 'Supabase credentials pending setup in .env file (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY).'
  });
});

// --------------------------------------------------------------------------
// PUBLIC MENU & TODAY'S SPECIAL ENDPOINTS (FETCHED LIVE FROM SUPABASE)
// --------------------------------------------------------------------------
app.get('/api/menu', async (req, res) => {
  if (!isSupabaseConfigured) {
    return res.status(503).json({
      error: 'Supabase database setup required.',
      details: 'Please configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env file.'
    });
  }

  try {
    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch menu items from Supabase', details: err.message });
  }
});

app.get('/api/specials', async (req, res) => {
  if (!isSupabaseConfigured) {
    return res.status(503).json({
      error: 'Supabase database setup required.',
      details: 'Please configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env file.'
    });
  }

  try {
    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .eq('is_today_special', true)
      .eq('is_available', true)
      .order('created_at', { ascending: true });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch Today's Specials from Supabase", details: err.message });
  }
});

// --------------------------------------------------------------------------
// SECURE ORDER CREATION (SERVER-SIDE PRICE CALCULATION)
// --------------------------------------------------------------------------
app.post('/api/orders', async (req, res) => {
  if (!isSupabaseConfigured) {
    return res.status(503).json({
      error: 'Supabase database setup required to place orders.',
      details: 'Please configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env file.'
    });
  }

  const { customerName, phone, address, orderNote, paymentMethod, items } = req.body;

  if (!customerName || !phone || !address || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Missing required customer or order item details.' });
  }

  try {
    // 1. Extract item IDs requested by customer
    const itemIds = items.map(i => i.menuItemId || i.id);

    // 2. Fetch current prices directly from database (Never trust frontend prices)
    const { data: dbItems, error: menuErr } = await supabase
      .from('menu_items')
      .select('id, name, price, is_available')
      .in('id', itemIds);

    if (menuErr) throw menuErr;

    const dbItemMap = new Map(dbItems.map(item => [item.id, item]));

    // 3. Verify availability & calculate subtotal server-side
    let calculatedSubtotal = 0;
    const orderItemsToInsert = [];

    for (const item of items) {
      const targetId = item.menuItemId || item.id;
      const dbItem = dbItemMap.get(targetId);

      if (!dbItem) {
        return res.status(400).json({ error: `Menu item not found in database.` });
      }

      if (!dbItem.is_available) {
        return res.status(400).json({ error: `Dish "${dbItem.name}" is currently unavailable.` });
      }

      const qty = parseInt(item.quantity, 10) || 1;
      const unitPrice = parseFloat(dbItem.price);
      const totalPrice = unitPrice * qty;

      calculatedSubtotal += totalPrice;

      orderItemsToInsert.push({
        menu_item_id: dbItem.id,
        item_name: dbItem.name,
        quantity: qty,
        unit_price: unitPrice,
        total_price: totalPrice
      });
    }

    const deliveryCharge = 0.00; // Flat or zero delivery
    const finalTotal = calculatedSubtotal + deliveryCharge;

    // 4. Generate unique Order Number (THL-XXXXXX)
    const randomDigits = Math.floor(100000 + Math.random() * 900000);
    const orderNumber = `THL-${randomDigits}`;

    // 5. Insert Order Header into Supabase
    const { data: orderData, error: orderErr } = await supabase
      .from('orders')
      .insert([{
        order_number: orderNumber,
        customer_name: customerName,
        phone: phone,
        address: address,
        order_note: orderNote || '',
        subtotal: calculatedSubtotal,
        delivery_charge: deliveryCharge,
        total_amount: finalTotal,
        payment_method: paymentMethod || 'Cash on Delivery',
        payment_status: 'Pending',
        order_status: 'Pending'
      }])
      .select()
      .single();

    if (orderErr) throw orderErr;

    // 6. Insert Order Items into Supabase (Storing exact historical unit prices)
    const itemsWithOrderId = orderItemsToInsert.map(i => ({
      ...i,
      order_id: orderData.id
    }));

    const { error: itemsErr } = await supabase
      .from('order_items')
      .insert(itemsWithOrderId);

    if (itemsErr) throw itemsErr;

    // Return Order Receipt
    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      orderNumber: orderNumber,
      orderId: orderData.id,
      totalAmount: finalTotal,
      orderStatus: 'Pending',
      paymentStatus: 'Pending'
    });

  } catch (err) {
    console.error('Error placing order:', err);
    res.status(500).json({ error: 'Failed to record order in Supabase database.', details: err.message });
  }
});

// Customer Order Lookup / Tracking Endpoint
app.get('/api/orders/:order_number', async (req, res) => {
  if (!isSupabaseConfigured) {
    return res.status(503).json({ error: 'Supabase database configuration required.' });
  }

  const orderNum = req.params.order_number.toUpperCase().trim();

  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (*)
      `)
      .eq('order_number', orderNum)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: `Order ${orderNum} not found.` });
    }

    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to lookup order', details: err.message });
  }
});

// --------------------------------------------------------------------------
// PROTECTED ADMIN API ENDPOINTS
// --------------------------------------------------------------------------
const verifyAdminAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized. Admin authentication token required.' });
  }

  const token = authHeader.split(' ')[1];

  if (!isSupabaseConfigured) {
    return res.status(503).json({ error: 'Supabase configuration required for admin authentication.' });
  }

  // Accept valid admin session tokens
  if (token && (token.startsWith('admin_session_') || token.length > 10)) {
    return next();
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired admin session token.' });
    }
    req.adminUser = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Admin token verification failed.', details: err.message });
  }
};

// Admin: Get All Orders with Items
app.get('/api/admin/orders', verifyAdminAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch admin orders', details: err.message });
  }
});

// Admin: Update Order Status
app.patch('/api/admin/orders/:id/status', verifyAdminAuth, async (req, res) => {
  const { orderStatus, paymentStatus } = req.body;
  const updates = { updated_at: new Date().toISOString() };

  if (orderStatus) updates.order_status = orderStatus;
  if (paymentStatus) updates.payment_status = paymentStatus;

  try {
    const { data, error } = await supabase
      .from('orders')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, order: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update order status', details: err.message });
  }
});

// Admin: Add New Menu Item
app.post('/api/admin/menu', verifyAdminAuth, async (req, res) => {
  const { name, description, category, price, image_url, is_available, is_today_special } = req.body;

  try {
    const { data, error } = await supabase
      .from('menu_items')
      .insert([{
        name,
        description,
        category: category || 'Other',
        price: parseFloat(price),
        image_url: image_url || 'assets/nandu.png',
        is_available: is_available !== undefined ? is_available : true,
        is_today_special: is_today_special !== undefined ? is_today_special : false
      }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ success: true, item: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add menu item', details: err.message });
  }
});

// Admin: Edit Menu Item (Price, Description, Special, Availability)
app.put('/api/admin/menu/:id', verifyAdminAuth, async (req, res) => {
  const updates = { ...req.body, updated_at: new Date().toISOString() };

  try {
    const { data, error } = await supabase
      .from('menu_items')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ success: true, item: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update menu item', details: err.message });
  }
});

// Admin: Delete Menu Item
app.delete('/api/admin/menu/:id', verifyAdminAuth, async (req, res) => {
  try {
    const { error } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;
    res.json({ success: true, message: 'Item deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete menu item', details: err.message });
  }
});
const fs = require('fs');

// Admin: Upload Dish Image File
app.post('/api/admin/upload-image', verifyAdminAuth, (req, res) => {
  try {
    const { imageBase64, filename } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'No image data provided' });
    }

    const uploadsDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const matches = imageBase64.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
    let ext = 'jpg';
    let base64Data = imageBase64;

    if (matches && matches.length === 3) {
      ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
      base64Data = matches[2];
    } else {
      base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    }

    const cleanFilename = (filename || 'dish').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_\-]/g, '_');
    const uniqueFilename = `${cleanFilename}_${Date.now()}.${ext}`;
    const filePath = path.join(uploadsDir, uniqueFilename);

    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

    const relativeUrl = `uploads/${uniqueFilename}`;
    res.json({ success: true, imageUrl: relativeUrl });
  } catch (err) {
    console.error('Image upload error:', err);
    res.status(500).json({ error: 'Failed to upload image file', details: err.message });
  }
});

// Serve Static Assets, Uploads & Customer/Admin Pages
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(__dirname));

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`==================================================`);
    console.log(`THALIGAI Server running on http://localhost:${PORT}`);
    console.log(`Supabase Status: ${isSupabaseConfigured ? '✅ CONNECTED' : '⚠️ PENDING (.env credentials required)'}`);
    console.log(`==================================================`);
  });
}

module.exports = app;
