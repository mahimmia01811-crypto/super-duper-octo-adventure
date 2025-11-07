// Global Variables
let currentUser = null;
let cart = [];
let wishlist = [];
let products = [];
let currentProducts = [];

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    loadProducts();
    loadCartFromStorage();
    loadWishlistFromStorage();
    setupAuthListener();
    initializeAnimations();
});

// Auth Listener
function setupAuthListener() {
    auth.onAuthStateChanged(user => {
        currentUser = user;
        updateUserUI();
        if (user) {
            loadUserCart();
            loadUserWishlist();
            analytics.logEvent('login', { method: 'email' });
        }
    });
}

// Update User UI
function updateUserUI() {
    const userIcon = document.getElementById('userIcon');
    const userText = document.getElementById('userText');
    
    if (currentUser) {
        userIcon.className = 'fas fa-user-check';
        userText.textContent = currentUser.displayName || currentUser.email;
    } else {
        userIcon.className = 'fas fa-user';
        userText.textContent = 'লগইন';
    }
}

// Auth Modal Functions
function openAuthModal() {
    if (currentUser) {
        if (confirm('আপনি কি লগআউট করতে চান?')) {
            logout();
        }
    } else {
        document.getElementById('authModal').classList.add('active');
        document.getElementById('overlay').classList.add('active');
    }
}

function closeAuthModal() {
    document.getElementById('authModal').classList.remove('active');
    document.getElementById('overlay').classList.remove('active');
}

function switchAuthTab(tab) {
    const tabs = document.querySelectorAll('.auth-tab');
    const forms = document.querySelectorAll('.auth-form');
    
    tabs.forEach(t => t.classList.remove('active'));
    forms.forEach(f => f.classList.remove('active'));
    
    if (tab === 'login') {
        tabs[0].classList.add('active');
        document.getElementById('loginForm').classList.add('active');
    } else {
        tabs[1].classList.add('active');
        document.getElementById('registerForm').classList.add('active');
    }
}

// Login Function
async function login(event) {
    event.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        await auth.signInWithEmailAndPassword(email, password);
        showToast('সফলভাবে লগইন হয়েছে!', 'success');
        closeAuthModal();
    } catch (error) {
        showToast('লগইন ব্যর্থ: ' + error.message, 'error');
    }
}

// Register Function
async function register(event) {
    event.preventDefault();
    const name = document.getElementById('registerName').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const phone = document.getElementById('registerPhone').value;
    
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        await userCredential.user.updateProfile({ displayName: name });
        
        // Save user data to Firestore
        await db.collection('users').doc(userCredential.user.uid).set({
            name: name,
            email: email,
            phone: phone,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'active'
        });
        
        showToast('সফলভাবে রেজিস্টার হয়েছে!', 'success');
        closeAuthModal();
    } catch (error) {
        showToast('রেজিস্টার ব্যর্থ: ' + error.message, 'error');
    }
}

// Logout Function
function logout() {
    auth.signOut().then(() => {
        showToast('সফলভাবে লগআউট হয়েছে!', 'success');
        cart = [];
        wishlist = [];
        updateCart();
        updateWishlist();
    });
}

// Load Products from Firebase
async function loadProducts() {
    document.getElementById('loading').classList.add('active');
    document.getElementById('productGrid').style.display = 'none';
    document.getElementById('emptyState').style.display = 'none';
    
    try {
        const snapshot = await db.collection('products')
            .where('status', '==', 'active')
            .orderBy('createdAt', 'desc')
            .get();
        
        products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        currentProducts = [...products];
        
        displayProducts(currentProducts);
        document.getElementById('loading').classList.remove('active');
        document.getElementById('productGrid').style.display = 'grid';
    } catch (error) {
        console.error('Error loading products:', error);
        showToast('পণ্য লোড করতে সমস্যা হয়েছে', 'error');
        document.getElementById('loading').classList.remove('active');
    }
}

// Display Products
function displayProducts(productsToShow) {
    const productGrid = document.getElementById('productGrid');
    const emptyState = document.getElementById('emptyState');
    
    if (productsToShow.length === 0) {
        productGrid.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    productGrid.style.display = 'grid';
    emptyState.style.display = 'none';
    
    productGrid.innerHTML = productsToShow.map((product, index) => {
        const isInWishlist = wishlist.some(item => item.id === product.id);
        return `
            <div class="product-card" style="animation: fadeInUp 0.5s ease-out ${index * 0.1}s both;">
                ${product.badge ? `<span class="product-badge">${product.badge}</span>` : ''}
                <div class="product-image-container">
                    <img src="${product.image || `https://picsum.photos/seed/${product.id}/300/300`}" alt="${product.name}" class="product-image">
                    <div class="product-overlay">
                        <button class="quick-view-btn" onclick="quickView('${product.id}')">
                            <i class="fas fa-eye"></i> কুইক ভিউ
                        </button>
                    </div>
                </div>
                <div class="product-info">
                    <div class="product-category">${getCategoryName(product.category)}</div>
                    <h3 class="product-name">${product.name}</h3>
                    <div class="product-rating">
                        ${generateStars(product.rating || 0)}
                        <span>(${product.rating || 0})</span>
                    </div>
                    <div class="product-price">
                        <span class="price-current">৳${product.price}</span>
                        ${product.oldPrice ? `<span class="price-old">৳${product.oldPrice}</span>` : ''}
                    </div>
                    <div class="product-actions">
                        <button class="btn-add-cart" onclick="addToCart('${product.id}')" ${!product.stock || product.stock <= 0 ? 'disabled' : ''}>
                            <i class="fas fa-shopping-cart"></i> 
                            ${!product.stock || product.stock <= 0 ? 'স্টক নেই' : 'কার্টে যোগ করুন'}
                        </button>
                        <button class="btn-wishlist ${isInWishlist ? 'active' : ''}" onclick="toggleWishlistItem('${product.id}')" id="wishlist-btn-${product.id}">
                            <i class="${isInWishlist ? 'fas' : 'far'} fa-heart"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Quick View Function
function quickView(productId) {
    const product = products.find(p => p.id === productId);
    if (product) {
        showToast(`কুইক ভিউ: ${product.name}`, 'info');
        // You can implement a modal here for detailed view
    }
}

// Add to Cart
async function addToCart(productId) {
    if (!currentUser) {
        showToast('কার্টে পণ্য যোগ করতে লগইন করুন', 'warning');
        openAuthModal();
        return;
    }
    
    const product = products.find(p => p.id === productId);
    if (!product || !product.stock || product.stock <= 0) {
        showToast('পণ্যটি স্টকে নেই', 'error');
        return;
    }
    
    const existingItem = cart.find(item => item.id === productId);
    
    if (existingItem) {
        if (existingItem.quantity >= product.stock) {
            showToast('স্টক সীমিত', 'warning');
            return;
        }
        existingItem.quantity++;
    } else {
        cart.push({ ...product, quantity: 1 });
    }
    
    updateCart();
    await saveCartToFirebase();
    showToast('পণ্যটি কার্টে যোগ করা হয়েছে!', 'success');
    
    // Analytics
    analytics.logEvent('add_to_cart', {
        item_id: productId,
        item_name: product.name,
        price: product.price
    });
}

// Toggle Wishlist Item
async function toggleWishlistItem(productId) {
    if (!currentUser) {
        showToast('পছন্দের তালিকায় যোগ করতে লগইন করুন', 'warning');
        openAuthModal();
        return;
    }
    
    const product = products.find(p => p.id === productId);
    const existingIndex = wishlist.findIndex(item => item.id === productId);
    
    if (existingIndex > -1) {
        wishlist.splice(existingIndex, 1);
        showToast('পণ্যটি পছন্দের তালিকা থেকে সরানো হয়েছে', 'info');
    } else {
        wishlist.push({ ...product });
        showToast('পণ্যটি পছন্দের তালিকায় যোগ করা হয়েছে!', 'success');
    }
    
    updateWishlist();
    updateWishlistButton(productId);
    await saveWishlistToFirebase();
}

// Update Cart
function updateCart() {
    const cartItems = document.getElementById('cartItems');
    const cartCount = document.getElementById('cartCount');
    const cartTotal = document.getElementById('cartTotal');
    
    if (cart.length === 0) {
        cartItems.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-shopping-cart"></i>
                <h3>কার্ট খালি</h3>
                <p>কেনাকারা শুরু করুন</p>
            </div>
        `;
        cartCount.textContent = '0';
        cartTotal.textContent = '৳০';
        return;
    }
    
    cartItems.innerHTML = '';
    let total = 0;
    let count = 0;
    
    cart.forEach(item => {
        const cartItem = document.createElement('div');
        cartItem.className = 'cart-item';
        cartItem.innerHTML = `
            <img src="${item.image || `https://picsum.photos/seed/${item.id}/80/80`}" alt="${item.name}" class="cart-item-image">
            <div class="cart-item-info">
                <div class="cart-item-name">${item.name}</div>
                <div class="cart-item-price">৳${item.price}</div>
                <div class="cart-item-quantity">
                    <button class="quantity-btn" onclick="updateQuantity('${item.id}', -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateQuantity('${item.id}', 1)">+</button>
                </div>
            </div>
            <button onclick="removeFromCart('${item.id}')" style="background: none; border: none; color: red; cursor: pointer; font-size: 1.2rem;">
                <i class="fas fa-trash"></i>
            </button>
        `;
        cartItems.appendChild(cartItem);
        total += item.price * item.quantity;
        count += item.quantity;
    });
    
    cartCount.textContent = count;
    cartTotal.textContent = `৳${total.toLocaleString()}`;
}

// Update Wishlist
function updateWishlist() {
    const wishlistItems = document.getElementById('wishlistItems');
    const wishlistCount = document.getElementById('wishlistCount');
    
    if (wishlist.length === 0) {
        wishlistItems.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-heart"></i>
                <h3>পছন্দের তালিকা খালি</h3>
                <p>পছন্দের পণ্য যোগ করুন</p>
            </div>
        `;
        wishlistCount.textContent = '0';
        return;
    }
    
    wishlistItems.innerHTML = '';
    wishlistCount.textContent = wishlist.length;
    
    wishlist.forEach(item => {
        const wishlistItem = document.createElement('div');
        wishlistItem.className = 'wishlist-item';
        wishlistItem.innerHTML = `
            <img src="${item.image || `https://picsum.photos/seed/${item.id}/80/80`}" alt="${item.name}" class="wishlist-item-image">
            <div class="wishlist-item-info">
                <div class="wishlist-item-name">${item.name}</div>
                <div class="wishlist-item-price">৳${item.price}</div>
                <div class="wishlist-item-actions">
                    <button class="btn-add-from-wishlist" onclick="addToCart('${item.id}')">
                        <i class="fas fa-shopping-cart"></i> কার্টে যোগ করুন
                    </button>
                    <button class="btn-remove-wishlist" onclick="removeFromWishlist('${item.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
        wishlistItems.appendChild(wishlistItem);
    });
}

// Update Quantity
async function updateQuantity(productId, change) {
    const item = cart.find(item => item.id === productId);
    const product = products.find(p => p.id === productId);
    
    if (item && product) {
        item.quantity += change;
        if (item.quantity <= 0) {
            removeFromCart(productId);
        } else if (item.quantity > product.stock) {
            item.quantity = product.stock;
            showToast('স্টক সীমিত', 'warning');
        } else {
            updateCart();
            await saveCartToFirebase();
        }
    }
}

// Remove from Cart
async function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    updateCart();
    await saveCartToFirebase();
    showToast('পণ্যটি কার্ট থেকে সরানো হয়েছে', 'info');
}

// Remove from Wishlist
async function removeFromWishlist(productId) {
    wishlist = wishlist.filter(item => item.id !== productId);
    updateWishlist();
    updateWishlistButton(productId);
    await saveWishlistToFirebase();
    showToast('পণ্যটি পছন্দের তালিকা থেকে সরানো হয়েছে', 'info');
}

// Update Wishlist Button
function updateWishlistButton(productId) {
    const btn = document.getElementById(`wishlist-btn-${productId}`);
    if (btn) {
        const isInWishlist = wishlist.some(item => item.id === productId);
        btn.classList.toggle('active', isInWishlist);
        btn.innerHTML = `<i class="${isInWishlist ? 'fas' : 'far'} fa-heart"></i>`;
    }
}

// Toggle Cart Sidebar
function toggleCart() {
    const cartSidebar = document.getElementById('cartSidebar');
    const overlay = document.getElementById('overlay');
    cartSidebar.classList.toggle('active');
    overlay.classList.toggle('active');
}

// Toggle Wishlist Sidebar
function toggleWishlist() {
    const wishlistSidebar = document.getElementById('wishlistSidebar');
    const overlay = document.getElementById('overlay');
    wishlistSidebar.classList.toggle('active');
    overlay.classList.toggle('active');
}

// Close All Sidebars
function closeAllSidebars() {
    document.getElementById('cartSidebar').classList.remove('active');
    document.getElementById('wishlistSidebar').classList.remove('active');
    document.getElementById('authModal').classList.remove('active');
    document.getElementById('overlay').classList.remove('active');
}

// Save Cart to Firebase
async function saveCartToFirebase() {
    if (currentUser) {
        try {
            await db.collection('users').doc(currentUser.uid).update({
                cart: cart
            });
        } catch (error) {
            console.error('Error saving cart:', error);
        }
    }
}

// Save Wishlist to Firebase
async function saveWishlistToFirebase() {
    if (currentUser) {
        try {
            await db.collection('users').doc(currentUser.uid).update({
                wishlist: wishlist
            });
        } catch (error) {
            console.error('Error saving wishlist:', error);
        }
    }
}

// Load User Cart from Firebase
async function loadUserCart() {
    if (currentUser) {
        try {
            const doc = await db.collection('users').doc(currentUser.uid).get();
            if (doc.exists && doc.data().cart) {
                cart = doc.data().cart;
                updateCart();
            }
        } catch (error) {
            console.error('Error loading cart:', error);
        }
    }
}

// Load User Wishlist from Firebase
async function loadUserWishlist() {
    if (currentUser) {
        try {
            const doc = await db.collection('users').doc(currentUser.uid).get();
            if (doc.exists && doc.data().wishlist) {
                wishlist = doc.data().wishlist;
                updateWishlist();
                // Update all wishlist buttons
                wishlist.forEach(item => {
                    updateWishlistButton(item.id);
                });
            }
        } catch (error) {
            console.error('Error loading wishlist:', error);
        }
    }
}

// Local Storage Functions (for non-logged in users)
function saveCartToStorage() {
    if (!currentUser) {
        localStorage.setItem('cart', JSON.stringify(cart));
    }
}

function loadCartFromStorage() {
    if (!currentUser) {
        const savedCart = localStorage.getItem('cart');
        if (savedCart) {
            cart = JSON.parse(savedCart);
            updateCart();
        }
    }
}

function saveWishlistToStorage() {
    if (!currentUser) {
        localStorage.setItem('wishlist', JSON.stringify(wishlist));
    }
}

function loadWishlistFromStorage() {
    if (!currentUser) {
        const savedWishlist = localStorage.getItem('wishlist');
        if (savedWishlist) {
            wishlist = JSON.parse(savedWishlist);
            updateWishlist();
        }
    }
}

// Search Products
function searchProducts() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    currentProducts = products.filter(product => 
        product.name.toLowerCase().includes(searchTerm) ||
        product.description?.toLowerCase().includes(searchTerm) ||
        product.category.toLowerCase().includes(searchTerm)
    );
    displayProducts(currentProducts);
}

// Sort Products
function sortProducts(sortBy) {
    switch(sortBy) {
        case 'price-low':
            currentProducts.sort((a, b) => a.price - b.price);
            break;
        case 'price-high':
            currentProducts.sort((a, b) => b.price - a.price);
            break;
        case 'name':
            currentProducts.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'rating':
            currentProducts.sort((a, b) => (b.rating || 0) - (a.rating || 0));
            break;
        default:
            currentProducts = [...products];
    }
    displayProducts(currentProducts);
}

// Filter by Category
function filterByCategory(category) {
    if (category === 'all') {
        currentProducts = [...products];
    } else {
        currentProducts = products.filter(p => p.category === category);
    }
    displayProducts(currentProducts);
    
    // Update filter select
    const filterSelect = document.querySelector('.filter-select');
    if (filterSelect) {
        filterSelect.value = category;
    }
    
    // Scroll to products section
    document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
}

// Checkout
async function checkout() {
    if (!currentUser) {
        showToast('চেকআউট করতে লগইন করুন', 'warning');
        openAuthModal();
        return;
    }
    
    if (cart.length === 0) {
        showToast('কার্টটি খালি', 'warning');
        return;
    }
    
    try {
        // Create order
        const order = {
            userId: currentUser.uid,
            customerName: currentUser.displayName || 'Unknown',
            customerEmail: currentUser.email,
            items: cart.map(item => ({
                id: item.id,
                name: item.name,
                price: item.price,
                quantity: item.quantity
            })),
            total: cart.reduce((sum, item) => sum + (item.price * item.quantity), 0),
            status: 'pending',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        const orderRef = await db.collection('orders').add(order);
        
        // Update product stock
        for (const item of cart) {
            const productRef = db.collection('products').doc(item.id);
            const productDoc = await productRef.get();
            if (productDoc.exists) {
                const currentStock = productDoc.data().stock || 0;
                await productRef.update({
                    stock: currentStock - item.quantity
                });
            }
        }
        
        // Clear cart
        cart = [];
        updateCart();
        await saveCartToFirebase();
        
        showToast('অর্ডার সফলভাবে সম্পন্ন হয়েছে! অর্ডার ID: ' + orderRef.id, 'success');
        toggleCart();
        
        // Analytics
        analytics.logEvent('purchase', {
            transaction_id: orderRef.id,
            value: order.total,
            currency: 'BDT'
        });
        
    } catch (error) {
        console.error('Checkout error:', error);
        showToast('চেকআউট ব্যর্থ: ' + error.message, 'error');
    }
}

// Subscribe Newsletter
async function subscribeNewsletter(event) {
    event.preventDefault();
    const email = event.target.querySelector('input[type="email"]').value;
    
    try {
        await db.collection('newsletter').add({
            email: email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast('নিউজলেটারে সাবস্ক্রাইব সফল হয়েছে!', 'success');
        event.target.reset();
    } catch (error) {
        showToast('সাবস্ক্রাইপশন ব্যর্থ: ' + error.message, 'error');
    }
}

// Add all wishlist to cart
function addAllWishlistToCart() {
    let addedCount = 0;
    let skippedCount = 0;
    
    wishlist.forEach(item => {
        if (item.stock && item.stock > 0) {
            addToCart(item.id);
            addedCount++;
        } else {
            skippedCount++;
        }
    });
    
    if (addedCount > 0) {
        showToast(`${addedCount}টি পণ্য কার্টে যোগ করা হয়েছে!`, 'success');
    }
    
    if (skippedCount > 0) {
        showToast(`${skippedCount}টি পণ্য স্টক নেই`, 'warning');
    }
    
    if (addedCount === 0 && skippedCount === 0) {
        showToast('পছন্দের তালিকা খালি', 'info');
    }
}

// Helper Functions
function getCategoryName(category) {
    const names = {
        'fashion': 'ফ্যাশন',
        'electronics': 'ইলেকট্রনিক্স',
        'home': 'হোম',
        'beauty': 'বিউটি',
        'sports': 'স্পোর্টস'
    };
    return names[category] || category;
}

function generateStars(rating) {
    let stars = '';
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    
    for (let i = 0; i < fullStars; i++) {
        stars += '<i class="fas fa-star star"></i>';
    }
    
    if (hasHalfStar) {
        stars += '<i class="fas fa-star-half-alt star"></i>';
    }
    
    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
        stars += '<i class="far fa-star star"></i>';
    }
    
    return stars;
}

// Toast Notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    // Set icon based on type
    let icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    else if (type === 'warning') icon = 'fa-exclamation-triangle';
    else if (type === 'info') icon = 'fa-info-circle';
    
    toast.innerHTML = `<i class="fas ${icon}"></i> <span id="toastMessage">${message}</span>`;
    toast.style.background = type === 'success' ? 'var(--success)' : 
                             type === 'error' ? 'var(--danger)' : 
                             type === 'warning' ? 'var(--warning)' : 
                             'var(--primary)';
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Mobile Menu Toggle
function toggleMobileMenu() {
    const navMenu = document.getElementById('navMenu');
    navMenu.classList.toggle('active');
}

// Initialize Animations
function initializeAnimations() {
    // Smooth scroll for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    // Add scroll animations
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);
    
    // Observe elements for animation
    document.querySelectorAll('.category-card, .feature-card, .product-card').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
        observer.observe(el);
    });
}

// Search on Enter key
document.getElementById('searchInput').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        searchProducts();
    }
});

// Close mobile menu when clicking outside
document.addEventListener('click', function(e) {
    const navMenu = document.getElementById('navMenu');
    const mobileToggle = document.querySelector('.mobile-menu-toggle');
    
    if (!navMenu.contains(e.target) && !mobileToggle.contains(e.target)) {
        navMenu.classList.remove('active');
    }
});