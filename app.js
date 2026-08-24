/* ==========================================================================
   THALIGAI - Customer Ordering System & Supabase Integration (app.js)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // --------------------------------------------------------------------------
  // ENTRANCE VIDEO OVERLAY LOGIC
  // --------------------------------------------------------------------------
  const entranceOverlay = document.getElementById('entrance-overlay');
  const entranceVideo = document.getElementById('entrance-video');
  const entranceSkipBtn = document.getElementById('entrance-skip-btn');
  const entranceSoundBtn = document.getElementById('entrance-sound-btn');
  const entranceSoundIcon = document.getElementById('entrance-sound-icon');
  const entranceSoundText = document.getElementById('entrance-sound-text');

  if (entranceOverlay && entranceVideo) {
    document.body.classList.add('entrance-active');

    const closeEntrance = () => {
      if (entranceOverlay.classList.contains('fade-out')) return;
      entranceOverlay.classList.add('fade-out');
      document.body.classList.remove('entrance-active');
      
      setTimeout(() => {
        entranceVideo.pause();
        entranceOverlay.style.display = 'none';
      }, 850);

      // Ensure main hero background video plays smoothly
      const heroVideo = document.getElementById('hero-video-element');
      if (heroVideo && heroVideo.paused) {
        heroVideo.play().catch(() => {});
      }
    };

    // Auto-advance to hero page when entrance video finishes
    entranceVideo.addEventListener('ended', closeEntrance);

    // Skip / Enter button click handler
    if (entranceSkipBtn) {
      entranceSkipBtn.addEventListener('click', closeEntrance);
    }

    // Toggle sound unmute / mute
    if (entranceSoundBtn) {
      entranceSoundBtn.addEventListener('click', () => {
        if (entranceVideo.muted) {
          entranceVideo.muted = false;
          if (entranceSoundText) entranceSoundText.textContent = 'Mute';
          if (entranceSoundIcon) {
            entranceSoundIcon.innerHTML = `<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>`;
          }
        } else {
          entranceVideo.muted = true;
          if (entranceSoundText) entranceSoundText.textContent = 'Unmute';
          if (entranceSoundIcon) {
            entranceSoundIcon.innerHTML = `<path d="M11 5L6 9H2v6h4l5 4V5z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>`;
          }
        }
      });
    }

    // Ensure play starts
    entranceVideo.play().catch(err => {
      console.warn('Entrance video playback note:', err.message);
    });
  }

  // --------------------------------------------------------------------------
  // EDITORIAL HEADER SCROLL TRANSITION & MOBILE MENU TOGGLE
  // --------------------------------------------------------------------------
  const mainHeader = document.getElementById('main-header');
  const handleHeaderScroll = () => {
    if (!mainHeader) return;
    if (window.scrollY > 40) {
      mainHeader.classList.add('header-scrolled');
    } else {
      mainHeader.classList.remove('header-scrolled');
    }
  };

  window.addEventListener('scroll', handleHeaderScroll, { passive: true });
  handleHeaderScroll(); // Check on initial page load

  const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
  const mainNav = document.querySelector('.main-nav');
  if (mobileMenuToggle && mainNav) {
    mobileMenuToggle.addEventListener('click', () => {
      mobileMenuToggle.classList.toggle('active');
      mainNav.classList.toggle('mobile-open');
    });

    mainNav.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        mobileMenuToggle.classList.remove('active');
        mainNav.classList.remove('mobile-open');
      });
    });
  }

  // --------------------------------------------------------------------------
  // DUAL CONTINUOUS AUTO-SCROLL + MANUAL DRAG / SWIPE CONTROLLER
  // --------------------------------------------------------------------------
  const enableAutoAndManualScroll = (wrapper, speed = 1) => {
    if (!wrapper) return null;

    let isDown = false;
    let startX = 0;
    let scrollLeft = 0;
    let isInteracting = false;
    let resumeTimer = null;

    const autoScrollStep = () => {
      if (!isInteracting && !isDown) {
        wrapper.scrollLeft += speed;

        const halfWidth = wrapper.scrollWidth / 2;
        if (halfWidth > 0 && wrapper.scrollLeft >= halfWidth) {
          wrapper.scrollLeft -= halfWidth;
        } else if (wrapper.scrollLeft <= 0 && speed < 0) {
          wrapper.scrollLeft += halfWidth;
        }
      }
      requestAnimationFrame(autoScrollStep);
    };

    if (!wrapper.dataset.hasScroller) {
      wrapper.dataset.hasScroller = 'true';
      requestAnimationFrame(autoScrollStep);
    }

    const pause = () => {
      isInteracting = true;
      clearTimeout(resumeTimer);
    };

    const resumeWithDelay = (ms = 1800) => {
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        isInteracting = false;
      }, ms);
    };

    wrapper.addEventListener('mouseenter', pause);
    wrapper.addEventListener('mouseleave', () => {
      isDown = false;
      wrapper.style.cursor = 'grab';
      resumeWithDelay(800);
    });

    wrapper.addEventListener('mousedown', (e) => {
      isDown = true;
      pause();
      wrapper.style.cursor = 'grabbing';
      startX = e.pageX - wrapper.offsetLeft;
      scrollLeft = wrapper.scrollLeft;
    });

    wrapper.addEventListener('mouseup', () => {
      if (!isDown) return;
      isDown = false;
      wrapper.style.cursor = 'grab';
      resumeWithDelay(1800);
    });

    wrapper.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - wrapper.offsetLeft;
      const walk = (x - startX) * 1.5;
      wrapper.scrollLeft = scrollLeft - walk;
    });

    wrapper.addEventListener('touchstart', pause, { passive: true });
    wrapper.addEventListener('touchend', () => {
      resumeWithDelay(2200);
    }, { passive: true });

    wrapper.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        pause();
        resumeWithDelay(2000);
      }
    }, { passive: true });

    return {
      scrollBy: (distance) => {
        pause();
        wrapper.scrollBy({ left: distance, behavior: 'smooth' });
        resumeWithDelay(2500);
      }
    };
  };

  // State
  let cart = JSON.parse(localStorage.getItem('thaligai_cart') || '[]');
  let allMenuItems = [];
  let todaySpecials = [];
  let activeTrackingInterval = null;

  // DOM Elements
  const specialsGrid = document.getElementById('specials-grid-container');
  const menuGrid = document.getElementById('menu-grid-container');
  const menuTabs = document.querySelectorAll('#menu-tabs-container .menu-tab-btn');
  const setupBanner = document.getElementById('setup-error-banner');

  const cartCountBadge = document.getElementById('cart-count');
  const openCartBtn = document.getElementById('open-cart-btn');
  const closeCartBtn = document.getElementById('close-cart-btn');
  const cartDrawer = document.getElementById('cart-drawer');
  const cartBackdrop = document.getElementById('cart-backdrop');
  const cartItemsContainer = document.getElementById('cart-items-container');
  const cartSubtotalAmount = document.getElementById('cart-subtotal-amount');

  const checkoutModal = document.getElementById('checkout-modal');
  const proceedCheckoutBtn = document.getElementById('proceed-checkout-btn');
  const cancelCheckoutBtn = document.getElementById('cancel-checkout-btn');
  const checkoutForm = document.getElementById('checkout-form');
  const modalOrderTotal = document.getElementById('modal-order-total');

  const orderSuccessModal = document.getElementById('order-success-modal');
  const generatedOrderNumber = document.getElementById('generated-order-number');
  const closeSuccessModalBtn = document.getElementById('close-success-modal-btn');
  const startOrderBtn = document.getElementById('start-order-btn');

  // Track Modal Elements
  const openTrackBtn = document.getElementById('open-track-btn');
  const trackOrderModal = document.getElementById('track-order-modal');
  const closeTrackModalBtn = document.getElementById('close-track-modal-btn');
  const trackOrderForm = document.getElementById('track-order-form');
  const trackInputId = document.getElementById('track-input-id');
  const trackResultContainer = document.getElementById('track-result-container');

  // --------------------------------------------------------------------------
  // 1. API STATUS & INITIALIZATION
  // --------------------------------------------------------------------------
  const checkStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      if (!data.supabaseConfigured && setupBanner) {
        setupBanner.style.display = 'block';
      }
    } catch (err) {
      console.warn('Backend server status check failed:', err);
    }
  };

  const fetchSpecials = async () => {
    if (!specialsGrid) return;
    try {
      const res = await fetch('/api/specials');
      if (!res.ok) throw new Error('Failed to load specials');
      todaySpecials = await res.json();
      renderSpecials(todaySpecials);
    } catch (err) {
      console.error('Error loading Today\'s Special:', err);
      specialsGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">Please configure Supabase credentials in <code>.env</code> file to load Today's Special dishes.</p>`;
    }
  };

  const fetchMenu = async () => {
    if (!menuGrid) return;
    try {
      const res = await fetch('/api/menu');
      if (!res.ok) throw new Error('Failed to load menu');
      allMenuItems = await res.json();
      renderMenu(allMenuItems);
    } catch (err) {
      console.error('Error loading Menu:', err);
      menuGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">Please configure Supabase credentials in <code>.env</code> file to load Full Menu items.</p>`;
    }
  };

  // --------------------------------------------------------------------------
  // 2. DYNAMIC RENDERING (TODAY'S SPECIAL & MENU SEARCH)
  // --------------------------------------------------------------------------
  let currentSearchQuery = '';
  let currentSelectedCategory = 'ALL';

  const filterAndRenderMenu = () => {
    const query = currentSearchQuery.toLowerCase().trim();
    const filtered = allMenuItems.filter(item => {
      const catMatch = (currentSelectedCategory === 'ALL') || 
                       (item.category && item.category.toLowerCase() === currentSelectedCategory.toLowerCase());
      const searchMatch = !query || 
                          (item.name && item.name.toLowerCase().includes(query)) ||
                          (item.description && item.description.toLowerCase().includes(query)) ||
                          (item.category && item.category.toLowerCase().includes(query));
      return catMatch && searchMatch;
    });

    renderMenu(filtered);
  };

  // Search Input Listeners
  const menuSearchInput = document.getElementById('menu-search-input');
  const clearSearchBtn = document.getElementById('clear-search-btn');

  if (menuSearchInput) {
    menuSearchInput.addEventListener('input', (e) => {
      currentSearchQuery = e.target.value;
      if (clearSearchBtn) clearSearchBtn.style.display = currentSearchQuery ? 'block' : 'none';
      filterAndRenderMenu();
    });
  }

  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      if (menuSearchInput) menuSearchInput.value = '';
      currentSearchQuery = '';
      clearSearchBtn.style.display = 'none';
      filterAndRenderMenu();
    });
  }

  let specialsScroller = null;

  const renderSpecials = (items) => {
    if (!items || items.length === 0) {
      specialsGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">No Today's Special items available right now.</p>`;
      return;
    }

    // Quadruple dataset for seamless infinite auto-scroll and manual drag
    const displayItems = items.length > 2 ? [...items, ...items, ...items, ...items] : [...items, ...items, ...items, ...items, ...items, ...items];

    specialsGrid.innerHTML = displayItems.map((item, index) => `
      <article class="food-card" id="special-card-${item.id}-${index}">
        <div class="food-card-media">
          <span class="food-badge ${item.category === 'Veg' ? 'badge-veg-tag' : 'badge-nonveg-tag'}">${item.category || 'SPECIAL'}</span>
          <img src="${item.image_url || 'assets/nandu.png'}" alt="${item.name}" class="food-card-img">
        </div>
        <div class="food-card-content">
          <div class="food-card-header">
            <h3 class="food-item-name">${item.name}</h3>
            <span class="food-item-price">₹${parseFloat(item.price).toFixed(0)}</span>
          </div>
          <p class="food-item-desc">${item.description || ''}</p>
          <button class="add-to-cart-btn" data-id="${item.id}" ${!item.is_available ? 'disabled' : ''}>
            ${item.is_available ? 'Add to Order' : 'Currently Unavailable'}
          </button>
        </div>
      </article>
    `).join('');

    specialsGrid.querySelectorAll('.add-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const targetItem = todaySpecials.find(i => i.id === id);
        if (targetItem && targetItem.is_available) {
          addToCart(targetItem);
        }
      });
    });

    const specialsWrapper = document.querySelector('.specials-carousel-wrapper');
    if (specialsWrapper) {
      specialsScroller = enableAutoAndManualScroll(specialsWrapper, 1.1);
    }

    // Navigation buttons control manual scroll left/right
    const prevBtn = document.getElementById('specials-prev-btn');
    const nextBtn = document.getElementById('specials-next-btn');

    if (prevBtn) {
      prevBtn.onclick = () => {
        if (specialsScroller) specialsScroller.scrollBy(-360);
      };
    }
    if (nextBtn) {
      nextBtn.onclick = () => {
        if (specialsScroller) specialsScroller.scrollBy(360);
      };
    }
  };

  const renderMenu = (items) => {
    if (!items || items.length === 0) {
      menuGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px 0;">No dishes found matching your search. Try another query or clear filters.</p>`;
      return;
    }

    menuGrid.innerHTML = items.map(item => `
      <article class="menu-item-card" id="menu-card-${item.id}">
        <div class="menu-item-img-box">
          <img src="${item.image_url || 'assets/nandu.png'}" alt="${item.name}" class="menu-item-img">
        </div>
        <div class="menu-item-details">
          <div class="menu-item-top">
            <h3 class="menu-item-title">${item.name}</h3>
            <span class="menu-item-price">₹${parseFloat(item.price).toFixed(0)}</span>
          </div>
          <p class="food-item-desc" style="font-size: 0.88rem;">${item.description || ''}</p>
          <button class="add-to-cart-btn" data-id="${item.id}" style="padding: 6px 12px; font-size: 0.75rem;" ${!item.is_available ? 'disabled' : ''}>
            ${item.is_available ? 'Add to Order' : 'Unavailable'}
          </button>
        </div>
      </article>
    `).join('');

    menuGrid.querySelectorAll('.add-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        const targetItem = allMenuItems.find(i => i.id === id);
        if (targetItem && targetItem.is_available) {
          addToCart(targetItem);
        }
      });
    });
  };

  // Menu Category Filtering
  menuTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      menuTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentSelectedCategory = tab.getAttribute('data-category');
      filterAndRenderMenu();
    });
  });

  // --------------------------------------------------------------------------
  // 3. CART STATE & UI MANAGEMENT
  // --------------------------------------------------------------------------
  const saveCart = () => {
    localStorage.setItem('thaligai_cart', JSON.stringify(cart));
    updateCartUI();
  };

  const addToCart = (item) => {
    const existingIndex = cart.findIndex(c => c.id === item.id);
    if (existingIndex > -1) {
      cart[existingIndex].quantity += 1;
    } else {
      cart.push({
        id: item.id,
        name: item.name,
        price: parseFloat(item.price),
        image_url: item.image_url,
        quantity: 1
      });
    }
    saveCart();
    openCartDrawer();
  };

  const updateQty = (index, delta) => {
    if (cart[index]) {
      cart[index].quantity += delta;
      if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
      }
      saveCart();
    }
  };

  const getSubtotal = () => {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  };

  const updateCartUI = () => {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    if (cartCountBadge) cartCountBadge.textContent = totalItems;

    const subtotal = getSubtotal();
    if (cartSubtotalAmount) cartSubtotalAmount.textContent = `₹${subtotal.toFixed(2)}`;
    if (modalOrderTotal) modalOrderTotal.textContent = `₹${subtotal.toFixed(2)}`;

    if (!cartItemsContainer) return;

    if (cart.length === 0) {
      cartItemsContainer.innerHTML = `<p style="text-align: center; color: var(--text-muted); margin-top: 40px;">Your basket is empty.</p>`;
      return;
    }

    cartItemsContainer.innerHTML = cart.map((item, index) => `
      <div class="cart-item-row">
        <div class="cart-item-info">
          <span class="cart-item-name">${item.name}</span>
          <span class="cart-item-price">₹${item.price.toFixed(0)} × ${item.quantity} = ₹${(item.price * item.quantity).toFixed(0)}</span>
        </div>
        <div class="qty-stepper">
          <button class="stepper-btn" onclick="window.thaligaiUpdateQty(${index}, -1)">-</button>
          <span class="stepper-count">${item.quantity}</span>
          <button class="stepper-btn" onclick="window.thaligaiUpdateQty(${index}, 1)">+</button>
        </div>
      </div>
    `).join('');
  };

  window.thaligaiUpdateQty = (index, delta) => updateQty(index, delta);

  // Cart Drawer Open/Close
  const openCartDrawer = () => {
    if (cartDrawer && cartBackdrop) {
      cartDrawer.classList.add('active');
      cartBackdrop.classList.add('active');
    }
  };

  const closeCartDrawer = () => {
    if (cartDrawer && cartBackdrop) {
      cartDrawer.classList.remove('active');
      cartBackdrop.classList.remove('active');
    }
  };

  if (openCartBtn) openCartBtn.addEventListener('click', openCartDrawer);
  if (closeCartBtn) closeCartBtn.addEventListener('click', closeCartDrawer);
  if (cartBackdrop) cartBackdrop.addEventListener('click', closeCartDrawer);
  if (startOrderBtn) startOrderBtn.addEventListener('click', () => {
    const el = document.getElementById('todays-special');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  });

  // --------------------------------------------------------------------------
  // 4. CHECKOUT & ORDER SUBMISSION
  // --------------------------------------------------------------------------
  if (proceedCheckoutBtn) {
    proceedCheckoutBtn.addEventListener('click', () => {
      if (cart.length === 0) {
        alert('Your cart is empty! Please add dishes before checkout.');
        return;
      }
      closeCartDrawer();
      if (checkoutModal) checkoutModal.classList.add('active');
    });
  }

  if (cancelCheckoutBtn) {
    cancelCheckoutBtn.addEventListener('click', () => {
      if (checkoutModal) checkoutModal.classList.remove('active');
    });
  }

  if (checkoutForm) {
    checkoutForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const customerName = document.getElementById('cust-name').value.trim();
      const phone = document.getElementById('cust-phone').value.trim();
      const address = document.getElementById('cust-address').value.trim();
      const orderNote = document.getElementById('cust-note').value.trim();
      const paymentMethod = document.getElementById('cust-payment').value;

      if (!customerName || !phone || !address) {
        alert('Please fill in all required customer details.');
        return;
      }

      const orderPayload = {
        customerName,
        phone,
        address,
        orderNote,
        paymentMethod,
        items: cart.map(item => ({
          menuItemId: item.id,
          quantity: item.quantity
        }))
      };

      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(orderPayload)
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || 'Failed to place order.');
        }

        // Success: Clear cart & show Order ID Confirmation
        cart = [];
        saveCart();
        if (checkoutModal) checkoutModal.classList.remove('active');

        if (generatedOrderNumber) generatedOrderNumber.textContent = data.orderNumber;
        if (orderSuccessModal) orderSuccessModal.classList.add('active');

        // Start live tracking auto-polling for this order
        startLiveOrderTracking(data.orderNumber);

      } catch (err) {
        alert(`Order placement error: ${err.message}`);
      }
    });
  }

  if (closeSuccessModalBtn) {
    closeSuccessModalBtn.addEventListener('click', () => {
      if (orderSuccessModal) orderSuccessModal.classList.remove('active');
      if (activeTrackingInterval) clearInterval(activeTrackingInterval);
    });
  }

  // --------------------------------------------------------------------------
  // 5. LIVE ORDER TRACKING & STATUS NOTIFICATIONS
  // --------------------------------------------------------------------------
  if (openTrackBtn) {
    openTrackBtn.addEventListener('click', () => {
      if (trackOrderModal) trackOrderModal.classList.add('active');
    });
  }

  if (closeTrackModalBtn) {
    closeTrackModalBtn.addEventListener('click', () => {
      if (trackOrderModal) trackOrderModal.classList.remove('active');
      if (activeTrackingInterval) clearInterval(activeTrackingInterval);
    });
  }

  if (trackOrderForm) {
    trackOrderForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const orderNum = trackInputId.value.trim();
      if (orderNum) {
        startLiveOrderTracking(orderNum);
      }
    });
  }

  const startLiveOrderTracking = (orderNum) => {
    if (activeTrackingInterval) clearInterval(activeTrackingInterval);
    performOrderLookup(orderNum);
    
    // Auto-poll every 5 seconds for live status updates from Admin
    activeTrackingInterval = setInterval(() => {
      performOrderLookup(orderNum, true);
    }, 5000);
  };

  const performOrderLookup = async (orderNum, isSilent = false) => {
    try {
      const res = await fetch(`/api/orders/${orderNum}`);
      const data = await res.json();

      if (!res.ok) {
        if (!isSilent && trackResultContainer) {
          trackResultContainer.style.display = 'block';
          trackResultContainer.innerHTML = `<p style="color:#A32828; text-align:center;">Order <strong>${orderNum}</strong> not found. Please verify your Order ID.</p>`;
        }
        return;
      }

      renderOrderTrackingCard(data);
    } catch (err) {
      console.warn('Order tracking error:', err);
    }
  };

  const renderOrderTrackingCard = (order) => {
    if (!trackResultContainer) return;
    trackResultContainer.style.display = 'block';

    const statusMap = {
      'Pending': { color: '#C5A46A', text: '⏳ Pending Confirmation', desc: 'Your order has been recorded into our database and is awaiting kitchen review.' },
      'Confirmed': { color: '#2B6CB0', text: '✅ Order Confirmed!', desc: 'Great news! The THALIGAI kitchen has accepted your order.' },
      'Preparing': { color: '#DD6B20', text: '🍳 Kitchen Preparing', desc: 'Our home cooks are preparing your fresh banana leaf meal.' },
      'Ready': { color: '#805AD5', text: '🍱 Order Ready', desc: 'Your order is packed and ready for pickup / dispatch!' },
      'Out for Delivery': { color: '#319795', text: '🛵 Out for Delivery', desc: 'Your hot meal is on its way to your delivery address.' },
      'Completed': { color: '#2E6B34', text: '🎉 Order Completed', desc: 'Thank you for dining with THALIGAI! Enjoy your meal.' },
      'Cancelled': { color: '#A32828', text: '❌ Order Rejected / Cancelled', desc: 'Your order was cancelled by the restaurant. Please contact customer care.' }
    };

    const currentStatus = statusMap[order.order_status] || statusMap['Pending'];
    const itemsList = order.order_items ? order.order_items.map(i => `${i.item_name} × ${i.quantity}`).join(', ') : '';

    trackResultContainer.innerHTML = `
      <div class="order-receipt-box" style="background: var(--bg-paper-tone); border: 2px solid ${currentStatus.color}; padding: 20px;">
        <div style="display:flex; justify-size:space-between; align-items:center; border-bottom: 1px dashed var(--border-rust-subtle); padding-bottom: 10px;">
          <div>
            <span style="font-size: 0.75rem; text-transform: uppercase; color: var(--accent-rust); font-weight: bold;">Order ID</span>
            <h4 style="font-size: 1.3rem; color: var(--wine-red-deep); margin:0;">#${order.order_number}</h4>
          </div>
          <div style="text-align: right;">
            <span style="font-size: 0.8rem; font-weight: bold; padding: 4px 10px; border-radius: 2px; background: ${currentStatus.color}; color: #FFFFFF;">
              ${order.order_status.toUpperCase()}
            </span>
          </div>
        </div>

        <div style="margin-top: 12px; font-size: 0.9rem;">
          <strong style="color: ${currentStatus.color}; display: block; margin-bottom: 4px;">${currentStatus.text}</strong>
          <p style="color: var(--text-dark-brown); font-size: 0.88rem;">${currentStatus.desc}</p>
        </div>

        <div style="margin-top: 12px; font-size: 0.85rem; color: var(--text-muted); border-top: 1px dashed var(--border-rust-subtle); padding-top: 10px;">
          <div><strong>Customer:</strong> ${order.customer_name} (${order.phone})</div>
          <div><strong>Items:</strong> ${itemsList}</div>
          <div><strong>Total:</strong> ₹${parseFloat(order.total_amount).toFixed(0)} (${order.payment_method})</div>
        </div>

        <div style="text-align: center; margin-top: 10px; font-size: 0.75rem; color: var(--text-muted);">
          ⚡ Live Auto-Sync Active (Updates automatically)
        </div>
      </div>
    `;
  };

  // --------------------------------------------------------------------------
  // 9. REVIEWS HORIZONTAL MOVING CAROUSEL & POPUP MODAL SYSTEM
  // --------------------------------------------------------------------------
  const customerReviews = [
    {
      id: 1,
      name: "Dr. Ananya Subramanian",
      location: "Chennai, TN",
      tag: "Regular Guest",
      avatar: "assets/reviewer1.jpg",
      rating: 5,
      visitDate: "August 18, 2026",
      text: "The traditional Chettinad Nandu Masala and Virudhunagar Parotta took me right back to my grandmother's house in Karaikudi. You can taste the freshly roasted spices in every bite — no artificial colors or heavy oils. Thaligai is a true treasure for heritage cooking lovers!",
      dishName: "Chettinad Nandu Masala",
      dishImg: "assets/nandu.png",
      likes: 42
    },
    {
      id: 2,
      name: "Karthik Raja",
      location: "Bengaluru, KA",
      tag: "Food Enthusiast",
      avatar: "assets/reviewer2.jpg",
      rating: 5,
      visitDate: "August 15, 2026",
      text: "We drove down to Chennai specifically to try Thaligai's traditional banana leaf feast. The Vendakkai Mor Kuzhambu paired with steaming hot ponni rice was soothing and unforgettable. The warmth of their hospitality makes you feel like family.",
      dishName: "Vendakkai Mor Kuzhambu",
      dishImg: "assets/vendakkai-mor-kuzhambu-recipe-1.webp",
      likes: 38
    },
    {
      id: 3,
      name: "Meera & Rajesh Nambiar",
      location: "Kochi, KL",
      tag: "Culinary Bloggers",
      avatar: "assets/reviewer3.jpg",
      rating: 5,
      visitDate: "August 12, 2026",
      text: "As culinary travelers who have eaten across South India, Thaligai stands out for its uncompromising authenticity. The soft steam Puttu with fresh coconut milk and original Kumbakonam Degree Coffee was the best breakfast we've had in years!",
      dishName: "Traditional Puttu",
      dishImg: "assets/puttu.jpeg",
      likes: 56
    },
    {
      id: 4,
      name: "Siddharth Roy",
      location: "Mumbai, MH",
      tag: "Food Critic",
      avatar: "assets/reviewer1.jpg",
      rating: 5,
      visitDate: "August 09, 2026",
      text: "The Special Grand Thaligai Meal is an extraordinary sensory experience. Over 14 traditional items served on a pristine banana leaf. The aroma of brass-pot cooked curry leaves and homemade ghee is divine.",
      dishName: "Grand Thaligai Feast",
      dishImg: "assets/thali.jpg",
      likes: 64
    },
    {
      id: 5,
      name: "Lakshmi Narayanan",
      location: "Mylapore, Chennai",
      tag: "Weekly Patron",
      avatar: "assets/reviewer2.jpg",
      rating: 5,
      visitDate: "August 05, 2026",
      text: "Whenever we host family gatherings, Thaligai is our go-to choice. The Paneer Butter Masala with homemade butter milk is loved by the kids, while the elders cherish the homestyle rasam. Pure food cooked with love.",
      dishName: "Paneer Butter Masala",
      dishImg: "assets/panner.jpg",
      likes: 29
    },
    {
      id: 6,
      name: "Vikram & Shalini",
      location: "Hyderabad, TS",
      tag: "Heritage Food Lovers",
      avatar: "assets/reviewer3.jpg",
      rating: 5,
      visitDate: "July 29, 2026",
      text: "Ordering online was seamless! The food arrived piping hot, wrapped neatly in natural banana leaves. The taste is pure nostalgia. We can't wait to visit the restaurant again on our next trip to Chennai!",
      dishName: "Banana Leaf Special Meals",
      dishImg: "assets/thali.jpg",
      likes: 47
    }
  ];

  const reviewsTrack = document.getElementById('reviews-track');

  const reviewModal = document.getElementById('review-modal');
  const closeReviewModalBtn = document.getElementById('close-review-modal-btn');
  const reviewModalAvatar = document.getElementById('review-modal-avatar');
  const reviewModalName = document.getElementById('review-modal-name');
  const reviewModalLocation = document.getElementById('review-modal-location');
  const reviewModalStars = document.getElementById('review-modal-stars');
  const reviewModalText = document.getElementById('review-modal-text');
  const reviewModalDishName = document.getElementById('review-modal-dish-name');
  const reviewModalDishImg = document.getElementById('review-modal-dish-img');
  const reviewModalLikeBtn = document.getElementById('review-modal-like-btn');
  const reviewModalLikesCount = document.getElementById('review-modal-likes-count');
  const reviewModalPrevBtn = document.getElementById('review-modal-prev-btn');
  const reviewModalNextBtn = document.getElementById('review-modal-next-btn');

  const getInitials = (name) => {
    if (!name) return 'G';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  };

  let reviewsScroller = null;

  // Render Reviews into Marquee Track (Duplicated for seamless continuous loop)
  const renderReviews = () => {
    if (!reviewsTrack) return;

    // Quadruple dataset so scrolling left/right is infinite and smooth
    const marqueeList = [...customerReviews, ...customerReviews, ...customerReviews, ...customerReviews];

    reviewsTrack.innerHTML = marqueeList.map((rev, idx) => {
      const avatarHtml = rev.avatar 
        ? `<img src="${rev.avatar}" alt="${rev.name}" class="testimonial-avatar">`
        : `<div class="testimonial-avatar-initials">${getInitials(rev.name)}</div>`;

      return `
        <article class="testimonial-card" data-review-index="${idx % customerReviews.length}">
          <div class="testimonial-top-row">
            <div class="testimonial-avatar-wrapper">
              ${avatarHtml}
              <span class="testimonial-verified-badge" title="Verified Guest">✓</span>
            </div>
            <div class="testimonial-stars">${'★'.repeat(rev.rating)}</div>
          </div>

          <p class="testimonial-text-preview">&ldquo;${rev.text}&rdquo;</p>
          
          <div class="testimonial-dish-badge">
            <img src="${rev.dishImg || 'assets/thali.jpg'}" alt="${rev.dishName}" class="testimonial-dish-icon">
            <span>${rev.dishName}</span>
          </div>

          <div class="testimonial-author-box">
            <span class="testimonial-author-name">${rev.name}</span>
            <span class="testimonial-author-desc">${rev.location} &bull; ${rev.tag}</span>
          </div>
        </article>
      `;
    }).join('');

    // Attach click listeners to cards to open modal on click/touch
    document.querySelectorAll('.testimonial-card').forEach(card => {
      card.addEventListener('click', () => {
        const index = parseInt(card.getAttribute('data-review-index'), 10);
        openReviewModal(index);
      });
    });

    const reviewsWrapper = document.getElementById('reviews-track-wrapper');
    if (reviewsWrapper) {
      reviewsScroller = enableAutoAndManualScroll(reviewsWrapper, 0.85);
    }
  };

  // --------------------------------------------------------------------------
  // REVIEW POP-UP MODAL LOGIC
  // --------------------------------------------------------------------------
  let activeModalReviewIndex = 0;

  const openReviewModal = (index) => {
    if (!reviewModal) return;
    activeModalReviewIndex = index;
    const rev = customerReviews[activeModalReviewIndex];

    if (reviewModalAvatar) {
      if (rev.avatar) {
        reviewModalAvatar.src = rev.avatar;
        reviewModalAvatar.style.display = 'block';
      } else {
        reviewModalAvatar.style.display = 'none';
      }
    }

    if (reviewModalName) reviewModalName.textContent = rev.name;
    if (reviewModalLocation) reviewModalLocation.textContent = `${rev.location} • ${rev.tag}`;
    if (reviewModalStars) reviewModalStars.textContent = '★'.repeat(rev.rating);
    if (reviewModalText) reviewModalText.textContent = rev.text;
    if (reviewModalDishName) reviewModalDishName.textContent = rev.dishName;
    if (reviewModalDishImg) reviewModalDishImg.src = rev.dishImg || 'assets/thali.jpg';
    if (reviewModalLikesCount) reviewModalLikesCount.textContent = rev.likes;

    if (reviewModalLikeBtn) {
      reviewModalLikeBtn.classList.remove('liked');
    }

    reviewModal.classList.add('active');
    document.body.style.overflow = 'hidden'; // Lock background scroll
  };

  const closeReviewModal = () => {
    if (!reviewModal) return;
    reviewModal.classList.remove('active');
    document.body.style.overflow = '';
  };

  if (closeReviewModalBtn) {
    closeReviewModalBtn.addEventListener('click', closeReviewModal);
  }

  if (reviewModal) {
    reviewModal.addEventListener('click', (e) => {
      if (e.target === reviewModal) closeReviewModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && reviewModal && reviewModal.classList.contains('active')) {
      closeReviewModal();
    }
  });

  if (reviewModalPrevBtn) {
    reviewModalPrevBtn.addEventListener('click', () => {
      const newIndex = (activeModalReviewIndex - 1 + customerReviews.length) % customerReviews.length;
      openReviewModal(newIndex);
    });
  }

  if (reviewModalNextBtn) {
    reviewModalNextBtn.addEventListener('click', () => {
      const newIndex = (activeModalReviewIndex + 1) % customerReviews.length;
      openReviewModal(newIndex);
    });
  }

  if (reviewModalLikeBtn) {
    reviewModalLikeBtn.addEventListener('click', () => {
      const isLiked = reviewModalLikeBtn.classList.toggle('liked');
      const rev = customerReviews[activeModalReviewIndex];
      rev.likes += isLiked ? 1 : -1;
      if (reviewModalLikesCount) reviewModalLikesCount.textContent = rev.likes;
    });
  }

  // --------------------------------------------------------------------------
  // POST A REVIEW MODAL LOGIC
  // --------------------------------------------------------------------------
  const postReviewModal = document.getElementById('post-review-modal');
  const openReviewFormBtn = document.getElementById('open-review-form-btn');
  const closePostReviewBtn = document.getElementById('close-post-review-btn');
  const cancelPostReviewBtn = document.getElementById('cancel-post-review-btn');
  const postReviewForm = document.getElementById('post-review-form');
  const starRatingPicker = document.getElementById('star-rating-picker');

  let selectedRating = 5;

  if (starRatingPicker) {
    const stars = starRatingPicker.querySelectorAll('.star-btn');
    stars.forEach(star => {
      star.addEventListener('click', () => {
        selectedRating = parseInt(star.getAttribute('data-rating')) || 5;
        stars.forEach((s, idx) => {
          if (idx < selectedRating) {
            s.classList.add('active');
            s.classList.remove('inactive');
          } else {
            s.classList.remove('active');
            s.classList.add('inactive');
          }
        });
      });
    });
  }

  const openPostReviewModal = () => {
    if (!postReviewModal) return;
    postReviewModal.classList.add('active');
    document.body.style.overflow = 'hidden';
  };

  const closePostReviewModal = () => {
    if (!postReviewModal) return;
    postReviewModal.classList.remove('active');
    document.body.style.overflow = '';
  };

  if (openReviewFormBtn) openReviewFormBtn.addEventListener('click', openPostReviewModal);
  if (closePostReviewBtn) closePostReviewBtn.addEventListener('click', closePostReviewModal);
  if (cancelPostReviewBtn) cancelPostReviewBtn.addEventListener('click', closePostReviewModal);

  if (postReviewModal) {
    postReviewModal.addEventListener('click', (e) => {
      if (e.target === postReviewModal) closePostReviewModal();
    });
  }

  if (postReviewForm) {
    postReviewForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const authorName = document.getElementById('review-author-name').value.trim();
      const authorLocation = document.getElementById('review-author-location').value.trim() || 'Chennai, TN';
      const dishName = document.getElementById('review-dish-name').value.trim() || 'Heritage Special Meal';
      const textContent = document.getElementById('review-text-content').value.trim();
      const photoInput = document.getElementById('review-author-photo');

      const processSubmission = (uploadedPhotoUrl) => {
        const newReview = {
          id: customerReviews.length + 1,
          name: authorName,
          location: authorLocation,
          tag: "Verified Guest",
          avatar: uploadedPhotoUrl || null,
          rating: selectedRating,
          visitDate: "Just Now",
          text: textContent,
          dishName: dishName,
          dishImg: "assets/thali.jpg",
          likes: 1
        };

        customerReviews.unshift(newReview);
        renderReviews();
        closePostReviewModal();
        postReviewForm.reset();
        selectedRating = 5;

        alert('Thank you for sharing your experience! Your review has been published.');
      };

      if (photoInput && photoInput.files && photoInput.files[0]) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          processSubmission(evt.target.result);
        };
        reader.readAsDataURL(photoInput.files[0]);
      } else {
        processSubmission(null);
      }
    });
  }

  // Initialize Reviews
  renderReviews();

  // Floating Back to Top / Header Scroll Button Logic
  const floatingScrollBtn = document.getElementById('floating-scroll-up-btn');
  if (floatingScrollBtn) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 300) {
        floatingScrollBtn.classList.add('visible');
      } else {
        floatingScrollBtn.classList.remove('visible');
      }
    }, { passive: true });

    floatingScrollBtn.addEventListener('click', () => {
      const headerElem = document.getElementById('main-header');
      if (headerElem) {
        headerElem.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  // Smooth scroll
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        e.preventDefault();
        targetElement.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // Initialize
  checkStatus();
  fetchSpecials();
  fetchMenu();
  updateCartUI();
});

