const state = {
    locales: [],
    locale: "en-US",
    seed: "42",
    likes: 2.5,
    reviews: 1.5,
    viewMode: "table",
    page: 1,
    pageSize: 12,
    items: [],
    galleryItems: [],
    galleryPage: 0,
    galleryLoading: false,
    galleryError: false,
    expandedSequenceIndex: null,
    openReviewsSet: new Set(),
    activeTrailerSequence: null,
    activeProgressElement: null,
    activePlayButton: null,
    requestVersion: 0,
    seedDebounceTimer: 0,
    resizeTimer: 0,
    observer: null
};

const elements = {
    localeSelect: document.getElementById("locale-select"),
    seedInput: document.getElementById("seed-input"),
    randomSeedButton: document.getElementById("random-seed-button"),
    likesRange: document.getElementById("likes-range"),
    likesInput: document.getElementById("likes-input"),
    reviewsRange: document.getElementById("reviews-range"),
    reviewsInput: document.getElementById("reviews-input"),
    tableViewButton: document.getElementById("table-view-button"),
    galleryViewButton: document.getElementById("gallery-view-button"),
    catalogStatus: document.getElementById("catalog-status"),
    tableSection: document.getElementById("table-section"),
    moviesTableBody: document.getElementById("movies-table-body"),
    paginationButtons: document.getElementById("pagination-buttons"),
    jumpPageInput: document.getElementById("jump-page-input"),
    jumpPageButton: document.getElementById("jump-page-button"),
    gallerySection: document.getElementById("gallery-section"),
    galleryGrid: document.getElementById("gallery-grid"),
    galleryLoader: document.getElementById("gallery-loader"),
    galleryRetryButton: document.getElementById("gallery-retry-button"),
    gallerySentinel: document.getElementById("gallery-sentinel")
};

function showStatus(message, isError) {
    if (!message) {
        elements.catalogStatus.classList.add("d-none");
        elements.catalogStatus.classList.remove("status-banner-error");
        elements.catalogStatus.textContent = "";
        return;
    }
    elements.catalogStatus.textContent = message;
    elements.catalogStatus.classList.remove("d-none");
    if (isError) {
        elements.catalogStatus.classList.add("status-banner-error");
    } else {
        elements.catalogStatus.classList.remove("status-banner-error");
    }
}

function clampAverage(rawValue, fallbackValue) {
    const parsed = parseFloat(rawValue);
    if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
        return fallbackValue;
    }
    if (parsed < 0) {
        return 0;
    }
    if (parsed > 10) {
        return 10;
    }
    return Math.round(parsed * 10) / 10;
}

function generateFiftyBitSeed() {
    const buffer = new Uint32Array(2);
    window.crypto.getRandomValues(buffer);
    const highBits = buffer[0] & 262143;
    const value = highBits * 4294967296 + buffer[1];
    return String(value);
}

function buildMoviesUrl(targetPage) {
    const params = new URLSearchParams();
    params.set("locale", state.locale);
    params.set("seed", state.seed || "42");
    params.set("likes", String(state.likes));
    params.set("reviews", String(state.reviews));
    params.set("page", String(targetPage));
    params.set("pageSize", String(state.pageSize));
    return `api/movies?${params.toString()}`;
}

async function fetchJson(relativeUrl) {
    const response = await fetch(relativeUrl);
    const data = await response.json().catch(() => null);
    return {
        ok: response.ok,
        status: response.status,
        data: data
    };
}

function clearActiveTrailer(restoreFreeze) {
    window.TrailerPlayer.stopPlayback(restoreFreeze);
    if (state.activePlayButton) {
        state.activePlayButton.textContent = "Play Trailer";
    }
    if (state.activeProgressElement) {
        state.activeProgressElement.value = 0;
    }
    state.activeTrailerSequence = null;
    state.activeProgressElement = null;
    state.activePlayButton = null;
}

function createReviewsSection(item) {
    const wrapper = document.createElement("div");
    wrapper.className = "reviews-panel";
    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "btn btn-outline-secondary btn-sm reviews-toggle";
    const headerText = item.reviewHeaderLabel || "Reviews";
    const isExpanded = state.openReviewsSet.has(item.sequenceIndex);
    toggleButton.textContent = `${headerText} (${item.reviews.length})`;
    const listContainer = document.createElement("div");
    listContainer.className = isExpanded ? "reviews-list" : "reviews-list d-none";
    if (item.reviews.length === 0) {
        const emptyNote = document.createElement("p");
        emptyNote.className = "small text-secondary mb-0";
        emptyNote.textContent = "0";
        listContainer.appendChild(emptyNote);
    } else {
        for (let index = 0; index < item.reviews.length; index++) {
            const review = item.reviews[index];
            const card = document.createElement("div");
            card.className = "review-card";
            const header = document.createElement("div");
            header.className = "review-card-header";
            const author = document.createElement("span");
            author.className = "review-author";
            author.textContent = review.author;
            const rating = document.createElement("span");
            rating.className = "review-rating";
            rating.textContent = `${review.rating} / 5`;
            header.appendChild(author);
            header.appendChild(rating);
            const body = document.createElement("p");
            body.className = "review-text";
            body.textContent = review.text;
            card.appendChild(header);
            card.appendChild(body);
            listContainer.appendChild(card);
        }
    }
    toggleButton.addEventListener("click", () => {
        if (state.openReviewsSet.has(item.sequenceIndex)) {
            state.openReviewsSet.delete(item.sequenceIndex);
            listContainer.classList.add("d-none");
        } else {
            state.openReviewsSet.add(item.sequenceIndex);
            listContainer.classList.remove("d-none");
        }
    });
    wrapper.appendChild(toggleButton);
    wrapper.appendChild(listContainer);
    return wrapper;
}

function updateAllSoundButtons() {
    const label = window.TrailerPlayer.isSoundEnabled() ? "Sound On" : "Sound Off";
    const buttons = document.querySelectorAll(".sound-toggle-button");
    for (let index = 0; index < buttons.length; index++) {
        buttons[index].textContent = label;
    }
}

function createTrailerControls(item, canvas, progressElement) {
    const controls = document.createElement("div");
    controls.className = "trailer-controls";
    const playButton = document.createElement("button");
    playButton.type = "button";
    playButton.className = "btn btn-sm view-button-active";
    playButton.textContent = state.activeTrailerSequence === item.sequenceIndex ? "Stop" : "Play Trailer";
    const soundButton = document.createElement("button");
    soundButton.type = "button";
    soundButton.className = "btn btn-outline-secondary btn-sm sound-toggle-button";
    soundButton.textContent = window.TrailerPlayer.isSoundEnabled() ? "Sound On" : "Sound Off";
    playButton.addEventListener("click", (event) => {
        event.stopPropagation();
        if (state.activeTrailerSequence === item.sequenceIndex) {
            clearActiveTrailer(true);
            return;
        }
        clearActiveTrailer(true);
        state.activeTrailerSequence = item.sequenceIndex;
        state.activePlayButton = playButton;
        state.activeProgressElement = progressElement;
        playButton.textContent = "Stop";
        if (progressElement) {
            progressElement.value = 0;
        }
        window.TrailerPlayer.startPlayback(canvas, item.trailer, {
            onProgress: (percent) => {
                if (state.activeProgressElement === progressElement && progressElement) {
                    progressElement.value = percent;
                }
            },
            onEnded: () => {
                if (state.activePlayButton === playButton) {
                    playButton.textContent = "Play Trailer";
                }
                if (state.activeProgressElement === progressElement && progressElement) {
                    progressElement.value = 100;
                }
                state.activeTrailerSequence = null;
                state.activePlayButton = null;
                state.activeProgressElement = null;
            }
        });
    });
    soundButton.addEventListener("click", (event) => {
        event.stopPropagation();
        window.TrailerPlayer.setSoundEnabled(!window.TrailerPlayer.isSoundEnabled());
        updateAllSoundButtons();
    });
    controls.appendChild(playButton);
    controls.appendChild(soundButton);
    return controls;
}

function buildDetailRow(item) {
    const detailRow = document.createElement("tr");
    detailRow.className = "detail-row";
    const cell = document.createElement("td");
    cell.colSpan = 8;
    const panel = document.createElement("div");
    panel.className = "detail-panel";
    const trailerBox = document.createElement("div");
    trailerBox.className = "trailer-box";
    const canvas = document.createElement("canvas");
    canvas.className = "trailer-canvas";
    canvas.dataset.sequenceIndex = String(item.sequenceIndex);
    const progress = document.createElement("progress");
    progress.className = "trailer-progress";
    progress.max = 100;
    progress.value = 0;
    const controls = createTrailerControls(item, canvas, progress);
    controls.appendChild(progress);
    trailerBox.appendChild(canvas);
    trailerBox.appendChild(controls);
    const metadata = document.createElement("div");
    metadata.className = "detail-meta";
    const heading = document.createElement("div");
    heading.className = "detail-heading";
    const title = document.createElement("h2");
    title.className = "detail-title";
    title.textContent = `${item.title} (${item.year})`;
    const indexLabel = document.createElement("span");
    indexLabel.className = "small text-secondary";
    indexLabel.textContent = `#${item.sequenceIndex}`;
    heading.appendChild(title);
    heading.appendChild(indexLabel);
    const facts = document.createElement("div");
    facts.className = "detail-facts";
    const genreItem = document.createElement("span");
    genreItem.textContent = item.genre;
    const directorItem = document.createElement("span");
    directorItem.textContent = item.director;
    const actorsItem = document.createElement("span");
    actorsItem.textContent = item.actors.join(", ");
    facts.appendChild(genreItem);
    facts.appendChild(directorItem);
    facts.appendChild(actorsItem);
    const stats = document.createElement("div");
    stats.className = "detail-stats";
    const likesChip = document.createElement("span");
    likesChip.className = "stat-chip";
    likesChip.textContent = `Likes: ${item.likeCount}`;
    const reviewsChip = document.createElement("span");
    reviewsChip.className = "stat-chip";
    reviewsChip.textContent = `Reviews: ${item.reviews.length}`;
    stats.appendChild(likesChip);
    stats.appendChild(reviewsChip);
    const reviewsSection = createReviewsSection(item);
    metadata.appendChild(heading);
    metadata.appendChild(facts);
    metadata.appendChild(stats);
    metadata.appendChild(reviewsSection);
    panel.appendChild(trailerBox);
    panel.appendChild(metadata);
    cell.appendChild(panel);
    detailRow.appendChild(cell);
    requestAnimationFrame(() => {
        if (canvas.isConnected && state.activeTrailerSequence !== item.sequenceIndex) {
            window.TrailerPlayer.drawFreezeFrame(canvas, item.trailer);
        }
    });
    return detailRow;
}

function renderTableRows() {
    clearActiveTrailer(false);
    elements.moviesTableBody.innerHTML = "";
    for (let index = 0; index < state.items.length; index++) {
        const item = state.items[index];
        const isExpanded = state.expandedSequenceIndex === item.sequenceIndex;
        const row = document.createElement("tr");
        row.className = isExpanded ? "movie-row movie-row-expanded" : "movie-row";
        const indexCell = document.createElement("td");
        indexCell.textContent = String(item.sequenceIndex);
        const titleCell = document.createElement("td");
        titleCell.className = "movie-title-cell";
        titleCell.textContent = item.title;
        const genreCell = document.createElement("td");
        genreCell.textContent = item.genre;
        const yearCell = document.createElement("td");
        yearCell.textContent = String(item.year);
        const directorCell = document.createElement("td");
        directorCell.textContent = item.director;
        const actorsCell = document.createElement("td");
        actorsCell.className = "movie-actors-cell";
        actorsCell.textContent = item.actors.join(", ");
        const likesCell = document.createElement("td");
        likesCell.className = "text-end";
        likesCell.textContent = String(item.likeCount);
        const reviewsCell = document.createElement("td");
        reviewsCell.className = "text-end";
        reviewsCell.textContent = String(item.reviews.length);
        row.appendChild(indexCell);
        row.appendChild(titleCell);
        row.appendChild(genreCell);
        row.appendChild(yearCell);
        row.appendChild(directorCell);
        row.appendChild(actorsCell);
        row.appendChild(likesCell);
        row.appendChild(reviewsCell);
        row.addEventListener("click", () => {
            if (state.expandedSequenceIndex === item.sequenceIndex) {
                state.expandedSequenceIndex = null;
            } else {
                state.expandedSequenceIndex = item.sequenceIndex;
            }
            renderTableRows();
        });
        elements.moviesTableBody.appendChild(row);
        if (isExpanded) {
            elements.moviesTableBody.appendChild(buildDetailRow(item));
        }
    }
    renderPaginationControls();
}

function addPageButton(label, targetPage, disabled, isActive) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = isActive ? "btn view-button-active" : "btn btn-outline-secondary";
    button.textContent = label;
    button.disabled = disabled;
    if (!disabled && !isActive) {
        button.addEventListener("click", () => {
            loadTablePage(targetPage);
        });
    }
    elements.paginationButtons.appendChild(button);
}

function renderPaginationControls() {
    elements.paginationButtons.innerHTML = "";
    elements.jumpPageInput.value = String(state.page);
    addPageButton("Previous", Math.max(1, state.page - 1), state.page <= 1, false);
    const startPage = Math.max(1, state.page - 2);
    const endPage = Math.max(5, state.page + 2);
    if (startPage > 1) {
        addPageButton("1", 1, false, false);
    }
    for (let pageNumber = startPage; pageNumber <= endPage; pageNumber++) {
        addPageButton(String(pageNumber), pageNumber, false, pageNumber === state.page);
    }
    addPageButton("Next", state.page + 1, false, false);
}

function buildGalleryCard(item) {
    const column = document.createElement("div");
    column.className = "col";
    const card = document.createElement("article");
    card.className = "gallery-card";
    const canvas = document.createElement("canvas");
    canvas.className = "poster-canvas";
    canvas.dataset.sequenceIndex = String(item.sequenceIndex);
    const header = document.createElement("div");
    header.className = "gallery-card-header";
    const title = document.createElement("h2");
    title.className = "gallery-card-title";
    title.textContent = item.title;
    const indexBadge = document.createElement("span");
    indexBadge.className = "gallery-card-index";
    indexBadge.textContent = `#${item.sequenceIndex}`;
    header.appendChild(title);
    header.appendChild(indexBadge);
    const meta = document.createElement("p");
    meta.className = "gallery-card-meta";
    meta.textContent = `${item.genre} / ${item.year} / ${item.director}`;
    const actors = document.createElement("p");
    actors.className = "gallery-card-actors";
    actors.textContent = item.actors.join(", ");
    const progress = document.createElement("progress");
    progress.className = "trailer-progress w-100";
    progress.max = 100;
    progress.value = 0;
    const controls = createTrailerControls(item, canvas, progress);
    const stats = document.createElement("div");
    stats.className = "gallery-card-stats";
    const likesText = document.createElement("span");
    likesText.className = "small fw-semibold";
    likesText.textContent = `Likes: ${item.likeCount}`;
    const reviewsText = document.createElement("span");
    reviewsText.className = "small text-secondary";
    reviewsText.textContent = `Reviews: ${item.reviews.length}`;
    stats.appendChild(likesText);
    stats.appendChild(reviewsText);
    const reviewsSection = createReviewsSection(item);
    card.appendChild(canvas);
    card.appendChild(header);
    card.appendChild(meta);
    card.appendChild(actors);
    card.appendChild(controls);
    card.appendChild(progress);
    card.appendChild(stats);
    card.appendChild(reviewsSection);
    column.appendChild(card);
    requestAnimationFrame(() => {
        if (canvas.isConnected && state.activeTrailerSequence !== item.sequenceIndex) {
            window.TrailerPlayer.drawFreezeFrame(canvas, item.trailer);
        }
    });
    return column;
}

async function loadTablePage(targetPage) {
    const safePage = Math.max(1, targetPage);
    state.requestVersion += 1;
    const currentVersion = state.requestVersion;
    showStatus("", false);
    const result = await fetchJson(buildMoviesUrl(safePage));
    if (currentVersion !== state.requestVersion) {
        return;
    }
    if (!result.ok || !result.data || !Array.isArray(result.data.items)) {
        const message = result.data && result.data.message ? result.data.message : "Failed to load movies.";
        showStatus(message, true);
        return;
    }
    state.page = result.data.page;
    state.items = result.data.items;
    renderTableRows();
}

async function loadNextGalleryPage() {
    if (state.galleryLoading || state.viewMode !== "gallery") {
        return;
    }
    state.galleryLoading = true;
    state.galleryError = false;
    elements.galleryRetryButton.classList.add("d-none");
    elements.galleryLoader.classList.remove("d-none");
    const currentVersion = state.requestVersion;
    const nextPage = state.galleryPage + 1;
    const result = await fetchJson(buildMoviesUrl(nextPage));
    if (currentVersion !== state.requestVersion) {
        state.galleryLoading = false;
        return;
    }
    state.galleryLoading = false;
    elements.galleryLoader.classList.add("d-none");
    if (!result.ok || !result.data || !Array.isArray(result.data.items)) {
        state.galleryError = true;
        elements.galleryRetryButton.classList.remove("d-none");
        const message = result.data && result.data.message ? result.data.message : "Failed to load gallery page.";
        showStatus(message, true);
        return;
    }
    showStatus("", false);
    state.galleryPage = result.data.page;
    for (let index = 0; index < result.data.items.length; index++) {
        const item = result.data.items[index];
        state.galleryItems.push(item);
        elements.galleryGrid.appendChild(buildGalleryCard(item));
    }
}

function resetAndReload() {
    clearActiveTrailer(false);
    state.expandedSequenceIndex = null;
    state.openReviewsSet.clear();
    state.page = 1;
    state.galleryPage = 0;
    state.galleryItems = [];
    state.galleryLoading = false;
    state.galleryError = false;
    elements.galleryGrid.innerHTML = "";
    elements.galleryRetryButton.classList.add("d-none");
    if (state.viewMode === "table") {
        loadTablePage(1);
    } else {
        window.scrollTo({ top: 0, behavior: "auto" });
        state.requestVersion += 1;
        loadNextGalleryPage();
    }
}

function switchView(nextMode) {
    if (state.viewMode === nextMode) {
        return;
    }
    clearActiveTrailer(false);
    state.viewMode = nextMode;
    if (nextMode === "table") {
        elements.tableViewButton.classList.add("view-button-active");
        elements.tableViewButton.classList.remove("btn-outline-secondary");
        elements.galleryViewButton.classList.remove("view-button-active");
        elements.galleryViewButton.classList.add("btn-outline-secondary");
        elements.tableSection.classList.remove("d-none");
        elements.gallerySection.classList.add("d-none");
        loadTablePage(state.page);
    } else {
        elements.galleryViewButton.classList.add("view-button-active");
        elements.galleryViewButton.classList.remove("btn-outline-secondary");
        elements.tableViewButton.classList.remove("view-button-active");
        elements.tableViewButton.classList.add("btn-outline-secondary");
        elements.tableSection.classList.add("d-none");
        elements.gallerySection.classList.remove("d-none");
        if (state.galleryPage === 0) {
            state.requestVersion += 1;
            loadNextGalleryPage();
        } else {
            redrawVisibleFreezeFrames();
        }
    }
}

function redrawVisibleFreezeFrames() {
    const activeCanvas = window.TrailerPlayer.getActiveCanvas();
    const list = state.viewMode === "table" ? state.items : state.galleryItems;
    const lookup = new Map();
    for (let index = 0; index < list.length; index++) {
        lookup.set(String(list[index].sequenceIndex), list[index]);
    }
    const canvases = document.querySelectorAll("canvas[data-sequence-index]");
    for (let index = 0; index < canvases.length; index++) {
        const canvas = canvases[index];
        if (canvas === activeCanvas || !canvas.isConnected) {
            continue;
        }
        const matched = lookup.get(canvas.dataset.sequenceIndex);
        if (matched) {
            window.TrailerPlayer.drawFreezeFrame(canvas, matched.trailer);
        }
    }
}

function bindGalleryObserver() {
    if (typeof IntersectionObserver === "undefined") {
        return;
    }
    state.observer = new IntersectionObserver((entries) => {
        for (let index = 0; index < entries.length; index++) {
            if (entries[index].isIntersecting && state.viewMode === "gallery" && !state.galleryError) {
                loadNextGalleryPage();
            }
        }
    }, { rootMargin: "240px" });
    state.observer.observe(elements.gallerySentinel);
}

function bindEvents() {
    elements.localeSelect.addEventListener("change", () => {
        state.locale = elements.localeSelect.value;
        resetAndReload();
    });
    elements.seedInput.addEventListener("input", () => {
        clearTimeout(state.seedDebounceTimer);
        state.seedDebounceTimer = setTimeout(() => {
            state.seed = elements.seedInput.value.trim() || "42";
            resetAndReload();
        }, 200);
    });
    elements.randomSeedButton.addEventListener("click", () => {
        clearTimeout(state.seedDebounceTimer);
        const generated = generateFiftyBitSeed();
        elements.seedInput.value = generated;
        state.seed = generated;
        resetAndReload();
    });
    elements.likesRange.addEventListener("input", () => {
        const value = clampAverage(elements.likesRange.value, state.likes);
        elements.likesInput.value = String(value);
        state.likes = value;
        resetAndReload();
    });
    elements.likesInput.addEventListener("input", () => {
        const value = clampAverage(elements.likesInput.value, state.likes);
        elements.likesRange.value = String(value);
        state.likes = value;
        resetAndReload();
    });
    elements.reviewsRange.addEventListener("input", () => {
        const value = clampAverage(elements.reviewsRange.value, state.reviews);
        elements.reviewsInput.value = String(value);
        state.reviews = value;
        resetAndReload();
    });
    elements.reviewsInput.addEventListener("input", () => {
        const value = clampAverage(elements.reviewsInput.value, state.reviews);
        elements.reviewsRange.value = String(value);
        state.reviews = value;
        resetAndReload();
    });
    elements.tableViewButton.addEventListener("click", () => {
        switchView("table");
    });
    elements.galleryViewButton.addEventListener("click", () => {
        switchView("gallery");
    });
    elements.jumpPageButton.addEventListener("click", () => {
        const parsed = parseInt(elements.jumpPageInput.value, 10);
        if (!Number.isNaN(parsed) && parsed >= 1) {
            loadTablePage(parsed);
        }
    });
    elements.jumpPageInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            const parsed = parseInt(elements.jumpPageInput.value, 10);
            if (!Number.isNaN(parsed) && parsed >= 1) {
                loadTablePage(parsed);
            }
        }
    });
    elements.galleryRetryButton.addEventListener("click", () => {
        loadNextGalleryPage();
    });
    window.addEventListener("resize", () => {
        clearTimeout(state.resizeTimer);
        state.resizeTimer = setTimeout(() => {
            redrawVisibleFreezeFrames();
        }, 140);
    });
}

async function initializeApp() {
    bindEvents();
    bindGalleryObserver();
    const result = await fetchJson("api/locales");
    if (!result.ok || !Array.isArray(result.data) || result.data.length === 0) {
        showStatus("Failed to load locale definitions.", true);
        return;
    }
    state.locales = result.data;
    elements.localeSelect.innerHTML = "";
    for (let index = 0; index < state.locales.length; index++) {
        const option = document.createElement("option");
        option.value = state.locales[index].code;
        option.textContent = state.locales[index].displayName;
        elements.localeSelect.appendChild(option);
    }
    state.locale = state.locales[0].code;
    elements.localeSelect.value = state.locale;
    loadTablePage(1);
}

initializeApp();
