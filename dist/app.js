"use strict";

const iconPaths = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  heart:
    '<path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.3a5.5 5.5 0 0 0 0-7.8Z"/>',
  bag: '<path d="M5 7h14l1 14H4L5 7Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  northeast: '<path d="M5 19 19 5M5 5h14v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  clothing: '<path d="m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c0 4-8 4-8 0Z"/>',
  home: '<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/>',
  headphones:
    '<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h5v-7H4Zm16 0h1v7h-5v-7h4Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  truck:
    '<path d="M1 5h13v12H1V5Zm13 5h5l3 4v3h-8"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/>',
  return: '<path d="M8 7H4v-4M4 7a9 9 0 1 1-1 10"/><path d="M12 7v5l4 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  filter:
    '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="var(--paper)"/><circle cx="16" cy="17" r="2" fill="var(--paper)"/>',
  sparkle:
    '<path d="M12 2c0 7-3 10-10 10 7 0 10 3 10 10 0-7 3-10 10-10C15 12 12 9 12 2Z"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || iconPaths.arrow}</svg>`;
const money = (value) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
const esc = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const departments = [
  {
    id: "Clothing",
    label: "Clothing & accessories",
    short: "Clothing",
    sub: "Made for your everyday",
    icon: "clothing",
  },
  {
    id: "Home",
    label: "Home & living",
    short: "Home",
    sub: "Make yourself at home",
    icon: "home",
  },
  {
    id: "Tech",
    label: "Tech & audio",
    short: "Tech",
    sub: "A little more connected",
    icon: "headphones",
  },
  {
    id: "Everyday",
    label: "Everyday essentials",
    short: "Everyday",
    sub: "The little things, considered",
    icon: "sun",
  },
];
const products = [
  {
    id: "studio-headphones",
    name: "Studio wireless headphones",
    brand: "SOUND & VISION",
    category: "Tech",
    price: 89,
    image: "headphones",
    alt: "Black over-ear headphones against a light studio background",
    colors: [["Midnight", "#232422"]],
    badge: "A good find",
    new: 7,
    description:
      "Your own little world, wherever the day takes you. A comfortable over-ear silhouette with a clean, understated finish.",
    details:
      "Over-ear wireless headphone concept. Soft ear cushions, an adjustable headband, and a compact everyday shape. Specifications are illustrative; no technical performance claims are made.",
  },
  {
    id: "everyday-runner",
    name: "The everyday runner",
    brand: "OFF DUTY",
    category: "Clothing",
    price: 120,
    image: "sneaker",
    alt: "Red and white athletic sneaker photographed against red",
    colors: [["Red", "#b92f30"]],
    sizes: ["38", "39", "40", "41", "42", "43", "44"],
    badge: "Just landed",
    new: 10,
    description:
      "A little energy for wherever you’re headed. An easy athletic profile, expressive color, and a silhouette that works with the rest of your week.",
    details:
      "Lace-up athletic sneaker with a cushioned-looking sole and fabric upper. Shoe sizes shown are EU. Product photograph is illustrative; this concept does not represent a commercial offer.",
  },
  {
    id: "soft-light",
    name: "The bedside light",
    brand: "A ROOM OF YOUR OWN",
    category: "Home",
    price: 68,
    image: "lamp",
    alt: "Charcoal angled desk lamp against a soft white background",
    colors: [["Charcoal", "#626e70"]],
    badge: "Editors’ pick",
    new: 4,
    description:
      "A softer ending to the day. An uncomplicated little lamp that makes a quiet corner feel like your favorite corner.",
    details:
      "Table-light concept for an occasional table or bedside. Finish shown in the product photograph. Lighting specifications, dimensions, and certifications would be verified for a real catalogue.",
  },
  {
    id: "daily-pack",
    name: "The daily tote",
    brand: "GOING PLACES",
    category: "Everyday",
    price: 54,
    image: "backpack",
    alt: "Natural canvas everyday tote with long handles",
    colors: [["Sand", "#b9a58d"]],
    new: 5,
    description:
      "For the things that come with you. A simple, practical carry with a place for your daily essentials and a shape you’ll reach for again.",
    details:
      "Everyday tote concept. Textile body, long carry handles, and an uncomplicated profile. Capacity and material specifications are not specified in this UI prototype.",
  },
  {
    id: "weekend-hoodie",
    name: "Weekend cotton hoodie",
    brand: "OFF DUTY",
    category: "Clothing",
    price: 75,
    image: "sweatshirt",
    alt: "Casual pullover hoodie with soft cotton texture",
    colors: [["Original", "#a39c91"]],
    sizes: ["XS", "S", "M", "L", "XL"],
    new: 9,
    description:
      "The one you leave by the door. A relaxed layer with a little room to move and a lot of reasons to wear it again.",
    details:
      "Pullover hoodie with a relaxed fit. Size choices demonstrate the clothing purchase flow. Material composition and garment measurements would come from the real product catalogue.",
  },
  {
    id: "daylight-camera",
    name: "Daylight digital camera",
    brand: "SOUND & VISION",
    category: "Tech",
    price: 249,
    image: "camera",
    alt: "Black interchangeable-lens digital camera with a large lens",
    colors: [["Black", "#242424"]],
    new: 8,
    description:
      "For the moments you want to keep. A compact camera concept that puts the joy of looking a little closer back in your hands.",
    details:
      "Digital-camera concept with an interchangeable-lens silhouette. The photograph is illustrative. Sensor, lens, storage, and performance specifications are deliberately left unclaimed.",
  },
  {
    id: "quiet-time",
    name: "The everyday watch",
    brand: "SLOW HOURS",
    category: "Everyday",
    price: 95,
    image: "watch",
    alt: "Minimal wristwatch on a light background",
    colors: [["Stone", "#dad7cf"]],
    new: 3,
    description:
      "A quieter way to keep time. A clear face, an easy silhouette, and just enough detail to feel considered.",
    details:
      "Analogue wristwatch concept. Face and strap appear as photographed. Water resistance and material specifications have not been established for this prototype.",
  },
  {
    id: "daily-ritual",
    name: "The daily care set",
    brand: "SMALL RITUALS",
    category: "Everyday",
    price: 38,
    image: "skincare",
    alt: "A selection of personal care products styled together",
    colors: [["Original", "#d7b18a"]],
    badge: "Little favorite",
    new: 6,
    description:
      "A few minutes, just for you. A considered set of everyday care essentials for making a little space in your routine.",
    details:
      "Personal-care gift-set concept. Ingredients, suitability, directions, and safety information would be supplied by a real product provider; none are implied by this visual prototype.",
  },
  {
    id: "sun-days",
    name: "The weekend sunglasses",
    brand: "OFF DUTY",
    category: "Clothing",
    price: 42,
    image: "sunglasses",
    alt: "Contemporary sunglasses photographed on a warm surface",
    colors: [["Original", "#655043"]],
    new: 2,
    description:
      "For taking the long way home. A simple pair with a confident shape, ready for your next unplanned afternoon.",
    details:
      "Sunglasses concept. Exact frame dimensions, lens specifications, and UV certification must be verified before commercial sale.",
  },
  {
    id: "slow-chair",
    name: "The reading chair",
    brand: "A ROOM OF YOUR OWN",
    category: "Home",
    price: 185,
    image: "chair",
    alt: "Contemporary upholstered accent chair",
    colors: [["Original", "#a9b19a"]],
    new: 1,
    description:
      "An invitation to stay a while. An easy accent chair for a favorite book, a coffee, or doing absolutely nothing.",
    details:
      "Accent-chair concept. Material, dimensions, assembly requirements, and delivery options are illustrative and require a real furniture catalogue.",
  },
];

function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
const validIds = new Set(products.map((p) => p.id));
let saved = new Set(
  (Array.isArray(readStored("common-saved", []))
    ? readStored("common-saved", [])
    : []
  ).filter((id) => validIds.has(id)),
);
let bag = readStored("common-bag", []);
if (!Array.isArray(bag)) bag = [];
bag = bag.filter(
  (item) =>
    item &&
    validIds.has(item.id) &&
    Number.isInteger(item.qty) &&
    item.qty > 0 &&
    item.qty <= 9 &&
    typeof item.color === "string" &&
    typeof item.size === "string",
);
let homeCategory = "All";
let detailQty = 1;
let selectedColor = 0;
let selectedSize = "";
let toastTimer;
let lastProductId;
let lastOrder = null;
const main = document.querySelector("#main");
const bagDialog = document.querySelector("#bag-dialog");
const totalQty = () => bag.reduce((n, item) => n + item.qty, 0);
const subtotal = () =>
  bag.reduce(
    (n, item) => n + products.find((p) => p.id === item.id).price * item.qty,
    0,
  );
function persist() {
  try {
    localStorage.setItem("common-saved", JSON.stringify([...saved]));
    localStorage.setItem("common-bag", JSON.stringify(bag));
  } catch {
    /* Shopping still works when storage is unavailable. */
  }
  updateHeader();
}
function toast(message) {
  clearTimeout(toastTimer);
  const el = document.querySelector("#toast");
  el.textContent = message;
  el.classList.add("visible");
  toastTimer = setTimeout(() => el.classList.remove("visible"), 2700);
}
function updateHeader() {
  const n = totalQty();
  document.querySelector("#bag-count").textContent = n;
  document
    .querySelector("#bag-toggle")
    .setAttribute(
      "aria-label",
      `Open shopping bag, ${n} ${n === 1 ? "item" : "items"}`,
    );
  document
    .querySelector(".saved-link")
    .setAttribute("aria-label", `View saved items, ${saved.size} saved`);
}
function routeInfo() {
  const raw = location.hash.slice(1) || "home";
  const [path, query = ""] = raw.split("?");
  return { path, params: new URLSearchParams(query) };
}
function routeToShop(category = "All", query = "") {
  return `#shop?${new URLSearchParams({ category, ...(query ? { q: query } : {}) })}`;
}
function saveButton(p, cls = "") {
  return `<button class="save-button icon-button ${cls}" data-save="${p.id}" aria-label="${saved.has(p.id) ? "Unsave" : "Save"} ${esc(p.name)}" aria-pressed="${saved.has(p.id)}">${icon("heart")}</button>`;
}
function productCard(p) {
  return `<article class="product-card"><div class="product-visual"><a href="#product/${p.id}" aria-label="View ${esc(p.name)}"><img src="assets/${p.image}.jpg" alt="${esc(p.alt)}" width="600" height="672" loading="lazy"></a>${p.badge ? `<span class="product-badge ${p.badge === "Just landed" ? "red-badge" : ""}">${p.badge}</span>` : ""}${saveButton(p)}<button class="quick-add" data-quick-add="${p.id}">${p.sizes ? "Choose your size" : "Add to bag"} ${icon("plus")}</button></div><div class="product-meta"><p class="product-brand">${p.brand}</p><div class="product-title-row"><h3><a href="#product/${p.id}">${p.name}</a></h3><span class="product-price">${money(p.price)}</span></div><div class="product-colors">${p.colors.map(([name, color]) => `<span class="color-dot" style="--swatch:${color}" title="${name}"></span>`).join("")}<span class="color-note">${p.colors[0][0]}</span></div></div></article>`;
}
function home() {
  const featured =
    homeCategory === "All"
      ? products.slice(0, 4)
      : products.filter((p) => p.category === homeCategory).slice(0, 4);
  return `<div class="wrap route-enter"><section class="home-hero" aria-labelledby="hero-title"><div class="hero-copy"><h1 id="hero-title">Good things.<br>All together.</h1><p>For your home. For your wardrobe.<br>For whatever the day has in store.</p><a href="${routeToShop()}" class="button red">Find your next favorite ${icon("arrow")}</a></div><div class="hero-image"><img src="assets/common-still-life.png" alt="A playful collection of red lamp, green headphones, blue sweatshirt, cream tote and burgundy sneakers" width="1536" height="1024" fetchpriority="high"><a href="#shop?sort=new" class="hero-caption"><div><strong>The everyday edit</strong><span>A little of everything. All good.</span></div>${icon("northeast")}</a></div></section><nav class="department-rail" aria-label="Explore departments">${departments.map((d) => `<a href="${routeToShop(d.id)}"><span class="dept-symbol">${icon(d.icon)}</span><span class="dept-title">${d.label}<span class="dept-sub">${d.sub}</span></span><span class="rail-arrow">${icon("northeast")}</span></a>`).join("")}</nav><section class="section" aria-labelledby="favorites-title"><div class="section-head"><div><h2 id="favorites-title">A few current favorites.</h2><p>Different departments. The same good taste.</p></div><a href="${routeToShop(homeCategory)}" class="text-link">Shop the edit ${icon("northeast")}</a></div><div class="collection-controls"><div class="tabs" aria-label="Filter favorites"><button class="tab ${homeCategory === "All" ? "active" : ""}" data-home-category="All" aria-pressed="${homeCategory === "All"}">All good things</button>${departments.map((d) => `<button class="tab ${homeCategory === d.id ? "active" : ""}" data-home-category="${d.id}" aria-pressed="${homeCategory === d.id}">${d.short}</button>`).join("")}</div></div><div class="products-grid" id="home-products">${featured.map(productCard).join("")}</div></section><section class="home-editorial" aria-labelledby="editorial-title"><a href="${routeToShop("Clothing")}" class="editorial-image" aria-label="Explore clothing and accessories"><img src="assets/sneaker.jpg" alt="A bright red athletic sneaker, made the focus of the frame" width="900" height="700" loading="lazy"></a><div class="editorial-copy"><h2 id="editorial-title">A little color.<br>A different pace.</h2><p>Easy layers, everyday companions, and a few things to take the long way home in.</p><a href="${routeToShop("Clothing")}" class="button">Explore off-duty essentials ${icon("arrow")}</a><span class="editorial-mark">${icon("sparkle")}</span></div></section><section class="brand-statement"><h2>Many departments.<br>One common thread.</h2><p>Good design belongs in the everyday. We bring clothing, home, tech, and the little things together, so your next good find is never very far away.</p><a href="#about" class="text-link">A little about Common ${icon("northeast")}</a></section></div>`;
}

function getCatalog(params) {
  const category = departments.some((d) => d.id === params.get("category"))
    ? params.get("category")
    : "All";
  const q = (params.get("q") || "").trim();
  const sort = params.get("sort") || "featured";
  const price = params.get("price") || "all";
  let items = products.filter(
    (p) =>
      (category === "All" || p.category === category) &&
      (!q ||
        `${p.name} ${p.brand} ${p.category} ${p.description}`
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      (price === "all" ||
        (price === "under50"
          ? p.price < 50
          : price === "50to100"
            ? p.price >= 50 && p.price <= 100
            : p.price > 100)),
  );
  if (sort === "price-low") items.sort((a, b) => a.price - b.price);
  if (sort === "price-high") items.sort((a, b) => b.price - a.price);
  if (sort === "new") items.sort((a, b) => b.new - a.new);
  return { category, q, sort, price, items };
}
function catalog(params) {
  const { category, q, sort, price, items } = getCatalog(params);
  const d = departments.find((d) => d.id === category);
  const title = q ? `“${esc(q)}”` : d ? d.label : "All good things.";
  return `<div class="wrap route-enter"><div class="page-heading"><div class="breadcrumbs"><a href="#home">Home</a><span>/</span><span>${q ? "Search" : d ? d.label : "Shop everything"}</span></div><div class="${q ? "search-heading" : ""}"><h1>${title}</h1></div><p>${q ? "A closer look at what you’re looking for." : d ? d.sub + ". Find something that fits your day." : "For every part of your day. Explore all the departments, in one good place."}</p></div><div class="catalog-layout"><aside class="filter-sidebar" id="catalog-filters" aria-label="Product filters"><div class="filter-group"><h2>Departments</h2><a href="${routeToShop("All", q)}" class="category-filter ${category === "All" ? "active" : ""}">Shop everything <span>${products.length}</span></a>${departments.map((d) => `<a href="${routeToShop(d.id, q)}" class="category-filter ${category === d.id ? "active" : ""}">${d.label}<span>${products.filter((p) => p.category === d.id).length}</span></a>`).join("")}</div><div class="filter-group"><h2>Price range</h2>${[
    ["all", "All prices"],
    ["under50", "Under $50"],
    ["50to100", "$50 – $100"],
    ["over100", "Over $100"],
  ]
    .map(
      ([value, label]) =>
        `<label><input type="radio" name="price" value="${value}" ${price === value ? "checked" : ""}>${label}</label>`,
    )
    .join(
      "",
    )}</div></aside><div class="catalog-main"><div class="catalog-top"><button class="filter-mobile-toggle" aria-expanded="false" aria-controls="catalog-filters">${icon("filter")} Filters</button><span class="result-description">${items.length} ${items.length === 1 ? "good find" : "good finds"}${price !== "all" ? " · price filtered" : ""}</span><label>Sort by <select id="catalog-sort" aria-label="Sort products">${[
    ["featured", "Featured"],
    ["new", "Newest arrivals"],
    ["price-low", "Price: low to high"],
    ["price-high", "Price: high to low"],
  ]
    .map(
      ([v, label]) =>
        `<option value="${v}" ${sort === v ? "selected" : ""}>${label}</option>`,
    )
    .join(
      "",
    )}</select></label></div><div class="products-grid">${items.length ? items.map(productCard).join("") : `<div class="empty-state">${icon("search")}<h2>No finds this time.</h2><p>Try another search, or give the filters a little more room.</p><a href="${routeToShop()}" class="button">Explore all good things ${icon("arrow")}</a></div>`}</div>${items.length ? '<p class="catalog-load-note">You’re all caught up. Good things take their time.</p>' : ""}</div></div></div>`;
}

function productDetail(id) {
  const p = products.find((p) => p.id === id);
  if (!p) return missingPage();
  if (lastProductId !== id) {
    detailQty = 1;
    selectedColor = 0;
    selectedSize = "";
    lastProductId = id;
  }
  const d = departments.find((d) => d.id === p.category);
  const related = products
    .filter((x) => x.id !== id)
    .sort((a, b) => (b.category === p.category) - (a.category === p.category))
    .slice(0, 4);
  return `<div class="wrap product-page route-enter"><div class="breadcrumbs"><a href="#home">Home</a><span>/</span><a href="${routeToShop(p.category)}">${d.label}</a><span>/</span><span>${p.name}</span></div><section class="product-layout"><div class="product-gallery"><img class="product-main-photo" src="assets/${p.image}.jpg" alt="${p.alt}" width="900" height="927" fetchpriority="high"><div class="gallery-note"><span>A closer look at your next good find.</span><span>1 / 1</span></div></div><div class="product-info"><p class="product-brand">${p.brand}</p><h1>${p.name}</h1><p class="detail-price">${money(p.price)}</p><p class="detail-description">${p.description}</p><p class="variant-label">Color <span id="color-name">${p.colors[selectedColor][0]}</span></p><div class="swatches" aria-label="Choose color">${p.colors.map(([name, color], i) => `<button class="swatch-button ${selectedColor === i ? "selected" : ""}" style="--swatch:${color}" data-color="${i}" aria-label="${name}" aria-pressed="${selectedColor === i}"></button>`).join("")}</div>${p.sizes ? `<p class="variant-label">Size <span id="size-status">Choose your ${p.category === "Clothing" && p.id.includes("runner") ? "EU " : ""}size</span></p><div class="sizes" aria-label="Choose size">${p.sizes.map((s) => `<button class="size-button ${selectedSize === s ? "selected" : ""}" data-size="${s}" aria-pressed="${selectedSize === s}">${s}</button>`).join("")}</div>` : ""}<div class="add-actions"><div class="quantity-control" aria-label="Quantity"><button data-detail-qty="-1" aria-label="Decrease quantity" ${detailQty <= 1 ? "disabled" : ""}>${icon("minus")}</button><output id="detail-quantity" aria-live="polite">${detailQty}</output><button data-detail-qty="1" aria-label="Increase quantity" ${detailQty >= 9 ? "disabled" : ""}>${icon("plus")}</button></div><button class="button red" id="add-product" data-product="${p.id}" ${p.sizes && !selectedSize ? "disabled" : ""}>${p.sizes && !selectedSize ? "Choose a size" : "Add to bag"} ${icon("bag")}</button></div><button class="detail-save" data-save="${p.id}" aria-pressed="${saved.has(p.id)}">${icon("heart")} ${saved.has(p.id) ? "Saved to your favorites" : "Save for another day"}</button><div class="detail-facts"><div>${icon("truck")}<div>Delivery, considered<span>Sample shipping from $5</span></div></div><div>${icon("return")}<div>A little peace of mind<span>30-day returns concept</span></div></div></div><details open><summary>The details</summary><p>${p.details}</p></details><details><summary>Delivery & returns</summary><p>This prototype illustrates a $5 standard delivery option, free on a bag of $100 or more, and a 30-day return window. These are sample policies, not a real delivery or returns promise.</p></details><p class="detail-demo-note">Part of the Common design concept. Product imagery, prices, and specifications are illustrative.</p></div></section><section class="section"><div class="section-head"><h2>Good company for your find.</h2><a class="text-link" href="${routeToShop()}">Keep looking ${icon("northeast")}</a></div><div class="products-grid">${related.map(productCard).join("")}</div></section></div>`;
}
function savedPage() {
  const items = products.filter((p) => saved.has(p.id));
  return `<div class="wrap saved-page route-enter"><div class="page-heading"><div class="breadcrumbs"><a href="#home">Home</a><span>/</span><span>Saved things</span></div><h1>Good things, saved.</h1><p>A little collection of things you want to come back to.</p></div>${items.length ? `<div class="products-grid">${items.map(productCard).join("")}</div>` : `<div class="empty-state">${icon("heart")}<h2>Something will catch your eye.</h2><p>Tap the heart on a product to keep it here for another day.</p><a href="${routeToShop()}" class="button">Find something good ${icon("arrow")}</a></div>`}</div>`;
}
function about() {
  return `<article class="about-page wrap route-enter"><h1>Good things.<br>One Common place.</h1><p>Common is a proposed multi-category department store. Clothing, home, tech, and everyday essentials belong to one connected shopping experience, with a visual identity that feels considered from the first impression to the bag.</p><h2>A concept you can try.</h2><p>This is an interactive UI prototype for a future fullstack ecommerce side project. Browse departments, search, sort, filter, save products, select a size, and try the demo checkout. Saved products and bag selections stay in this browser.</p><h2>A few things to know.</h2><p>All product names, prices, stock labels, and policies are illustrative. No accounts, payments, or real orders are created. No checkout information is stored or transmitted. The backend and commercial catalogue are future decisions.</p><a href="${routeToShop()}" class="button red">Explore the concept ${icon("arrow")}</a></article>`;
}
function missingPage() {
  return `<div class="wrap empty-state"><h1>That find has wandered off.</h1><p>Let’s get you back to something good.</p><a href="${routeToShop()}" class="button">Back to the store ${icon("arrow")}</a></div>`;
}

function itemKey(item) {
  return [item.id, item.color, item.size].join("|");
}
function addToBag(id, qty = 1, colorIndex = 0, size = "") {
  const p = products.find((p) => p.id === id);
  if (!p) return;
  if (p.sizes && !p.sizes.includes(size)) {
    location.hash = `product/${id}`;
    toast("Choose your size to add this to your bag.");
    return;
  }
  const item = {
    id,
    qty: Math.max(1, Math.min(9, qty)),
    color: p.colors[colorIndex]?.[0] || p.colors[0][0],
    size,
  };
  const existing = bag.find((x) => itemKey(x) === itemKey(item));
  if (existing) existing.qty = Math.min(9, existing.qty + item.qty);
  else bag.push(item);
  persist();
  renderBag();
  openBag();
}
function renderBag() {
  document.querySelector("#drawer-count").textContent = `(${totalQty()})`;
  document.querySelector("#bag-content").innerHTML = bag.length
    ? `<div class="bag-items">${bag
        .map((item, index) => {
          const p = products.find((p) => p.id === item.id);
          return `<article class="bag-item"><a href="#product/${p.id}" data-close-bag><img class="bag-item-image" src="assets/${p.image}.jpg" alt="${p.alt}" width="95" height="119"></a><div class="bag-item-details"><h3><a href="#product/${p.id}" data-close-bag>${p.name}</a></h3><p>${esc(item.color)}${item.size ? ` / ${esc(item.size)}` : ""}</p><strong>${money(p.price * item.qty)}</strong><div class="quantity-control"><button data-bag-qty="${index}" data-delta="-1" aria-label="Decrease ${p.name} quantity" ${item.qty <= 1 ? "disabled" : ""}>${icon("minus")}</button><output aria-label="${p.name} quantity" aria-live="polite">${item.qty}</output><button data-bag-qty="${index}" data-delta="1" aria-label="Increase ${p.name} quantity" ${item.qty >= 9 ? "disabled" : ""}>${icon("plus")}</button></div><button class="icon-button remove-item" data-remove="${index}" aria-label="Remove ${p.name}">${icon("close")}</button></div></article>`;
        })
        .join(
          "",
        )}</div><div class="bag-summary"><div class="bag-summary-row"><span>Subtotal</span><span>${money(subtotal())}</span></div><p>${subtotal() >= 100 ? "Your bag qualifies for sample free delivery." : `Sample delivery: $5. Add ${money(100 - subtotal())} for free delivery.`}</p><p>Prices are illustrative. Checkout is a demo.</p><a href="#checkout" class="button red" data-close-bag>Continue to checkout ${icon("arrow")}</a><button class="continue-shopping" data-close-bag>Keep looking around</button></div>`
    : `<div class="bag-empty">${icon("bag")}<h3>Room for something good.</h3><p>Your bag is empty. Let’s find your next everyday favorite.</p><a href="${routeToShop()}" class="button red" data-close-bag>Explore the store ${icon("arrow")}</a></div>`;
}
function openBag() {
  renderBag();
  if (!bagDialog.open) bagDialog.showModal();
}
function closeBag() {
  if (bagDialog.open) bagDialog.close();
}
function checkout() {
  if (!bag.length)
    return `<div class="wrap empty-state"><h1>Start with a good find.</h1><p>Your bag is empty. Add something before exploring checkout.</p><a href="${routeToShop()}" class="button red">Explore the store ${icon("arrow")}</a></div>`;
  const shipping = subtotal() >= 100 ? 0 : 5;
  return `<section class="wrap checkout-page route-enter"><div class="breadcrumbs"><a href="#home">Home</a><span>/</span><button class="text-link" data-open-bag>Your bag</button><span>/</span><span>Checkout</span></div><h1>Almost yours.</h1><p class="checkout-intro">Explore the checkout with sample details. No payment or real order will be made.</p><div class="checkout-layout"><form class="checkout-form" id="checkout-form"><h2>Where should it go?</h2><button type="button" class="text-link" id="sample-details" style="background:transparent;padding-left:0;margin-bottom:23px">Use sample details ${icon("arrow")}</button><div class="field-grid"><label class="field full">Email address<input type="email" name="email" autocomplete="off" placeholder="you@example.com" required></label><label class="field">First name<input name="firstName" autocomplete="off" placeholder="Alex" required maxlength="80"></label><label class="field">Last name<input name="lastName" autocomplete="off" placeholder="Morgan" required maxlength="80"></label><label class="field full">Street address<input name="address" autocomplete="off" placeholder="12 Market Street" required maxlength="160"></label><label class="field">City<input name="city" autocomplete="off" placeholder="Your city" required maxlength="80"></label><label class="field">Postal code<input name="postalCode" autocomplete="off" placeholder="00000" required maxlength="20"></label><label class="field full">Country<select name="country" required><option value="">Choose a country</option><option>Egypt</option><option>United States</option><option>United Kingdom</option><option>Canada</option><option>Germany</option><option>France</option><option>Australia</option><option>United Arab Emirates</option></select></label></div><button class="button red" type="submit">Place demo order ${icon("arrow")}</button><p class="form-note">Demo only. These details stay on this page and are never stored or sent. No payment details are collected.</p></form><aside class="checkout-order"><h2>Your good finds <span>(${totalQty()})</span></h2>${bag
    .map((item) => {
      const p = products.find((p) => p.id === item.id);
      return `<div class="checkout-item"><img src="assets/${p.image}.jpg" alt="${p.alt}" width="65" height="65"><div>${p.name}<small>${esc(item.color)}${item.size ? ` / ${esc(item.size)}` : ""} · Qty ${item.qty}</small></div><strong>${money(p.price * item.qty)}</strong></div>`;
    })
    .join(
      "",
    )}<div class="order-totals"><div><span>Subtotal</span><span>${money(subtotal())}</span></div><div><span>Sample delivery</span><span>${shipping ? money(shipping) : "On us"}</span></div><div class="order-total"><span>Total</span><span>${money(subtotal() + shipping)}</span></div></div><p class="small-print">USD · Sample prices. Taxes and real payment processing are outside this concept.</p></aside></div></section>`;
}
function confirmation() {
  if (!lastOrder) return missingPage();
  return `<section class="wrap order-confirmation route-enter"><span class="confirmation-icon">${icon("check")}</span><h1>A good ending.<br>And a new beginning.</h1><p>You’ve reached the end of the Common shopping flow. This was a demo order, so nothing has been charged or sent. Your sample bag has been cleared.</p><div class="confirmation-items"><span>${lastOrder.quantity} ${lastOrder.quantity === 1 ? "good find" : "good finds"} in your demo order</span><strong>${money(lastOrder.total)}</strong></div><a href="${routeToShop()}" class="button red">Keep discovering ${icon("arrow")}</a></section>`;
}

function render({ resetScroll = true } = {}) {
  const { path, params } = routeInfo();
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const active =
      path === "shop" && (params.get("category") || "All") === a.dataset.nav;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  document.querySelector("#department-nav").classList.remove("open");
  document.querySelector("#menu-toggle").setAttribute("aria-expanded", "false");
  document.querySelector("#menu-toggle").setAttribute("aria-label", "Open departments");
  if (path === "home") {
    main.innerHTML = home();
    document.title = "Common — Good things, all together.";
  } else if (path === "shop") {
    main.innerHTML = catalog(params);
    document.title = `${params.get("q") ? "Search" : departments.find((d) => d.id === params.get("category"))?.label || "Shop everything"} — Common`;
  } else if (path.startsWith("product/")) {
    main.innerHTML = productDetail(path.slice(8));
    document.title = `${products.find((p) => p.id === path.slice(8))?.name || "Product"} — Common`;
  } else if (path === "saved") {
    main.innerHTML = savedPage();
    document.title = "Saved things — Common";
  } else if (path === "checkout") {
    main.innerHTML = checkout();
    document.title = "Checkout — Common";
  } else if (path === "confirmation") {
    main.innerHTML = confirmation();
    document.title = "Demo order complete — Common";
  } else if (path === "about") {
    main.innerHTML = about();
    document.title = "About the concept — Common";
  } else main.innerHTML = missingPage();
  if (resetScroll) {
    window.scrollTo({ top: 0, behavior: "instant" });
    main.focus({ preventScroll: true });
  }
  updateHeader();
}

document.querySelector(".search-submit").innerHTML = icon("search");
document.querySelector(".saved-link").innerHTML = icon("heart");
document.querySelector(".bag-icon").innerHTML = icon("bag");
document.querySelector("#menu-toggle").innerHTML = icon("menu");
document.querySelector("#close-bag").innerHTML = icon("close");
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus({ preventScroll: true });
  main.scrollIntoView({ block: "start", behavior: "instant" });
});
document.querySelector("#bag-toggle").addEventListener("click", openBag);
document.querySelector("#close-bag").addEventListener("click", closeBag);
bagDialog.addEventListener("click", (e) => {
  if (e.target === bagDialog) {
    const r = bagDialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right) closeBag();
  }
});
document.querySelector("#menu-toggle").addEventListener("click", () => {
  const nav = document.querySelector("#department-nav");
  const open = nav.classList.toggle("open");
  document
    .querySelector("#menu-toggle")
    .setAttribute("aria-expanded", String(open));
  document
    .querySelector("#menu-toggle")
    .setAttribute(
      "aria-label",
      open ? "Close departments" : "Open departments",
    );
});
document.querySelector("#search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = document.querySelector("#site-search").value.trim();
  location.hash = routeToShop("All", q);
});
document.addEventListener("change", (e) => {
  if (e.target.matches("#catalog-sort")) {
    const { params } = routeInfo();
    params.set("sort", e.target.value);
    location.hash = `shop?${params}`;
  }
  if (e.target.matches("input[name=price]")) {
    const { params } = routeInfo();
    params.set("price", e.target.value);
    location.hash = `shop?${params}`;
  }
});
document.addEventListener("click", (e) => {
  const button = e.target.closest("button, a");
  if (!button) return;
  if (button.matches("[data-close-bag]")) closeBag();
  if (button.matches("[data-open-bag]")) openBag();
  if (button.matches("[data-save]")) {
    const id = button.dataset.save;
    const wasSaved = saved.has(id);
    wasSaved ? saved.delete(id) : saved.add(id);
    persist();
    const { path } = routeInfo();
    if (path === "saved") render({ resetScroll: false });
    else
      document.querySelectorAll(`[data-save="${id}"]`).forEach((el) => {
        el.setAttribute("aria-pressed", String(!wasSaved));
        if (el.classList.contains("detail-save"))
          el.innerHTML = `${icon("heart")} ${!wasSaved ? "Saved to your favorites" : "Save for another day"}`;
        else
          el.setAttribute(
            "aria-label",
            `${!wasSaved ? "Unsave" : "Save"} ${products.find((p) => p.id === id).name}`,
          );
      });
    toast(
      wasSaved ? "Removed from your saved things." : "Saved for another day.",
    );
  }
  if (button.matches("[data-home-category]")) {
    homeCategory = button.dataset.homeCategory;
    const y = window.scrollY;
    render({ resetScroll: false });
    window.scrollTo({ top: y, behavior: "instant" });
    document
      .querySelector(`[data-home-category="${homeCategory}"]`)
      ?.focus({ preventScroll: true });
  }
  if (button.matches("[data-quick-add]")) addToBag(button.dataset.quickAdd);
  if (button.matches(".filter-mobile-toggle")) {
    const open = document
      .querySelector("#catalog-filters")
      .classList.toggle("visible");
    button.setAttribute("aria-expanded", String(open));
  }
  if (button.matches("[data-color]")) {
    selectedColor = Number(button.dataset.color);
    document.querySelectorAll("[data-color]").forEach((el) => {
      el.classList.toggle("selected", el === button);
      el.setAttribute("aria-pressed", String(el === button));
    });
    document.querySelector("#color-name").textContent = products.find(
      (p) => p.id === routeInfo().path.slice(8),
    ).colors[selectedColor][0];
  }
  if (button.matches("[data-size]")) {
    selectedSize = button.dataset.size;
    document.querySelectorAll("[data-size]").forEach((el) => {
      el.classList.toggle("selected", el === button);
      el.setAttribute("aria-pressed", String(el === button));
    });
    document.querySelector("#size-status").textContent = selectedSize;
    const add = document.querySelector("#add-product");
    add.disabled = false;
    add.innerHTML = `Add to bag ${icon("bag")}`;
  }
  if (button.matches("[data-detail-qty]")) {
    detailQty = Math.max(
      1,
      Math.min(9, detailQty + Number(button.dataset.detailQty)),
    );
    document.querySelector("#detail-quantity").textContent = detailQty;
    document.querySelector('[data-detail-qty="-1"]').disabled = detailQty <= 1;
    document.querySelector('[data-detail-qty="1"]').disabled = detailQty >= 9;
  }
  if (button.matches("#add-product"))
    addToBag(button.dataset.product, detailQty, selectedColor, selectedSize);
  if (button.matches("[data-bag-qty]")) {
    const index = Number(button.dataset.bagQty);
    const delta = Number(button.dataset.delta);
    bag[index].qty = Math.max(1, Math.min(9, bag[index].qty + delta));
    persist();
    renderBag();
    document
      .querySelector(`[data-bag-qty="${index}"][data-delta="${delta}"]`)
      ?.focus();
    if (routeInfo().path === "checkout") render({ resetScroll: false });
  }
  if (button.matches("[data-remove]")) {
    bag.splice(Number(button.dataset.remove), 1);
    persist();
    renderBag();
    if (routeInfo().path === "checkout") render({ resetScroll: false });
    toast("Removed from your bag.");
  }
  if (button.matches("#sample-details")) {
    const form = document.querySelector("#checkout-form");
    const values = {
      email: "alex@example.com",
      firstName: "Alex",
      lastName: "Morgan",
      address: "12 Market Street",
      city: "Sample City",
      postalCode: "10001",
      country: "United States",
    };
    for (const [name, value] of Object.entries(values))
      form.elements.namedItem(name).value = value;
    toast("Sample details filled. This stays in your browser.");
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "checkout-form") return;
  e.preventDefault();
  if (!e.target.reportValidity()) return;
  lastOrder = {
    quantity: totalQty(),
    total: subtotal() + (subtotal() >= 100 ? 0 : 5),
  };
  bag = [];
  persist();
  e.target.reset();
  location.hash = "confirmation";
});
window.addEventListener("hashchange", () => {
  closeBag();
  render();
});
render({ resetScroll: false });
