import './style.css';

const api = location.port === '5173' ? 'http://127.0.0.1:4101' : location.origin;
const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));
const money = value => new Intl.NumberFormat('en-PH', {style: 'currency', currency: 'PHP'}).format(value);
const stages = ['Order Placed', 'Preparing', 'Out for Delivery', 'Arriving Soon', 'Delivered'];
const actions = ['Start preparing', 'Send for delivery', 'Mark arriving soon', 'Complete delivery'];
let orders = [];
let selectedId = new URLSearchParams(location.search).get('order') || '';
let menu = [];
let requestId = crypto.randomUUID();
let polling = true;
let inFlight = false;
let controller;
let generation = 0;
let pollCount = 0;
let nextPoll = Date.now();
let lastSnapshot = '';
let mutationRevision = 0;
const updating = new Set();
let cart = {};
let submitting = false;
let category = 'All';
let search = '';
const photos = {
  classic: 'photo-1568901346375-23c9450c58cd',
  chicken: 'photo-1606755962773-d324e0a13086',
  fries: 'photo-1573080496219-bb080dd4f877',
  tea: 'photo-1556679343-c7306c1976bc',
  cookie: 'photo-1499636136210-6f4ee915583e',
  combo: 'photo-1561758033-d89a9ad46330'
};
const photo = id => 'https://images.unsplash.com/' + photos[id] + '?auto=format&fit=crop&w=900&q=85';
function showView(view) {
  document.querySelectorAll('[data-view]').forEach(panel => panel.hidden = panel.dataset.view !== view);
  document.querySelectorAll('[data-nav]').forEach(button => {
    button.classList.toggle('active', button.dataset.nav === view);
    button.setAttribute('aria-current', button.dataset.nav === view ? 'page' : 'false');
  });
}



$('#app').innerHTML = `
<header class="site-header">
  <a class="brand" href="/" aria-label="Dispatch Kitchen home"><span class="brand-mark">d.</span><span>dispatch<span class="brand-sub">KITCHEN & DELIVERY</span></span></a>
  <nav aria-label="Main navigation"><button class="active" data-nav="menu">Our menu</button><button data-nav="orders">My orders</button><button data-nav="kitchen">Kitchen desk</button></nav>
  <button class="bag-button" id="open-bag">Your bag <span id="bag-count">0</span></button>
</header>
<main>
<div data-view="menu">
  <section class="hero">
    <div class="hero-copy"><span class="eyebrow">GOOD FOOD. GOOD MOOD.</span><h1>Your cravings,<br>handled<span>.</span></h1><p>Smash burgers, golden fries, and the little<br class="desktop-break"> extras that make staying in taste better.</p><a class="primary hero-button" href="#menu-section">Find your favorite <span aria-hidden="true">↗</span></a><div class="hero-note"><span class="little-dot"></span> Made to order. Delivered to your door.</div></div>
    <div class="hero-image"><img src="${photo('classic')}" alt="Double cheeseburger with fresh lettuce and a toasted bun"><span class="hero-caption">THE CLASSIC SMASH <b>PHP 189</b></span></div>
  </section>
  <div class="order-layout">
    <section id="menu-section" class="menu-section">
      <div class="section-heading"><div><span class="eyebrow">FROM OUR KITCHEN</span><h2>What's sounding good?</h2></div><label class="search-box"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Find a favorite" aria-label="Search menu"></label></div>
      <div class="categories" aria-label="Menu categories">${['All', 'Burgers', 'Sides', 'Drinks', 'Dessert', 'Combos'].map(name => `<button data-category="${name}" class="${name === 'All' ? 'active' : ''}">${name === 'All' ? 'Full menu' : name}</button>`).join('')}</div>
      <div id="menu" class="menu-grid"><p class="empty">Getting the kitchen ready...</p></div>
      <div class="food-note"><span>Made with care.</span><p>Your comfort-food favorites, cooked when you order.</p></div>
    </section>
    <aside class="cart-panel" id="bag">
      <div class="cart-heading"><h2>Your bag</h2><span class="small-pill">DELIVERY</span></div>
      <div id="cart"></div>
      <div class="receipt-line"><span>Subtotal</span><span id="subtotal">PHP 0</span></div>
      <div class="receipt-line"><span>Delivery</span><span>Included</span></div>
      <div class="cart-total"><span>Total</span><strong id="total">PHP 0</strong></div>
      <form id="checkout"><h3>Where are we heading?</h3>
        <label for="customer">Your name</label><input id="customer" required maxlength="80" autocomplete="name" placeholder="e.g. Alex Santos">
        <label for="address">Delivery address</label><textarea id="address" required maxlength="240" autocomplete="street-address" placeholder="House no., street, barangay"></textarea>
        <label for="notes">A little note <span>(optional)</span></label><input id="notes" maxlength="400" placeholder="No onions, please">
        <div class="payment-method"><span aria-hidden="true">▣</span><div><strong>Cash on delivery</strong><small>Pay when your food arrives</small></div><span class="payment-check">✓</span></div>
        <button class="primary checkout-button" id="place" disabled>Place order <span aria-hidden="true">→</span></button>
        <p id="checkout-message" class="help" role="status"></p>
      </form>
    </aside>
  </div>
</div>
<section data-view="orders" hidden class="orders-page">
  <div class="page-heading"><span class="eyebrow">FROM OUR KITCHEN TO YOUR DOOR</span><h1>Your next good bite.</h1><p>Follow your order, from the first sizzle to the final doorstep.</p></div>
  <div class="tracking-layout"><section class="panel customer-view"><div class="section-heading"><h2>Delivery tracker</h2><span class="live-pill"><i></i> Auto-refresh</span></div><div id="tracking" class="empty">Your next favorite meal is waiting. Place an order from our menu.</div><p id="received" class="help">Waiting for an order.</p></section><aside class="panel"><span class="eyebrow">YOUR ORDERS</span><h2>Pick a delivery</h2><label for="customer-order-select">Order</label><select id="customer-order-select"></select><p class="help">Delivery progress is updated by the kitchen. This page checks for updates automatically.</p><button class="outline-button" data-nav="menu">Back to the menu ↗</button></aside></div>
</section>
<section data-view="kitchen" hidden>
  <div class="page-heading"><span class="eyebrow">STAFF WORKSPACE</span><h1>On the pass.</h1><p>Manage incoming tickets and keep every delivery moving.</p></div>
  <div class="kitchen-layout"><aside class="panel"><h2>Order tickets</h2><label for="order-select">Choose an order</label><select id="order-select"><option value="">Waiting for orders</option></select><p class="help">Move each ticket to its next stage when the kitchen or rider is ready.</p></aside><section class="panel kitchen-ticket"><div id="kitchen" class="empty">New orders will appear here.</div><p id="save-status" role="status"></p></section></div>
</section>
<details class="polling" id="polling-details"><summary><span class="live-pill"><i></i> AJAX polling</span><span id="poll-count">0 GET requests sent</span><span id="countdown">Connecting</span><span class="details-label">View activity +</span></summary>
  <div class="polling-body"><div class="section-heading"><div><h2>Behind your delivery updates</h2><p id="poll-status" role="status">Starting...</p></div><button class="outline-button" id="toggle">Pause polling</button></div>
  <p class="experiment">Pause polling, update an order in the Kitchen desk, then open My orders. Resume polling to watch the customer status catch up with the server.</p>
  <div class="evidence-grid"><div><h3>HTTP activity</h3><div id="logs" aria-label="HTTP activity"></div></div><div><h3>Latest response</h3><pre id="response">Waiting for a response...</pre></div></div></div>
</details>
<footer><a class="brand footer-brand" href="/">dispatch<span class="brand-dot">.</span></a><span>A little comfort, delivered.</span><span>Made fresh · Enjoy at home</span></footer>
</main>`;

function log(method, path, outcome, started) {
  const row = document.createElement('div');
  row.className = 'log';
  row.textContent = `${new Date().toLocaleTimeString()} | ${method} ${path} | ${outcome} | ${Math.round(performance.now() - started)} ms`;
  $('#logs').prepend(row);
  while ($('#logs').children.length > 12) $('#logs').lastChild.remove();
}

async function request(path, method = 'GET', data) {
  const started = performance.now();
  try {
    const response = await fetch(api + path, {
      method,
      headers: data ? {'Content-Type': 'application/json'} : {},
      body: data ? JSON.stringify(data) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(5000)
    });
    const value = await response.json();
    log(method, path, String(response.status), started);
    if (!response.ok) throw Error(value.error || `HTTP ${response.status}`);
    return value;
  } catch (error) {
    log(method, path, error.message, started);
    throw error;
  }
}

function renderKitchen() {
  const select = $('#order-select');
  select.innerHTML = orders.length ? orders.map(order =>
    `<option value="${escape(order.id)}">#${escape(order.number)} - ${escape(order.customer)}</option>`
  ).join('') : '<option value="">No orders yet</option>';
  select.value = selectedId;
  $('#customer-order-select').innerHTML = select.innerHTML;
  $('#customer-order-select').value = selectedId;
  const order = orders.find(order => order.id === selectedId);
  if (!order) {
    $('#kitchen').textContent = 'Place an order to begin.';
    return;
  }
  $('#kitchen').innerHTML = `<span class="eyebrow">ORDER #${escape(order.number)} · ${escape(order.customer)}</span><h3 class="status-text">${escape(order.status)}</h3>
    <p>${order.items.map(item => `${item.quantity} x ${escape(item.name)}`).join(', ')}<br>${money(order.total)}</p>
    ${order.stage < 4 ? `<button class="primary" id="advance" ${updating.has(order.id) ? 'disabled' : ''}>${actions[order.stage]}</button>` : '<p>Delivery complete.</p>'}`;
}

function clearCustomer() {
  lastSnapshot = '';
  $('#tracking').textContent = 'Waiting for this order from the next poll.';
  $('#received').textContent = 'Awaiting a polling response.';
  $('#response').textContent = 'Awaiting a polling response.';
}

function renderCustomer(order) {
  const signature = JSON.stringify(order || null);
  const changed = signature !== lastSnapshot;
  lastSnapshot = signature;
  $('#response').textContent = JSON.stringify(order || null, null, 2);
  if (changed) {
    const statusCopy = [
      'Your order is in. The kitchen will take it from here.',
      'A little sizzle, a little care. Your food is being prepared.',
      'Packed and on its way. Your next good bite is getting closer.',
      'Almost at your door. Get ready to dig in.',
      'Delivered with care. Enjoy every bite.'
    ];
    $('#tracking').innerHTML = order ? `<div class="tracking-status"><span class="order-number">ORDER #${escape(order.number)}</span><h3 class="status-text">${escape(order.status)}</h3><p>${statusCopy[order.stage]}</p></div>
      <ol class="timeline">${stages.map((stage, index) => `<li class="${index <= order.stage ? 'done' : ''}"><i>${index <= order.stage ? '✓' : index + 1}</i><span>${stage}</span></li>`).join('')}</ol>
      <div class="delivery-address"><span class="eyebrow">DELIVERING TO</span><strong>${escape(order.customer)}</strong><p>${escape(order.address)}</p></div>
      <div class="order-receipt">${order.items.map(item => `<div><span>${item.quantity} × ${escape(item.name)}</span><strong>${money(item.price * item.quantity)}</strong></div>`).join('')}<div class="receipt-total"><span>Total · Cash on delivery</span><strong>${money(order.total)}</strong></div></div>`
      : '<div class="empty"><h3>Something delicious awaits.</h3><p>Choose your favorites from the menu to start a delivery.</p><button class="primary" data-nav="menu">Explore the menu ↗</button></div>';

  }
  $('#received').textContent = `Last received at ${new Date().toLocaleTimeString()} via polling GET #${pollCount}`;
  return changed;
}

async function poll() {
  if (!polling || inFlight) return;
  inFlight = true;
  const run = generation;
  const revision = mutationRevision;
  controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const started = performance.now();
  const number = ++pollCount;
  $('#poll-count').textContent = `${number} GET requests sent`;
  $('#poll-status').textContent = `Poll #${number} - requesting /api/orders`;
  try {
    const response = await fetch(api + '/api/orders', {cache: 'no-store', signal: controller.signal});
    const snapshot = await response.json();
    if (!response.ok) throw Error(snapshot.error || `HTTP ${response.status}`);
    if (run !== generation) return;
    if (revision !== mutationRevision) {
      log('GET', '/api/orders', `${response.status} - superseded by a newer save, retrying next poll`, started);
      $('#poll-status').textContent = 'A newer save completed during this request. Waiting for next poll.';
      return;
    }
    orders = snapshot;
    if (!selectedId && orders.length) selectedId = orders[0].id;
    renderKitchen();
    const changed = renderCustomer(snapshot.find(order => order.id === selectedId));
    const outcome = changed ? 'customer view updated' : 'no change';
    $('#poll-status').textContent = `Poll #${number} - HTTP ${response.status} - ${outcome}`;
    log('GET', '/api/orders', `${response.status} - ${outcome}`, started);
  } catch (error) {
    log('GET', '/api/orders', run !== generation ? 'cancelled when polling paused' : `failed - ${error.message}`, started);
    if (run === generation) $('#poll-status').textContent = 'Request failed. Showing last received data. Retrying in 3 seconds.';
  } finally {
    clearTimeout(timeout);
    inFlight = false;
    nextPoll = Date.now() + 3000;
  }
}

$('#toggle').onclick = () => {
  polling = !polling;
  if (!polling) {
    generation++;
    controller?.abort();
    $('#poll-status').textContent = 'Paused. Customer data stays at the last received status.';
    $('#countdown').textContent = 'No automatic GET requests';
  } else {
    nextPoll = Date.now();
    $('#poll-status').textContent = 'Resuming polling...';
  }
  $('#toggle').textContent = polling ? 'Pause polling' : 'Resume polling';
  $('.customer-view .live-pill').textContent = polling ? 'Auto-refresh active' : 'Updates paused';
};
function selectOrder(event) {
  selectedId = event.target.value;
  renderKitchen();
  clearCustomer();
}
$('#order-select').onchange = selectOrder;
$('#customer-order-select').onchange = selectOrder;
$('#kitchen').onclick = async event => {
  if (!event.target.closest('#advance')) return;
  const order = orders.find(order => order.id === selectedId);
  if (!order || updating.has(order.id)) return;
  updating.add(order.id);
  renderKitchen();
  try {
    const updated = await request(`/api/orders/${order.id}/status`, 'PATCH', {stage: order.stage + 1, version: order.version});
    mutationRevision++;
    orders = orders.map(item => item.id === updated.id ? updated : item);
    $('#save-status').textContent = `Saved "${updated.status}". Customer receives it on the next successful poll.`;
  } catch (error) {
    $('#save-status').textContent = error.message;
  } finally {
    updating.delete(order.id);
    renderKitchen();
  }
};

function renderMenu() {
  const items = menu.filter(item => (category === 'All' || item.category === category) &&
    (item.name + ' ' + item.description).toLowerCase().includes(search));
  $('#menu').innerHTML = items.length ? items.map(item => `<article class="food-card">
    <div class="food-image"><img src="${photo(item.id)}" alt="${escape(item.name)}" loading="lazy"><span class="food-category">${escape(item.category)}</span></div>
    <div class="food-content"><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p><div class="food-bottom"><strong>${money(item.price)}</strong><button data-add="${item.id}" aria-label="Add ${escape(item.name)} to bag" ${submitting ? 'disabled' : ''}>+</button></div></div>
  </article>`).join('') : '<p class="empty">No dishes found. Try another search or category.</p>';
}
function renderCart() {
  const items = menu.filter(item => cart[item.id]);
  const total = items.reduce((sum, item) => sum + item.price * cart[item.id], 0);
  $('#cart').innerHTML = items.length ? items.map(item => `<div class="cart-item"><img src="${photo(item.id)}" alt=""><div><strong>${escape(item.name)}</strong><small>${money(item.price)}</small><div class="quantity"><button data-remove="${item.id}" aria-label="Remove one ${escape(item.name)}" ${submitting ? 'disabled' : ''}>−</button><span>${cart[item.id]}</span><button data-add="${item.id}" aria-label="Add one ${escape(item.name)}" ${submitting ? 'disabled' : ''}>+</button></div></div></div>`).join('') : '<div class="empty-cart"><span aria-hidden="true">＋</span><h3>Make room for good food.</h3><p>Your bag is waiting for something delicious.</p></div>';
  $('#bag-count').textContent = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);
  $('#subtotal').textContent = money(total);
  $('#total').textContent = money(total);
  $('#place').disabled = submitting || !items.length;
}
document.addEventListener('click', event => {
  const nav = event.target.closest('[data-nav]');
  if (nav) showView(nav.dataset.nav);
  const filter = event.target.closest('[data-category]');
  if (filter) {
    category = filter.dataset.category;
    document.querySelectorAll('[data-category]').forEach(button => button.classList.toggle('active', button === filter));
    renderMenu();
  }
  if (submitting) return;
  const add = event.target.closest('[data-add]');
  const remove = event.target.closest('[data-remove]');
  if (add) cart[add.dataset.add] = Math.min(20, (cart[add.dataset.add] || 0) + 1);
  if (remove) cart[remove.dataset.remove] = Math.max(0, (cart[remove.dataset.remove] || 0) - 1);
  if (add || remove) {
    requestId = crypto.randomUUID();
    renderCart();
  }
});
$('#search').oninput = event => {
  search = event.target.value.toLowerCase().trim();
  renderMenu();
};
$('#open-bag').onclick = () => {
  showView('menu');
  $('#bag').scrollIntoView({behavior: 'smooth', block: 'start'});
};
$('#checkout').oninput = () => { requestId = crypto.randomUUID(); };
$('#checkout').onsubmit = async event => {
  event.preventDefault();
  if ($('#place').disabled || submitting) return;
  submitting = true;
  renderCart();
  renderMenu();
  const inputs = [...document.querySelectorAll('#checkout input, #checkout textarea')];
  inputs.forEach(input => { input.disabled = true; });
  $('#checkout-message').textContent = 'Sending your order to the kitchen...';
  try {
    const order = await request('/api/orders', 'POST', {
      requestId, customer: $('#customer').value, address: $('#address').value, notes: $('#notes').value,
      items: Object.entries(cart).filter(([,quantity]) => quantity > 0).map(([id,quantity]) => ({id,quantity}))
    });
    mutationRevision++;
    orders = [order, ...orders.filter(item => item.id !== order.id)];
    selectedId = order.id;
    renderKitchen();
    clearCustomer();
    $('#save-status').textContent = `Order #${order.number} received. Ready for the kitchen.`;
    $('#checkout-message').textContent = `Order #${order.number} placed. Thank you!`;
    requestId = crypto.randomUUID();
    cart = {};
    showView('orders');
    window.scrollTo({top: 0, behavior: 'smooth'});
  } catch (error) {
    $('#checkout-message').textContent = error.message;
  } finally {
    submitting = false;
    inputs.forEach(input => { input.disabled = false; });
    renderCart();
    renderMenu();
  }
};
async function loadMenu() {
  try {
    menu = await request('/api/menu');
    renderMenu();
    renderCart();
  } catch (error) {
    $('#menu').textContent = 'Menu unavailable. Retrying in 3 seconds.';
    setTimeout(loadMenu, 3000);
  }
}
renderCart();
if (selectedId) showView('orders');
loadMenu();
poll();
setInterval(() => {
  if (!polling || inFlight) return;
  const remaining = Math.max(0, nextPoll - Date.now());
  $('#countdown').textContent = `Next GET in ${(remaining / 1000).toFixed(1)}s`;
  if (remaining === 0) poll();
}, 100);
