(function () {
  "use strict";
  const STORAGE_KEY = "shelfie.inventory.v1";
  const seedProducts = [
    { id: "p1", name: "Basmati rice", category: "Grains", quantity: 18, unit: "Kg", reorderLevel: 8, price: 145 },
    { id: "p2", name: "Toor dal", category: "Pulses", quantity: 6, unit: "Kg", reorderLevel: 8, price: 165 },
    { id: "p3", name: "Sunflower oil", category: "Cooking oil", quantity: 4, unit: "Litre", reorderLevel: 5, price: 138 },
    { id: "p4", name: "Full cream milk", category: "Dairy", quantity: 0, unit: "Litre", reorderLevel: 6, price: 32 },
    { id: "p5", name: "Wheat flour", category: "Grains", quantity: 21, unit: "Kg", reorderLevel: 10, price: 42 },
    { id: "p6", name: "Jaggery", category: "Pulses", quantity: 9, unit: "Kg", reorderLevel: 4, price: 68 },
    { id: "p7", name: "Masala chai", category: "Beverages", quantity: 15, unit: "Packet", reorderLevel: 5, price: 85 },
    { id: "p8", name: "Salt", category: "Grains", quantity: 32, unit: "Packet", reorderLevel: 10, price: 22 },
    { id: "p9", name: "Bath soap", category: "Household", quantity: 11, unit: "Piece", reorderLevel: 6, price: 38 },
    { id: "p10", name: "Potato chips", category: "Snacks", quantity: 5, unit: "Packet", reorderLevel: 8, price: 20 }
  ];
  const seedMovements = [
    { id: "m1", productId: "p3", productName: "Sunflower oil", previousQuantity: 8, updatedQuantity: 4, movementType: "Stock reduced", reason: "Shelf count", createdAt: "2026-12-07T08:35:00.000Z" },
    { id: "m2", productId: "p2", productName: "Toor dal", previousQuantity: 11, updatedQuantity: 6, movementType: "Sale", reason: "Sale", createdAt: "2026-12-07T07:50:00.000Z" },
    { id: "m3", productId: "p5", productName: "Wheat flour", previousQuantity: 16, updatedQuantity: 21, movementType: "Stock added", reason: "Morning delivery", createdAt: "2026-12-07T06:30:00.000Z" }
  ];
  let state = loadState();
  let sortKey = "name";
  let sortDirection = 1;
  let toastTimer;
  const byId = (id) => document.getElementById(id);
  const numberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  const moneyFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

  function loadState() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (stored && Array.isArray(stored.products) && Array.isArray(stored.movements)) return stored;
    } catch (error) {}
    return { products: seedProducts.map((item) => ({ ...item })), movements: seedMovements.map((item) => ({ ...item })) };
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
    catch (error) { toast("Could not save here. Check your browser storage settings."); return false; }
  }
  function makeId(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return prefix + window.crypto.randomUUID();
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character]));
  }
  function stockStatus(product) {
    if (Number(product.quantity) <= 0) return "out";
    if (Number(product.quantity) <= Number(product.reorderLevel)) return "low";
    return "healthy";
  }
  function statusLabel(status) { return status === "out" ? "Out of stock" : status === "low" ? "Running low" : "In stock"; }
  function initials(name) { return String(name || "?").trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join("").toUpperCase(); }
  function formatDate(value, options) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Just now";
    return new Intl.DateTimeFormat("en-IN", options || { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(date);
  }
  function changeAmount(movement) {
    const delta = Number(movement.updatedQuantity) - Number(movement.previousQuantity);
    return { delta, label: (delta > 0 ? "+" : "") + numberFormat.format(delta) };
  }
  function render() { renderDate(); renderSummary(); renderAlerts(); renderRecent(); renderInventory(); renderHistory(); }
  function renderDate() {
    byId("dateStamp").textContent = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  }
  function renderSummary() {
    const products = state.products;
    const low = products.filter((product) => stockStatus(product) === "low");
    const out = products.filter((product) => stockStatus(product) === "out");
    byId("metricProducts").textContent = numberFormat.format(products.length);
    byId("metricUnits").textContent = numberFormat.format(products.reduce((sum, product) => sum + Number(product.quantity || 0), 0));
    byId("metricLow").textContent = numberFormat.format(low.length);
    byId("metricOut").textContent = numberFormat.format(out.length);
    byId("navProductCount").textContent = numberFormat.format(products.length);
  }
  function renderAlerts() {
    const alerts = state.products.filter((product) => stockStatus(product) !== "healthy").sort((a, b) => {
      const urgency = (product) => stockStatus(product) === "out" ? -1 : 0;
      return urgency(a) - urgency(b) || Number(a.quantity) - Number(b.quantity);
    }).slice(0, 5);
    const list = byId("alertList");
    if (!alerts.length) { list.innerHTML = '<div class="empty-inline">All shelves look healthy. Nice work keeping stock in check.</div>'; return; }
    list.innerHTML = alerts.map((product) => {
      const status = stockStatus(product);
      return '<div class="alert-row ' + (status === "out" ? "out" : "") + '"><span class="product-dot" aria-hidden="true">' + escapeHtml(initials(product.name)) + '</span><span class="alert-product"><strong>' + escapeHtml(product.name) + '</strong><small>' + escapeHtml(product.category) + ' · ' + escapeHtml(statusLabel(status)) + '</small></span><span class="stock-amount ' + status + '">' + numberFormat.format(product.quantity) + ' ' + escapeHtml(product.unit) + '</span><button class="mini-action" type="button" data-action="adjust" data-id="' + escapeHtml(product.id) + '">Restock</button></div>';
    }).join("");
  }
  function renderRecent() {
    const items = [...state.movements].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 4);
    const list = byId("recentList");
    if (!items.length) { list.innerHTML = '<div class="empty-inline">Your stock updates will show up here.</div>'; return; }
    list.innerHTML = items.map((movement) => {
      const change = changeAmount(movement);
      const down = change.delta < 0;
      return '<div class="recent-row"><span class="movement-icon ' + (down ? "down" : "") + '" aria-hidden="true">' + (down ? "−" : "+") + '</span><span><strong class="movement-name">' + escapeHtml(movement.productName) + '</strong><small class="movement-meta">' + escapeHtml(movement.movementType) + ' · ' + escapeHtml(formatDate(movement.createdAt)) + '</small></span><span class="movement-change ' + (down ? "negative" : "positive") + '">' + escapeHtml(change.label) + '</span></div>';
    }).join("");
  }
  function renderInventory() {
    const search = byId("searchInput").value.trim().toLocaleLowerCase();
    const category = byId("categoryFilter").value;
    const status = byId("statusFilter").value;
    const categories = [...new Set(state.products.map((product) => product.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const categoryFilter = byId("categoryFilter");
    const previousCategory = categoryFilter.value;
    categoryFilter.innerHTML = '<option value="">All categories</option>' + categories.map((item) => '<option value="' + escapeHtml(item) + '">' + escapeHtml(item) + '</option>').join("");
    if (categories.includes(previousCategory)) categoryFilter.value = previousCategory;
    const filtered = state.products.filter((product) => {
      const matchesSearch = !search || (product.name + " " + product.category).toLocaleLowerCase().includes(search);
      return matchesSearch && (!category || product.category === category) && (!status || stockStatus(product) === status);
    }).sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (sortKey === "name" || sortKey === "category") return String(av).localeCompare(String(bv)) * sortDirection;
      return (Number(av) - Number(bv)) * sortDirection;
    });
    byId("resultCount").textContent = filtered.length + (filtered.length === 1 ? " product" : " products");
    byId("emptyInventory").hidden = filtered.length > 0;
    byId("emptyTitle").textContent = state.products.length ? "No matching products" : "No products yet";
    byId("emptyMessage").textContent = state.products.length ? "Try a different search or clear a filter." : "Add your first product to start keeping count.";
    byId("emptyInventory").querySelector("button").textContent = state.products.length ? "Add a product" : "Add your first product";
    byId("productRows").innerHTML = filtered.map((product) => {
      const statusNow = stockStatus(product);
      return '<tr><td><div class="product-cell"><span class="product-dot" aria-hidden="true">' + escapeHtml(initials(product.name)) + '</span><strong>' + escapeHtml(product.name) + '</strong></div></td><td class="category-text">' + escapeHtml(product.category) + '</td><td class="quantity-cell">' + numberFormat.format(product.quantity) + '<span class="unit-text">' + escapeHtml(product.unit) + '</span></td><td>' + numberFormat.format(product.reorderLevel) + ' <span class="unit-text">' + escapeHtml(product.unit) + '</span></td><td class="price-cell">' + escapeHtml(moneyFormat.format(Number(product.price) || 0)) + '</td><td><span class="status-pill status-' + statusNow + '">' + escapeHtml(statusLabel(statusNow)) + '</span></td><td><div class="row-actions"><button class="row-action" type="button" data-action="adjust" data-id="' + escapeHtml(product.id) + '">Adjust</button><button class="row-action" type="button" data-action="edit" data-id="' + escapeHtml(product.id) + '">Edit</button><button class="row-action delete" type="button" data-action="delete" data-id="' + escapeHtml(product.id) + '" aria-label="Delete ' + escapeHtml(product.name) + '">×</button></div></td></tr>';
    }).join("");
  }
  function renderHistory() {
    const items = [...state.movements].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    byId("emptyHistory").hidden = items.length > 0;
    byId("historyList").innerHTML = items.map((movement) => {
      const change = changeAmount(movement);
      return '<div class="history-row"><div class="history-product"><span class="product-dot" aria-hidden="true">' + escapeHtml(initials(movement.productName)) + '</span><strong>' + escapeHtml(movement.productName) + '</strong></div><div class="history-delta"><strong>' + escapeHtml(change.label) + '</strong> <span>' + numberFormat.format(movement.previousQuantity) + ' → ' + numberFormat.format(movement.updatedQuantity) + '</span></div><div class="history-reason">' + escapeHtml(movement.reason || movement.movementType) + '</div><div class="history-time">' + escapeHtml(formatDate(movement.createdAt, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })) + '</div></div>';
    }).join("");
  }
  function setView(viewName) {
    document.querySelectorAll(".view").forEach((view) => {
      const active = view.id === "view-" + viewName;
      view.hidden = !active;
      view.classList.toggle("active", active);
    });
    document.querySelectorAll("[data-view]").forEach((button) => button.classList.toggle("active", button.dataset.view === viewName));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function toast(message) {
    const region = byId("toastRegion");
    region.innerHTML = "";
    const item = document.createElement("div");
    item.className = "toast"; item.textContent = message; region.appendChild(item);
    window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => item.remove(), 3000);
  }
  function openProductDialog(product) {
    byId("productForm").reset();
    byId("editingProductId").value = product ? product.id : "";
    byId("productDialogTitle").textContent = product ? "Edit product" : "Add a product";
    byId("saveProductButton").textContent = product ? "Save changes" : "Add product";
    byId("productName").value = product ? product.name : "";
    byId("productCategory").value = product ? product.category : "";
    byId("productUnit").value = product ? product.unit : "Piece";
    byId("productQuantity").value = product ? product.quantity : 0;
    byId("productReorder").value = product ? product.reorderLevel : 5;
    byId("productPrice").value = product ? product.price : 0;
    byId("initialStockWrap").hidden = Boolean(product);
    byId("editStockNote").hidden = !product;
    byId("productDialog").showModal(); byId("productName").focus();
  }
  function saveMovement(product, previousQuantity, updatedQuantity, movementType, reason) {
    state.movements.unshift({ id: makeId("m"), productId: product.id, productName: product.name, previousQuantity: Number(previousQuantity), updatedQuantity: Number(updatedQuantity), movementType, reason: reason || movementType, createdAt: new Date().toISOString() });
  }
  function openAdjustDialog(product) {
    const options = [...state.products].sort((a, b) => a.name.localeCompare(b.name));
    const select = byId("adjustProduct");
    select.innerHTML = options.map((item) => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.name) + ' · ' + numberFormat.format(item.quantity) + ' ' + escapeHtml(item.unit) + '</option>').join("");
    if (!options.length) { toast("Add a product before updating stock."); return; }
    byId("adjustForm").reset();
    select.value = product ? product.id : options[0].id;
    byId("adjustType").value = "add"; byId("adjustAmount").value = ""; byId("adjustReason").value = "";
    updateCurrentStock(); byId("adjustDialog").showModal(); byId("adjustAmount").focus();
  }
  function updateCurrentStock() {
    const product = state.products.find((item) => item.id === byId("adjustProduct").value);
    byId("currentStock").textContent = product ? "Current count: " + numberFormat.format(product.quantity) + " " + product.unit : "";
    const type = byId("adjustType").value;
    byId("adjustAmountLabel").firstChild.textContent = type === "set" ? "New quantity" : "Quantity";
    byId("adjustAmount").min = type === "set" ? "0" : "0.01";
  }
  function openSaleDialog() {
    const available = [...state.products].filter((product) => Number(product.quantity) > 0).sort((a, b) => a.name.localeCompare(b.name));
    if (!available.length) { toast("There’s no stock available to record a sale."); return; }
    byId("saleProduct").innerHTML = available.map((item) => '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.name) + '</option>').join("");
    byId("saleForm").reset(); byId("saleProduct").value = available[0].id; byId("saleQuantity").value = "";
    updateSaleAvailable(); byId("saleDialog").showModal(); byId("saleQuantity").focus();
  }
  function updateSaleAvailable() {
    const product = state.products.find((item) => item.id === byId("saleProduct").value);
    byId("saleAvailable").textContent = product ? numberFormat.format(product.quantity) + " " + product.unit : "—";
    byId("saleQuantity").max = product ? String(product.quantity) : "";
  }
  function handleProductSubmit(event) {
    event.preventDefault();
    const id = byId("editingProductId").value;
    const existing = id ? state.products.find((item) => item.id === id) : null;
    const name = byId("productName").value.trim(), category = byId("productCategory").value.trim(), unit = byId("productUnit").value;
    const reorderLevel = Number(byId("productReorder").value), price = Number(byId("productPrice").value);
    const quantity = existing ? Number(existing.quantity) : Number(byId("productQuantity").value);
    if (!name || !category || [quantity, reorderLevel, price].some((value) => !Number.isFinite(value) || value < 0)) { toast("Check the product details and quantities."); return; }
    if (state.products.some((item) => item.id !== id && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { toast("A product with that name is already in your inventory."); return; }
    if (existing) {
      Object.assign(existing, { name, category, unit, reorderLevel, price });
      toast("Product details saved.");
    } else {
      const product = { id: makeId("p"), name, category, unit, quantity, reorderLevel, price };
      state.products.push(product);
      if (quantity > 0) saveMovement(product, 0, quantity, "Opening stock", "Starting quantity");
      toast("Product added to your inventory.");
    }
    saveState(); byId("productDialog").close(); render();
  }
  function handleAdjustSubmit(event) {
    event.preventDefault();
    const product = state.products.find((item) => item.id === byId("adjustProduct").value);
    const type = byId("adjustType").value, amount = Number(byId("adjustAmount").value);
    if (!product || !Number.isFinite(amount) || amount < 0 || (type !== "set" && amount === 0)) { toast("Enter a valid stock quantity."); return; }
    const previous = Number(product.quantity), next = type === "add" ? previous + amount : type === "reduce" ? previous - amount : amount;
    if (next < 0) { toast("That’s more than the available stock. Check the quantity."); return; }
    if (next === previous) { toast("The new count is the same as the current count."); return; }
    product.quantity = next;
    const movementType = type === "add" ? "Stock added" : type === "reduce" ? "Stock reduced" : "Count corrected";
    saveMovement(product, previous, next, movementType, byId("adjustReason").value.trim() || movementType);
    saveState(); byId("adjustDialog").close(); render(); toast("Stock updated.");
  }
  function handleSaleSubmit(event) {
    event.preventDefault();
    const product = state.products.find((item) => item.id === byId("saleProduct").value), quantity = Number(byId("saleQuantity").value);
    if (!product || !Number.isFinite(quantity) || quantity <= 0) { toast("Enter a valid quantity sold."); return; }
    if (quantity > Number(product.quantity)) { toast("Only " + numberFormat.format(product.quantity) + " " + product.unit + " available. Check the sale quantity."); return; }
    const previous = Number(product.quantity); product.quantity = previous - quantity;
    saveMovement(product, previous, product.quantity, "Sale", byId("saleNote").value.trim() || "Sale");
    saveState(); byId("saleDialog").close(); render(); toast("Sale recorded. Stock is up to date.");
  }
  function handleProductAction(event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const product = state.products.find((item) => item.id === button.dataset.id);
    if (!product) return;
    if (button.dataset.action === "edit") openProductDialog(product);
    if (button.dataset.action === "adjust") openAdjustDialog(product);
    if (button.dataset.action === "delete") {
      if (!window.confirm("Delete " + product.name + " from your inventory? Its past stock changes will stay in history.")) return;
      state.products = state.products.filter((item) => item.id !== product.id);
      saveState(); render(); toast("Product deleted.");
    }
  }
  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  document.querySelectorAll("[data-navigate]").forEach((button) => button.addEventListener("click", (event) => { event.preventDefault(); setView(button.dataset.navigate); }));
  document.querySelectorAll("[data-open-product]").forEach((button) => button.addEventListener("click", () => openProductDialog()));
  document.querySelectorAll("[data-open-sale]").forEach((button) => button.addEventListener("click", openSaleDialog));
  document.querySelectorAll("[data-open-adjust]").forEach((button) => button.addEventListener("click", () => openAdjustDialog()));
  document.querySelectorAll(".close-dialog").forEach((button) => button.addEventListener("click", () => button.closest("dialog").close()));
  document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));
  byId("productForm").addEventListener("submit", handleProductSubmit);
  byId("adjustForm").addEventListener("submit", handleAdjustSubmit);
  byId("saleForm").addEventListener("submit", handleSaleSubmit);
  byId("searchInput").addEventListener("input", renderInventory);
  byId("categoryFilter").addEventListener("change", renderInventory);
  byId("statusFilter").addEventListener("change", renderInventory);
  byId("productRows").addEventListener("click", handleProductAction);
  byId("alertList").addEventListener("click", handleProductAction);
  byId("adjustProduct").addEventListener("change", updateCurrentStock);
  byId("adjustType").addEventListener("change", updateCurrentStock);
  byId("saleProduct").addEventListener("change", updateSaleAvailable);
  document.querySelectorAll("[data-sort]").forEach((button) => button.addEventListener("click", () => {
    if (sortKey === button.dataset.sort) sortDirection *= -1; else { sortKey = button.dataset.sort; sortDirection = 1; }
    document.querySelectorAll("[data-sort]").forEach((item) => { item.querySelector(".sort-mark").textContent = item === button ? (sortDirection === 1 ? "↑" : "↓") : "↕"; });
    renderInventory();
  }));
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setView("inventory"); byId("searchInput").focus(); }
    if (event.key === "Escape") document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  });
  render();
})();

