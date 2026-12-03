import "./style.css";

import {
    initDatabase,
    searchVocabulary,
    getVocabularyByLevel,
    getVocabularyById
} from "./js/database.js";

const app = document.querySelector("#app");

let selectedLevel = "";
let searchTimeout = null;

// Escape HTML agar data kamus tidak dieksekusi sebagai HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Mengambil arti dari struktur JSON JIDict
function extractGlossary(value, result = []) {
    if (Array.isArray(value)) {
        value.forEach(item => extractGlossary(item, result));
        return result;
    }

    if (!value || typeof value !== "object") {
        return result;
    }

    // Mengambil teks arti
    if (
        value.data?.content === "gloss" &&
        typeof value.content === "string"
    ) {
        result.push(value.content);
    }

    // Membaca elemen bertingkat
    if (Array.isArray(value.content)) {
        value.content.forEach(item =>
            extractGlossary(item, result)
        );
    }

    return result;
}


function toRomaji(text = "") {
    if (!text) return "";

    // Ubah katakana menjadi hiragana
    const kana = text.replace(/[\u30A1-\u30F6]/g, char =>
        String.fromCharCode(char.charCodeAt(0) - 0x60)
    );

    const map = {
        "あ":"a", "い":"i", "う":"u", "え":"e", "お":"o",
        "か":"ka", "き":"ki", "く":"ku", "け":"ke", "こ":"ko",
        "さ":"sa", "し":"shi", "す":"su", "せ":"se", "そ":"so",
        "た":"ta", "ち":"chi", "つ":"tsu", "て":"te", "と":"to",
        "な":"na", "に":"ni", "ぬ":"nu", "ね":"ne", "の":"no",
        "は":"ha", "ひ":"hi", "ふ":"fu", "へ":"he", "ほ":"ho",
        "ま":"ma", "み":"mi", "む":"mu", "め":"me", "も":"mo",
        "や":"ya", "ゆ":"yu", "よ":"yo",
        "ら":"ra", "り":"ri", "る":"ru", "れ":"re", "ろ":"ro",
        "わ":"wa", "を":"o", "ん":"n",
        "が":"ga", "ぎ":"gi", "ぐ":"gu", "げ":"ge", "ご":"go",
        "ざ":"za", "じ":"ji", "ず":"zu", "ぜ":"ze", "ぞ":"zo",
        "だ":"da", "ぢ":"ji", "づ":"zu", "で":"de", "ど":"do",
        "ば":"ba", "び":"bi", "ぶ":"bu", "べ":"be", "ぼ":"bo",
        "ぱ":"pa", "ぴ":"pi", "ぷ":"pu", "ぺ":"pe", "ぽ":"po",
        "ゔ":"vu",

        "きゃ":"kya", "きゅ":"kyu", "きょ":"kyo",
        "しゃ":"sha", "しゅ":"shu", "しょ":"sho",
        "ちゃ":"cha", "ちゅ":"chu", "ちょ":"cho",
        "にゃ":"nya", "にゅ":"nyu", "にょ":"nyo",
        "ひゃ":"hya", "ひゅ":"hyu", "ひょ":"hyo",
        "みゃ":"mya", "みゅ":"myu", "みょ":"myo",
        "りゃ":"rya", "りゅ":"ryu", "りょ":"ryo",
        "ぎゃ":"gya", "ぎゅ":"gyu", "ぎょ":"gyo",
        "じゃ":"ja", "じゅ":"ju", "じょ":"jo",
        "びゃ":"bya", "びゅ":"byu", "びょ":"byo",
        "ぴゃ":"pya", "ぴゅ":"pyu", "ぴょ":"pyo"
    };

    let result = "";

    for (let i = 0; i < kana.length; i++) {
        const current = kana[i];
        const next = kana[i + 1] || "";

        // Tanda vokal panjang katakana
        if (current === "ー") {
            const vowels = result.match(/[aeiou](?=[^aeiou]*$)/);
            if (vowels) result += vowels[0];
            continue;
        }

        // Konsonan ganda dari っ
        if (current === "っ") {
            const nextSound = map[kana.slice(i + 1, i + 3)] || map[next] || "";
            if (nextSound) {
                result += nextSound.startsWith("ch")
                    ? "t"
                    : /^[bcdfghjklmnpqrstvwxyz]/.test(nextSound)
                        ? nextSound[0]
                        : "";
            }
            continue;
        }

        // Gabungan huruf kecil seperti きゃ
        const pair = current + next;

        if (map[pair]) {
            result += map[pair];
            i++;
            continue;
        }

        // ん menjadi n' sebelum vokal atau y
        if (current === "ん" && /^[あいうえおやゆよ]/.test(next)) {
            result += "n'";
            continue;
        }

        result += map[current] ?? current;
    }

    return result;
}


// Mengubah data arti menjadi teks
function formatMeaning(value) {
    const meanings = extractGlossary(value);

    if (meanings.length > 0) {
        return meanings.join("; ");
    }

    if (typeof value === "string") {
        return value;
    }

    return "Arti belum tersedia.";
}


// Menerjemahkan kode part of speech JMdict ke bahasa Indonesia
function formatPartOfSpeech(value) {
    if (!value) return [];

    let codes = [];

    // Database menyimpan kelas kata dalam format JSON
    if (Array.isArray(value)) {
        codes = value;
    } else {
        try {
            const parsed = JSON.parse(value);
            codes = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
            codes = [value];
        }
    }

    const labels = {
        // Kata benda
        "n": "Kata benda",
        "n-adv": "Kata benda / keterangan",
        "n-suf": "Akhiran kata benda",
        "n-pref": "Awalan kata benda",
        "pn": "Kata ganti",
        "num": "Kata bilangan",
        "ctr": "Kata satuan",

        // Kata kerja
        "v1": "Kata kerja ichidan",
        "v1-s": "Kata kerja ichidan khusus",
        "v5u": "Kata kerja godan",
        "v5r": "Kata kerja godan",
        "v5k": "Kata kerja godan",
        "v5s": "Kata kerja godan",
        "v5t": "Kata kerja godan",
        "v5n": "Kata kerja godan",
        "v5m": "Kata kerja godan",
        "v5b": "Kata kerja godan",
        "v5g": "Kata kerja godan",
        "v5aru": "Kata kerja godan khusus",
        "v5r-i": "Kata kerja godan tidak beraturan",
        "vk": "Kata kerja kuru",
        "vs": "Kata kerja suru",
        "vs-i": "Kata kerja suru tidak beraturan",

        // Kata sifat
        "adj-i": "Kata sifat -i",
        "adj-ix": "Kata sifat -i tidak beraturan",
        "adj-na": "Kata sifat -na",
        "adj-no": "Kata sifat no",
        "adj-pn": "Kata sifat sebelum kata benda",
        "adj-f": "Kata sifat formal",
        "aux-adj": "Kata sifat bantu",

        // Keterangan dan lainnya
        "adv": "Kata keterangan",
        "adv-to": "Kata keterangan (to)",
        "conj": "Kata penghubung",
        "int": "Kata seru",
        "exp": "Ungkapan",
        "prt": "Partikel",
        "aux": "Kata bantu",
        "aux-v": "Kata kerja bantu",
        "pref": "Awalan",
        "suf": "Akhiran"
    };

    return [...new Set(codes)]
        .map(code => labels[code])
        .filter(Boolean);
}

// Membuat tampilan chip kelas kata
function renderPartOfSpeech(value) {
    const labels = formatPartOfSpeech(value);

    if (labels.length === 0) {
        return '<span class="pos-empty">Belum tersedia</span>';
    }

    return `
        <div class="pos-list">
            ${labels.map(label => `
                <span class="pos-chip">${escapeHTML(label)}</span>
            `).join("")}
        </div>
    `;
}


// Tampilan awal
function renderApp() {
    app.innerHTML = `
        <header class="header">
            <div class="brand">
                <span class="brand-icon">日</span>
                <div>
                    <h1>KotobaID</h1>
                    <p>Kamus Jepang - Indonesia</p>
                </div>
            </div>

            <span id="database-status" class="status">
                Menghubungkan database...
            </span>
        </header>

        <main class="container">
            <section class="hero">
                <span class="eyebrow">JAPANESE DICTIONARY</span>
                <h2>Siap belajar dan bertumbuh.</h2>
                <p>
                    Cari kosakata bahasa Jepang,
                    pelajari reading dan artinya.
                </p>
            </section>

            <section class="search-section">
                <div class="search-box">
                    <span class="search-icon">⌕</span>
                    <input
                        type="search"
                        id="search-input"
                        placeholder="Cari Jepang, romaji, atau arti bahasa Indonesia..."
                        autocomplete="off"
                    >
                    <button id="clear-search" type="button">×</button>
                </div>

                <div class="filters">
                    <button class="filter active" data-level="">
                        Semua
                    </button>
                    <button class="filter" data-level="N5">
                        JLPT N5
                    </button>
                    <button class="filter" data-level="N4">
                        JLPT N4
                    </button>
                </div>
            </section>

            <section class="results-section">
                <div class="results-header">
                    <h3 id="results-title">Mulai pencarian</h3>
                    <span id="results-count"></span>
                </div>

                <div id="results">
                    <div class="empty-state">
                        <div class="empty-icon">あ</div>
                        <h3>Siap belajar bahasa Jepang?</h3>
                        <p>
                            Masukkan kata Jepang atau romaji
                            untuk mulai mencari.
                        </p>
                    </div>
                </div>
            </section>
        </main>

        <footer class="footer">
            <div class="footer-brand">
                <span class="footer-name">KotobaID</span>
                <span class="footer-description">
                    Kamus bahasa Jepang - Indonesia
                </span>
            </div>

            <div class="footer-credit">
                <span>Dikembangkan oleh</span>
                <strong>Rizki Bagas Prasongko</strong>
                 <span>© 2026 Kotoba ID</span>
            </div>
        </footer>         
                

        <div id="detail-modal" class="modal hidden">
            <div class="modal-content">
                <button id="close-modal" class="close-modal">
                    ×
                </button>
                <div id="detail-content"></div>
            </div>
        </div>
    `;
}

// Menampilkan hasil pencarian
function renderResults(results) {
    const container = document.querySelector("#results");
    const title = document.querySelector("#results-title");
    const count = document.querySelector("#results-count");

    count.textContent = `${results.length} hasil`;

    if (!results.length) {
        title.textContent = "Tidak ditemukan";

        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">?</div>
                <h3>Kosakata tidak ditemukan</h3>
                <p>Coba kata lain atau ubah filter JLPT.</p>
            </div>
        `;

        return;
    }

    title.textContent = "Hasil pencarian";

    container.innerHTML = results.map(item => `
        <article class="word-card" data-id="${item.id}">
            <div class="word-main">
                <div>
                    <h3 class="word-expression">
                        ${escapeHTML(item.expression)}
                    </h3>

                    <p class="word-reading">
                        ${escapeHTML(item.reading || "-")}
                    </p>

                    <p class="word-romaji">
                        ${escapeHTML(item.romaji || toRomaji(item.reading))}
                    </p>

                    <p class="word-meaning">
                        ${escapeHTML(formatMeaning(item.meaning))}
                    </p>
                </div>

                <div class="word-meta">
                    ${(item.levels || []).map(level => `
                        <span class="level-tag">
                            ${escapeHTML(level)}
                        </span>
                    `).join("")}
                </div>
            </div>
        </article>
    `).join("");

    container.querySelectorAll(".word-card").forEach(card => {
        card.addEventListener("click", () => {
            showDetail(Number(card.dataset.id));
        });
    });
}

// Melakukan pencarian
function performSearch() {
    const keyword = document
        .querySelector("#search-input")
        .value.trim();

    if (!keyword) {
        document.querySelector("#results-title").textContent =
            "Mulai pencarian";

        document.querySelector("#results-count").textContent = "";

        document.querySelector("#results").innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">あ</div>
                <h3>Siap belajar bahasa Jepang?</h3>
                <p>Masukkan kata untuk mulai mencari.</p>
            </div>
        `;

        return;
    }

    try {
        const results = searchVocabulary(keyword, selectedLevel);
        renderResults(results);
    } catch (error) {
        showError(error.message);
    }
}

// Menampilkan daftar berdasarkan level
function showLevelVocabulary(level) {
    selectedLevel = level;

    document.querySelectorAll(".filter").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.level === level
        );
    });

    const results = getVocabularyByLevel(level || "N5");

    if (!level) {
        document.querySelector("#results-title").textContent =
            "Pilih kata untuk mulai mencari";

        document.querySelector("#results").innerHTML = `
            <div class="empty-state">
                <h3>Semua level tersedia</h3>
                <p>Gunakan pencarian untuk menemukan kosakata.</p>
            </div>
        `;

        document.querySelector("#results-count").textContent = "";
        return;
    }

    renderResults(results);
    document.querySelector("#results-title").textContent =
        `Kosakata ${level}`;
}

// Menampilkan detail kosakata

// Menampilkan detail kosakata
function showDetail(id) {
    const item = getVocabularyById(id);

    if (!item) return;

    const modal = document.querySelector("#detail-modal");
    const content = document.querySelector("#detail-content");

    content.innerHTML = `
        <span class="detail-label">VOCABULARY DETAIL</span>

        <h2 class="detail-expression">
            ${escapeHTML(item.expression)}
        </h2>

        ${item.reading && item.reading !== item.expression ? `
            <p class="detail-reading">
                ${escapeHTML(item.reading)}
            </p>
        ` : ""}

        <div class="detail-divider"></div>

        <div class="detail-row">
            <span>Arti</span>
            <strong>${escapeHTML(formatMeaning(item.meaning))}</strong>
        </div>

        <div class="detail-row">
            <span>Romaji</span>
            <strong>${escapeHTML(item.romaji || toRomaji(item.reading))}</strong>
        </div>

        <div class="detail-row">
            <span>Kelas Kata</span>
            <strong>${escapeHTML(formatPartOfSpeech(item.part_of_speech).join(", ") || "-")}</strong>
        </div>

        <div class="detail-row">
            <span>JLPT</span>
            <strong>${escapeHTML((item.levels || []).join(", ") || "-")}</strong>
        </div>
    `;

    modal.classList.remove("hidden");
}


// Menampilkan error
function showError(message) {
    const container = document.querySelector("#results");

    container.innerHTML = `
        <div class="error-state">
            <h3>Terjadi kesalahan</h3>
            <p>${escapeHTML(message)}</p>
        </div>
    `;
}

// Event listener
function setupEvents() {
    const input = document.querySelector("#search-input");

    input.addEventListener("input", () => {
        clearTimeout(searchTimeout);

        searchTimeout = setTimeout(() => {
            performSearch();
        }, 200);
    });

    document.querySelector("#clear-search").addEventListener(
        "click",
        () => {
            input.value = "";
            performSearch();
            input.focus();
        }
    );

    document.querySelectorAll(".filter").forEach(button => {
        button.addEventListener("click", () => {
            selectedLevel = button.dataset.level;

            document.querySelectorAll(".filter").forEach(item => {
                item.classList.toggle("active", item === button);
            });

            if (input.value.trim()) {
                performSearch();
            } else if (selectedLevel) {
                const results = getVocabularyByLevel(selectedLevel);
                renderResults(results);
                document.querySelector("#results-title").textContent =
                    `Kosakata ${selectedLevel}`;
            } else {
                document.querySelector("#results-title").textContent =
                    "Mulai pencarian";
                document.querySelector("#results-count").textContent = "";
                document.querySelector("#results").innerHTML = `
                    <div class="empty-state">
                        <h3>Semua level tersedia</h3>
                        <p>Masukkan kata untuk mulai mencari.</p>
                    </div>
                `;
            }
        });
    });

    document.querySelector("#close-modal").addEventListener(
        "click",
        () => {
            document.querySelector("#detail-modal")
                .classList.add("hidden");
        }
    );

    document.querySelector("#detail-modal").addEventListener(
        "click",
        event => {
            if (event.target.id === "detail-modal") {
                event.currentTarget.classList.add("hidden");
            }
        }
    );
}

// Inisialisasi aplikasi
async function startApp() {
    renderApp();
    setupEvents();

    const status = document.querySelector("#database-status");

    try {
        await initDatabase();

        status.textContent = "● Database aktif";
        status.classList.add("online");

        console.log("KotobaID siap digunakan.");

    } catch (error) {
        status.textContent = "Database gagal dimuat";
        status.classList.add("offline");

        showError(error.message);

        console.error("Database error:", error);
    }
}

startApp();

