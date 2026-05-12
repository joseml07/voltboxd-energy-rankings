const STORAGE_KEYS = {
  users: "voltboxd_users",
  session: "voltboxd_session_user",
  customEntries: "voltboxd_custom_entries",
  favorites: "voltboxd_favorites_by_user",
};

const state = {
  entries: [],
  filteredEntries: [],
  user: null,
  favoriteIds: new Set(),
};

const els = {
  cards: document.getElementById("cards"),
  topPicks: document.getElementById("top-picks-grid"),
  fridgeSection: document.getElementById("fridge-section"),
  fridgeGrid: document.getElementById("fridge-grid"),
  fridgeCount: document.getElementById("fridge-count"),
  cardTemplate: document.getElementById("card-template"),
  search: document.getElementById("search"),
  brandFilter: document.getElementById("brand-filter"),
  sort: document.getElementById("sort"),
  favoritesOnly: document.getElementById("favorites-only"),
  statTotal: document.getElementById("stat-total"),
  statAvg: document.getElementById("stat-avg"),
  statBrand: document.getElementById("stat-brand"),
  addReviewPanel: document.getElementById("add-review-panel"),
  reviewForm: document.getElementById("review-form"),
  authState: document.getElementById("auth-state"),
  openAuth: document.getElementById("open-auth"),
  closeAuth: document.getElementById("close-auth"),
  authModal: document.getElementById("auth-modal"),
  authFeedback: document.getElementById("auth-feedback"),
  logout: document.getElementById("logout"),
  loginForm: document.getElementById("login-form"),
  signupForm: document.getElementById("signup-form"),
  tabs: Array.from(document.querySelectorAll(".tab")),
};

function parseRating(rawRating) {
  if (!rawRating) return null;
  const cleaned = String(rawRating).trim().toLowerCase().replace(",", ".").replace(":", ".");
  if (!cleaned) return null;

  if (cleaned.includes("-")) {
    const [left, right] = cleaned.split("-");
    const leftVal = parseRating(left);
    const rightVal = parseRating(right);
    if (leftVal !== null && rightVal !== null) return Number(((leftVal + rightVal) / 2).toFixed(2));
  }

  const beforeSlash = cleaned.split("/")[0];
  const match = beforeSlash.match(/(\d+(\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]);
}

function normalizeEntry(entry, source = "dataset", createdBy = null) {
  return {
    brand: entry.Brand || entry.brand || "Unknown",
    item: entry.Item || entry.item || "Unnamed",
    ratingRaw: entry.Rating || entry.rating || null,
    ratingValue: parseRating(entry.Rating || entry.rating),
    comments: entry.Comments || entry.comments || "",
    imageUrl: entry.imageUrl || null,
    source,
    createdBy,
  };
}

function getEntryId(entry) {
  return [entry.brand, entry.item, entry.ratingRaw || "na", entry.source, entry.createdBy || "na"]
    .join("|")
    .toLowerCase();
}

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function autoImageUrl(entry) {
  const query = encodeURIComponent(`${entry.brand} ${entry.item} energy drink can`);
  return `https://source.unsplash.com/640x480/?${query}`;
}

function fallbackImageDataUri() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='480'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='%2310192a'/><stop offset='1' stop-color='%23263754'/></linearGradient></defs><rect width='640' height='480' fill='url(%23g)'/><text x='50%' y='45%' fill='%23d2dcff' font-family='Arial, sans-serif' font-size='32' text-anchor='middle'>No Image Yet</text><text x='50%' y='58%' fill='%239ca3af' font-family='Arial, sans-serif' font-size='22' text-anchor='middle'>Add one in your review</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function createCard(entry) {
  const node = els.cardTemplate.content.firstElementChild.cloneNode(true);
  const entryId = getEntryId(entry);
  node.dataset.entryId = entryId;
  const image = node.querySelector(".drink-image");

  image.src = entry.imageUrl || autoImageUrl(entry);
  image.alt = `${entry.brand} ${entry.item}`;
  image.onerror = () => {
    image.onerror = null;
    image.src = fallbackImageDataUri();
  };

  node.querySelector(".brand").textContent = entry.brand;
  node.querySelector(".name").textContent = entry.item;
  node.querySelector(".score").textContent = entry.ratingRaw ? `Rating: ${entry.ratingRaw}` : "Rating: n/a";
  node.querySelector(".comment").textContent = entry.comments || "No notes yet.";
  node.querySelector(".meta").textContent =
    entry.source === "user" ? `Added by @${entry.createdBy}` : "From original rankings";

  const favoriteButton = node.querySelector(".fav-toggle");
  const isFavorite = state.favoriteIds.has(entryId);
  favoriteButton.textContent = isFavorite ? "Saved in fridge" : "Save to fridge";
  favoriteButton.classList.toggle("is-active", isFavorite);
  return node;
}

function computeStats(entries) {
  const rated = entries.filter((entry) => entry.ratingValue !== null);
  const avg = rated.length
    ? (rated.reduce((sum, entry) => sum + entry.ratingValue, 0) / rated.length).toFixed(2)
    : "n/a";

  const byBrand = new Map();
  for (const entry of rated) {
    const current = byBrand.get(entry.brand) || { sum: 0, count: 0 };
    current.sum += entry.ratingValue;
    current.count += 1;
    byBrand.set(entry.brand, current);
  }

  let topBrand = "n/a";
  let topBrandScore = -Infinity;
  for (const [brand, data] of byBrand.entries()) {
    if (data.count < 2) continue;
    const score = data.sum / data.count;
    if (score > topBrandScore) {
      topBrandScore = score;
      topBrand = brand;
    }
  }

  els.statTotal.textContent = String(entries.length);
  els.statAvg.textContent = avg === "n/a" ? avg : `${avg} / 10`;
  els.statBrand.textContent = topBrand;
}

function renderTopPicks(entries) {
  els.topPicks.innerHTML = "";
  const top = [...entries]
    .filter((entry) => entry.ratingValue !== null)
    .sort((a, b) => b.ratingValue - a.ratingValue)
    .slice(0, 8);
  top.forEach((entry) => els.topPicks.appendChild(createCard(entry)));
}

function renderFridge() {
  if (!state.user) {
    els.fridgeSection.classList.add("hidden");
    els.fridgeGrid.innerHTML = "";
    els.fridgeCount.textContent = "(0)";
    return;
  }

  const favorites = state.entries.filter((entry) => state.favoriteIds.has(getEntryId(entry)));
  els.fridgeGrid.innerHTML = "";
  favorites.forEach((entry) => els.fridgeGrid.appendChild(createCard(entry)));
  els.fridgeCount.textContent = `(${favorites.length})`;
  els.fridgeSection.classList.toggle("hidden", favorites.length === 0);
}

function applyFilters() {
  const searchTerm = els.search.value.trim().toLowerCase();
  const brand = els.brandFilter.value;
  const sortBy = els.sort.value;

  let list = [...state.entries];
  if (brand !== "all") list = list.filter((entry) => entry.brand === brand);
  if (searchTerm) {
    list = list.filter((entry) =>
      [entry.brand, entry.item, entry.comments].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(searchTerm),
      ),
    );
  }
  if (state.user && els.favoritesOnly.checked) {
    list = list.filter((entry) => state.favoriteIds.has(getEntryId(entry)));
  }

  list.sort((a, b) => {
    if (sortBy === "brand") return a.brand.localeCompare(b.brand);
    if (sortBy === "name") return a.item.localeCompare(b.item);

    const aVal = a.ratingValue ?? -Infinity;
    const bVal = b.ratingValue ?? -Infinity;
    return sortBy === "rating-asc" ? aVal - bVal : bVal - aVal;
  });

  state.filteredEntries = list;
  renderCards();
}

function renderCards() {
  els.cards.innerHTML = "";
  state.filteredEntries.forEach((entry) => els.cards.appendChild(createCard(entry)));
}

function refreshBrandFilter() {
  const brands = [...new Set(state.entries.map((entry) => entry.brand))].sort();
  const selected = els.brandFilter.value || "all";
  els.brandFilter.innerHTML =
    `<option value="all">All brands</option>` +
    brands.map((brand) => `<option value="${brand}">${brand}</option>`).join("");
  els.brandFilter.value = brands.includes(selected) ? selected : "all";
}

function updateAuthUI() {
  if (state.user) {
    els.authState.textContent = `Logged in as @${state.user}`;
    els.openAuth.classList.add("hidden");
    els.logout.classList.remove("hidden");
    els.addReviewPanel.classList.remove("hidden");
    els.favoritesOnly.disabled = false;
  } else {
    els.authState.textContent = "Not logged in";
    els.openAuth.classList.remove("hidden");
    els.logout.classList.add("hidden");
    els.addReviewPanel.classList.add("hidden");
    els.favoritesOnly.checked = false;
    els.favoritesOnly.disabled = true;
  }
}

function setFeedback(message) {
  els.authFeedback.textContent = message;
}

function switchAuthTab(tabName) {
  els.tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabName));
  els.loginForm.classList.toggle("hidden", tabName !== "login");
  els.signupForm.classList.toggle("hidden", tabName !== "signup");
  setFeedback("");
}

function login(username, password) {
  const users = readStorage(STORAGE_KEYS.users, []);
  const match = users.find((user) => user.username === username && user.password === password);
  if (!match) {
    setFeedback("Invalid username or password.");
    return;
  }
  state.user = username;
  localStorage.setItem(STORAGE_KEYS.session, username);
  els.authModal.close();
  updateAuthUI();
}

function signUp(username, password) {
  const users = readStorage(STORAGE_KEYS.users, []);
  if (users.some((user) => user.username === username)) {
    setFeedback("Username already exists.");
    return;
  }
  users.push({ username, password });
  writeStorage(STORAGE_KEYS.users, users);
  setFeedback("Account created. You can now log in.");
  switchAuthTab("login");
}

function loadFavoritesForCurrentUser() {
  if (!state.user) {
    state.favoriteIds = new Set();
    return;
  }
  const map = readStorage(STORAGE_KEYS.favorites, {});
  state.favoriteIds = new Set(Array.isArray(map[state.user]) ? map[state.user] : []);
}

function saveFavoritesForCurrentUser() {
  if (!state.user) return;
  const map = readStorage(STORAGE_KEYS.favorites, {});
  map[state.user] = [...state.favoriteIds];
  writeStorage(STORAGE_KEYS.favorites, map);
}

function attachEvents() {
  [els.search, els.brandFilter, els.sort].forEach((el) => el.addEventListener("input", applyFilters));
  els.brandFilter.addEventListener("change", applyFilters);
  els.favoritesOnly.addEventListener("change", applyFilters);

  els.openAuth.addEventListener("click", () => {
    switchAuthTab("login");
    els.authModal.showModal();
  });
  els.closeAuth.addEventListener("click", () => els.authModal.close());
  els.logout.addEventListener("click", () => {
    state.user = null;
    state.favoriteIds = new Set();
    localStorage.removeItem(STORAGE_KEYS.session);
    updateAuthUI();
    applyFilters();
    renderTopPicks(state.entries);
    renderFridge();
  });

  els.tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      switchAuthTab(tab.dataset.tab);
    }),
  );

  els.loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(els.loginForm);
    login(String(form.get("username")).trim(), String(form.get("password")));
    loadFavoritesForCurrentUser();
    applyFilters();
    renderTopPicks(state.entries);
    renderFridge();
  });

  els.signupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(els.signupForm);
    signUp(String(form.get("username")).trim(), String(form.get("password")));
  });

  els.reviewForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!state.user) return;

    const formData = new FormData(els.reviewForm);
    const freshEntry = normalizeEntry(
      {
        brand: String(formData.get("brand")).trim(),
        item: String(formData.get("item")).trim(),
        rating: String(formData.get("rating")).trim(),
        comments: String(formData.get("comments")).trim(),
        imageUrl: String(formData.get("imageUrl") || "").trim() || null,
      },
      "user",
      state.user,
    );

    const custom = readStorage(STORAGE_KEYS.customEntries, []);
    custom.unshift(freshEntry);
    writeStorage(STORAGE_KEYS.customEntries, custom);

    state.entries.unshift(freshEntry);
    refreshBrandFilter();
    applyFilters();
    computeStats(state.entries);
    renderTopPicks(state.entries);
    renderFridge();
    els.reviewForm.reset();
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest(".fav-toggle");
    if (!button) return;
    if (!state.user) {
      setFeedback("Login to save favorites to your fridge.");
      switchAuthTab("login");
      els.authModal.showModal();
      return;
    }

    const card = button.closest(".drink-card");
    if (!card || !card.dataset.entryId) return;
    const entryId = card.dataset.entryId;
    if (state.favoriteIds.has(entryId)) state.favoriteIds.delete(entryId);
    else state.favoriteIds.add(entryId);
    saveFavoritesForCurrentUser();
    applyFilters();
    renderTopPicks(state.entries);
    renderFridge();
  });
}

async function initialize() {
  const response = await fetch("./rank.json");
  const dataset = await response.json();
  const baseEntries = dataset.map((entry) => normalizeEntry(entry));
  const customEntries = readStorage(STORAGE_KEYS.customEntries, []).map((entry) =>
    normalizeEntry(entry, "user", entry.createdBy || "unknown"),
  );

  state.entries = [...customEntries, ...baseEntries];
  state.user = localStorage.getItem(STORAGE_KEYS.session);
  loadFavoritesForCurrentUser();

  refreshBrandFilter();
  applyFilters();
  computeStats(state.entries);
  renderTopPicks(state.entries);
  renderFridge();
  updateAuthUI();
  attachEvents();
}

initialize();
