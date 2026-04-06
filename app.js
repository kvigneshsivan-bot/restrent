const DEFAULT_MENU = [
  { id: 1, name: "Idly", price: 35, image: buildOpenFoodImage("idli south indian breakfast", 11) },
  { id: 2, name: "Puttu", price: 45, image: buildOpenFoodImage("puttu kerala breakfast", 12) },
  { id: 3, name: "Poori", price: 50, image: buildOpenFoodImage("poori bhaji indian food", 13) },
  { id: 4, name: "Coffee", price: 25, image: buildOpenFoodImage("filter coffee south indian", 14) },
  { id: 5, name: "Dosai", price: 60, image: buildOpenFoodImage("dosa masala dosa", 15) },
  { id: 6, name: "Vada", price: 20, image: buildOpenFoodImage("medu vada", 16) },
  { id: 7, name: "Pazham Pori", price: 30, image: buildOpenFoodImage("banana fritters", 17) }
];

const state = {
  menu: loadLocal("menu", DEFAULT_MENU),
  cart: [],
  sales: loadLocal("sales", []),
  billNo: Date.now()
};

const refs = {
  menuGrid: document.getElementById("menuGrid"),
  billBody: document.getElementById("billBody"),
  subtotal: document.getElementById("subtotal"),
  grandTotal: document.getElementById("grandTotal"),
  payAmount: document.getElementById("payAmount"),
  printBillBtn: document.getElementById("printBillBtn"),
  clearCartBtn: document.getElementById("clearCartBtn"),
  payNowBtn: document.getElementById("payNowBtn"),
  qrDialog: document.getElementById("qrDialog"),
  qrImage: document.getElementById("qrImage"),
  completePaymentBtn: document.getElementById("completePaymentBtn"),
  closeQrBtn: document.getElementById("closeQrBtn"),
  billNoTag: document.getElementById("billNoTag"),
  billDateTag: document.getElementById("billDateTag"),
  menuForm: document.getElementById("menuForm"),
  editItemId: document.getElementById("editItemId"),
  itemName: document.getElementById("itemName"),
  itemPrice: document.getElementById("itemPrice"),
  itemImage: document.getElementById("itemImage"),
  saveItemBtn: document.getElementById("saveItemBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  menuTableBody: document.getElementById("menuTableBody"),
  reportMonth: document.getElementById("reportMonth"),
  reportYear: document.getElementById("reportYear"),
  reportBills: document.getElementById("reportBills"),
  reportRevenue: document.getElementById("reportRevenue"),
  reportTableBody: document.getElementById("reportTableBody")
};

init();

function init() {
  ensureMenuHasIds();
  writeMenu();
  setTodayBillMeta();
  setDefaultMonth();
  bindEvents();
  renderAll();
}

function bindEvents() {
  refs.clearCartBtn.addEventListener("click", clearCart);
  refs.payNowBtn.addEventListener("click", openQr);
  refs.completePaymentBtn.addEventListener("click", completePayment);
  refs.closeQrBtn.addEventListener("click", () => refs.qrDialog.close());
  refs.printBillBtn.addEventListener("click", printBill);
  refs.menuForm.addEventListener("submit", onMenuSubmit);
  refs.cancelEditBtn.addEventListener("click", resetMenuForm);
  refs.reportMonth.addEventListener("change", renderReport);
  refs.reportYear.addEventListener("change", renderReport);
}

function renderAll() {
  renderMenuCards();
  renderBill();
  renderMenuTable();
  renderReport();
}

function renderMenuCards() {
  refs.menuGrid.innerHTML = "";

  state.menu
    .sort((a, b) => a.id - b.id)
    .forEach((item) => {
      const card = document.createElement("button");
      card.className = "menu-card";
      card.type = "button";
      const image = document.createElement("img");
      image.className = "menu-thumb";
      image.src = safeImage(item.image, item.name, item.id);
      image.alt = `${item.name} photo`;
      image.addEventListener("error", () => {
        image.src = buildFallbackImage(item.name);
      });

      const copy = document.createElement("div");
      copy.className = "menu-copy";
      copy.innerHTML = `<h3>${escapeHtml(item.name)}</h3><p>Rs ${fmt(item.price)}</p>`;

      card.appendChild(image);
      card.appendChild(copy);
      card.addEventListener("click", () => addToCart(item.id));
      refs.menuGrid.appendChild(card);
    });
}

function renderBill() {
  refs.billBody.innerHTML = "";

  if (state.cart.length === 0) {
    refs.billBody.innerHTML = "<tr><td colspan='5'>Cart is empty</td></tr>";
  } else {
    state.cart.forEach((line) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${escapeHtml(line.name)}</td>
        <td>
          <button class="qty-btn" data-act="dec" data-id="${line.id}">-</button>
          ${line.qty}
          <button class="qty-btn" data-act="inc" data-id="${line.id}">+</button>
        </td>
        <td>Rs ${fmt(line.price)}</td>
        <td>Rs ${fmt(line.qty * line.price)}</td>
        <td><button class="action-btn delete" data-act="del" data-id="${line.id}">Remove</button></td>
      `;
      refs.billBody.appendChild(row);
    });
  }

  refs.billBody.querySelectorAll("button[data-act]").forEach((btn) => {
    btn.addEventListener("click", onBillAction);
  });

  const totals = calculateTotals();
  refs.subtotal.textContent = fmt(totals.subtotal);
  refs.grandTotal.textContent = fmt(totals.grand);
  refs.payAmount.textContent = fmt(totals.grand);
}

function onBillAction(e) {
  const itemId = Number(e.target.dataset.id);
  const action = e.target.dataset.act;

  if (action === "inc") {
    addToCart(itemId);
    return;
  }

  const idx = state.cart.findIndex((line) => line.id === itemId);
  if (idx === -1) return;

  if (action === "dec") {
    state.cart[idx].qty -= 1;
    if (state.cart[idx].qty <= 0) {
      state.cart.splice(idx, 1);
    }
  }

  if (action === "del") {
    state.cart.splice(idx, 1);
  }

  renderBill();
}

function addToCart(itemId) {
  const item = state.menu.find((entry) => entry.id === itemId);
  if (!item) return;

  const line = state.cart.find((entry) => entry.id === item.id);
  if (line) {
    line.qty += 1;
  } else {
    state.cart.push({ id: item.id, name: item.name, price: Number(item.price), qty: 1 });
  }

  renderBill();
}

function clearCart() {
  state.cart = [];
  renderBill();
}

function openQr() {
  const totals = calculateTotals();
  if (totals.grand <= 0) {
    alert("Add items to cart before payment.");
    return;
  }

  refs.qrImage.src = buildQrDataUrl(`PAY|BILL:${state.billNo}|AMT:${totals.grand.toFixed(2)}`);
  refs.qrDialog.showModal();
}

function completePayment() {
  const totals = calculateTotals();
  if (totals.grand <= 0) {
    alert("Cart is empty.");
    return;
  }

  const sale = {
    billNo: state.billNo,
    date: new Date().toISOString(),
    items: state.cart.map((line) => ({ ...line })),
    totals
  };

  state.sales.push(sale);
  writeSales();

  refs.qrDialog.close();
  alert(`Payment complete. Bill #${state.billNo} saved.`);

  state.billNo = Date.now();
  state.cart = [];
  setTodayBillMeta();
  renderBill();
  renderReport();
}

function onMenuSubmit(e) {
  e.preventDefault();

  const name = refs.itemName.value.trim();
  const price = Number(refs.itemPrice.value);
  const image = refs.itemImage.value.trim();

  if (!name || Number.isNaN(price) || price <= 0) {
    alert("Enter a valid item name and price.");
    return;
  }

  const editId = Number(refs.editItemId.value);

  if (editId) {
    const idx = state.menu.findIndex((item) => item.id === editId);
    if (idx !== -1) {
      state.menu[idx] = {
        ...state.menu[idx],
        name,
        price,
        image: image || buildOpenFoodImage(name, state.menu[idx].id)
      };
    }
  } else {
    const nextId = state.menu.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    state.menu.push({ id: nextId, name, price, image: image || buildOpenFoodImage(name, nextId) });
  }

  writeMenu();
  resetMenuForm();
  renderMenuCards();
  renderMenuTable();
}

function renderMenuTable() {
  refs.menuTableBody.innerHTML = "";

  state.menu
    .sort((a, b) => a.id - b.id)
    .forEach((item) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${item.id}</td>
        <td>${escapeHtml(item.name)}</td>
        <td><img class="menu-preview" src="${safeImage(item.image, item.name, item.id)}" alt="${escapeHtml(item.name)}" /></td>
        <td>Rs ${fmt(item.price)}</td>
        <td>
          <button class="action-btn" data-act="edit" data-id="${item.id}">Edit</button>
          <button class="action-btn delete" data-act="delete" data-id="${item.id}">Delete</button>
        </td>
      `;
      refs.menuTableBody.appendChild(row);
    });

  refs.menuTableBody.querySelectorAll("button[data-act]").forEach((btn) => {
    btn.addEventListener("click", onMenuAction);
  });

  refs.menuTableBody.querySelectorAll("img.menu-preview").forEach((img) => {
    img.addEventListener("error", () => {
      const row = img.closest("tr");
      const name = row?.children?.[1]?.textContent || "Food";
      img.src = buildFallbackImage(name);
    });
  });
}

function onMenuAction(e) {
  const id = Number(e.target.dataset.id);
  const action = e.target.dataset.act;
  const item = state.menu.find((entry) => entry.id === id);
  if (!item) return;

  if (action === "edit") {
    refs.editItemId.value = String(item.id);
    refs.itemName.value = item.name;
    refs.itemPrice.value = String(item.price);
    refs.itemImage.value = item.image || "";
    refs.saveItemBtn.textContent = "Update Item";
    return;
  }

  if (action === "delete") {
    const isInCart = state.cart.some((line) => line.id === id);
    if (isInCart) {
      alert("Cannot delete item currently in cart. Remove from cart first.");
      return;
    }

    state.menu = state.menu.filter((entry) => entry.id !== id);
    writeMenu();
    renderMenuCards();
    renderMenuTable();
  }
}

function resetMenuForm() {
  refs.menuForm.reset();
  refs.editItemId.value = "";
  refs.saveItemBtn.textContent = "Add Item";
}

function renderReport() {
  const month = `${refs.reportYear.value}-${refs.reportMonth.value}`;
  const rows = {};
  let bills = 0;
  let revenue = 0;

  state.sales.forEach((sale) => {
    const date = new Date(sale.date);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    if (monthKey !== month) return;

    const dayKey = date.toISOString().slice(0, 10);
    if (!rows[dayKey]) rows[dayKey] = { bills: 0, revenue: 0 };

    rows[dayKey].bills += 1;
    rows[dayKey].revenue += sale.totals.grand;
    bills += 1;
    revenue += sale.totals.grand;
  });

  refs.reportBills.textContent = String(bills);
  refs.reportRevenue.textContent = fmt(revenue);

  refs.reportTableBody.innerHTML = "";
  const sortedDays = Object.keys(rows).sort();
  if (sortedDays.length === 0) {
    refs.reportTableBody.innerHTML = "<tr><td colspan='3'>No sales for selected month</td></tr>";
    return;
  }

  sortedDays.forEach((day) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${day}</td>
      <td>${rows[day].bills}</td>
      <td>Rs ${fmt(rows[day].revenue)}</td>
    `;
    refs.reportTableBody.appendChild(row);
  });
}

function printBill() {
  const totals = calculateTotals();
  if (totals.grand <= 0) {
    alert("Cart is empty.");
    return;
  }

  const template = document.getElementById("printTemplate");
  const fragment = template.content.cloneNode(true);
  const table = fragment.querySelector("#printTable");

  table.innerHTML = "<tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>";
  state.cart.forEach((line) => {
    const row = document.createElement("tr");
    row.innerHTML = `<td>${escapeHtml(line.name)}</td><td>${line.qty}</td><td>${fmt(line.price)}</td><td>${fmt(line.qty * line.price)}</td>`;
    table.appendChild(row);
  });

  fragment.querySelector("#printBillNo").textContent = `Bill No: ${state.billNo}`;
  fragment.querySelector("#printDate").textContent = `Date: ${new Date().toLocaleString()}`;
  fragment.querySelector("#printSubtotal").textContent = `Subtotal: Rs ${fmt(totals.subtotal)}`;
  fragment.querySelector("#printTax").remove();
  fragment.querySelector("#printGrand").textContent = `Grand Total: Rs ${fmt(totals.grand)}`;

  const mount = document.createElement("div");
  mount.className = "print-area";
  mount.appendChild(fragment);
  document.body.appendChild(mount);

  window.print();
  mount.remove();
}

function calculateTotals() {
  const subtotal = state.cart.reduce((sum, line) => sum + line.qty * line.price, 0);
  const grand = subtotal;
  return { subtotal, grand };
}

function setTodayBillMeta() {
  refs.billNoTag.textContent = `Bill #${state.billNo}`;
  refs.billDateTag.textContent = new Date().toLocaleString();
}

function setDefaultMonth() {
  const now = new Date();
  const currentYear = now.getFullYear();
  refs.reportYear.innerHTML = "";

  for (let year = currentYear - 4; year <= currentYear + 1; year += 1) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    refs.reportYear.appendChild(option);
  }

  refs.reportYear.value = String(currentYear);
  refs.reportMonth.value = String(now.getMonth() + 1).padStart(2, "0");
}

function ensureMenuHasIds() {
  state.menu = state.menu.map((item, idx) => ({
    id: Number(item.id) || idx + 1,
    name: String(item.name),
    price: Number(item.price),
    image: normalizeImage(item.image, String(item.name), Number(item.id) || idx + 1)
  }));
}

function writeMenu() {
  localStorage.setItem("menu", JSON.stringify(state.menu));
}

function writeSales() {
  localStorage.setItem("sales", JSON.stringify(state.sales));
}

function loadLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return JSON.parse(raw);
  } catch (err) {
    return structuredClone(fallback);
  }
}

function fmt(num) {
  return Number(num).toFixed(2);
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildQrDataUrl(payload) {
  const encodedPayload = encodeURIComponent(payload);
  const svg = `
    <svg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'>
      <rect width='220' height='220' fill='white'/>
      <rect x='14' y='14' width='60' height='60' fill='black'/>
      <rect x='22' y='22' width='44' height='44' fill='white'/>
      <rect x='30' y='30' width='28' height='28' fill='black'/>
      <rect x='146' y='14' width='60' height='60' fill='black'/>
      <rect x='154' y='22' width='44' height='44' fill='white'/>
      <rect x='162' y='30' width='28' height='28' fill='black'/>
      <rect x='14' y='146' width='60' height='60' fill='black'/>
      <rect x='22' y='154' width='44' height='44' fill='white'/>
      <rect x='30' y='162' width='28' height='28' fill='black'/>
      <rect x='96' y='96' width='12' height='12' fill='black'/>
      <rect x='116' y='96' width='12' height='12' fill='black'/>
      <rect x='136' y='96' width='12' height='12' fill='black'/>
      <rect x='96' y='116' width='12' height='12' fill='black'/>
      <rect x='136' y='116' width='12' height='12' fill='black'/>
      <rect x='96' y='136' width='12' height='12' fill='black'/>
      <rect x='116' y='136' width='12' height='12' fill='black'/>
      <rect x='136' y='136' width='12' height='12' fill='black'/>
      <text x='110' y='205' text-anchor='middle' font-size='11' font-family='monospace' fill='black'>${encodedPayload}</text>
    </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function buildOpenFoodImage(foodName, seed) {
  const key = String(foodName).trim().toLowerCase();
  const curatedEntries = [
    { names: ["idly", "idli"], localPath: "images/idly.jpg", icon: "🍚" },
    { names: ["puttu"], localPath: "images/puttu.jpg", icon: "🥥" },
    { names: ["poori", "puri"], localPath: "images/poori.jpg", icon: "🫓" },
    { names: ["coffee", "filter coffee"], localPath: "images/coffee.jpg", icon: "☕" },
    { names: ["dosai", "dosa"], localPath: "images/dosai.jpg", icon: "🥞" },
    { names: ["vada", "medu vada"], localPath: "images/vada.jpg", icon: "🍩" },
    { names: ["pazham pori", "banana fritters"], localPath: "images/pazham-pori.jpg", icon: "🍌" }
  ];

  for (const entry of curatedEntries) {
    if (entry.names.some((name) => key.includes(name))) {
      if (entry.localPath) {
        return entry.localPath;
      }
      return buildFoodCardImage(foodName, entry.icon, seed);
    }
  }

  return buildFallbackImage(`${foodName} ${seed}`);
}

function safeImage(url, fallbackName, seed) {
  const value = typeof url === "string" ? url.trim() : "";
  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("images/") ||
    value.startsWith("data:image/")
  ) {
    return value;
  }

  return buildOpenFoodImage(fallbackName, seed);
}

function normalizeImage(url, fallbackName, seed) {
  const value = typeof url === "string" ? url.trim() : "";
  const forcedOpenImage = buildOpenFoodImage(fallbackName, seed);

  // Always prefer the built-in image so it works offline and avoids broken links.
  if (forcedOpenImage) return forcedOpenImage;

  if (!value) return buildOpenFoodImage(fallbackName, seed);

  // Migrate legacy random image provider links that may fail in some networks.
  if (value.includes("source.unsplash.com")) {
    return buildOpenFoodImage(fallbackName, seed);
  }

  return safeImage(value, fallbackName, seed);
}

function buildFallbackImage(label) {
  return buildFoodCardImage(label, "🍽️", 0);
}

function buildFoodCardImage(label, icon, seed) {
  const hue = (Number(seed) * 29) % 360;
  const svg = `
    <svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'>
      <defs>
        <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stop-color='hsl(${hue} 80% 90%)'/>
          <stop offset='100%' stop-color='hsl(${(hue + 40) % 360} 76% 84%)'/>
        </linearGradient>
      </defs>
      <rect width='400' height='300' rx='24' fill='url(#g)'/>
      <circle cx='330' cy='60' r='52' fill='rgba(255,255,255,0.28)'/>
      <circle cx='72' cy='246' r='44' fill='rgba(255,255,255,0.22)'/>
      <text x='200' y='168' text-anchor='middle' font-size='110'>${icon}</text>
    </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
