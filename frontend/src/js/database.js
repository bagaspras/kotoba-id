
import initSqlJs from "sql.js";

let db = null;

// ========================================
// INISIALISASI DATABASE SQLITE
// ========================================

export async function initDatabase() {
    if (db) return db;

    const SQL = await initSqlJs({
        locateFile: () => "/lib/sql-wasm.wasm"
    });

    const response = await fetch("/kotoba.db");

    if (!response.ok) {
        throw new Error(
            `Gagal memuat database: HTTP ${response.status}`
        );
    }

    const buffer = await response.arrayBuffer();

    db = new SQL.Database(new Uint8Array(buffer));

    console.log("KotobaID SQLite berhasil dimuat.");

    return db;
}

// ========================================
// PARSING JSON
// ========================================

function parseJSON(value) {
    if (!value) return value;

    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
}

// ========================================
// FORMAT DATA KOSAKATA
// ========================================

function formatVocabulary(row) {
    return {
        id: row[0],
        expression: row[1],
        reading: row[2],
        romaji: row[3],
        meaning: parseJSON(row[4]),
        part_of_speech: parseJSON(row[5]),
        levels: row[6]
            ? row[6].split(",")
            : []
    };
}

// ========================================
// PENCARIAN KOSAKATA
// ========================================

export function searchVocabulary(keyword, level = null) {
    if (!db) {
        throw new Error("Database belum diinisialisasi.");
    }

    if (!keyword || !keyword.trim()) {
        return [];
    }

    let sql = `
        SELECT
            v.id,
            v.expression,
            v.reading,
            v.romaji,
            v.meaning,
            v.part_of_speech,
            GROUP_CONCAT(DISTINCT l.level) AS levels

        FROM vocabularies v

        LEFT JOIN vocabulary_levels vl
            ON v.id = vl.vocabulary_id

        LEFT JOIN jlpt_levels l
            ON vl.level_id = l.id

        WHERE (
            v.expression LIKE ?
            OR v.reading LIKE ?
            OR v.romaji LIKE ?
        )
    `;

    const term = `%${keyword.trim()}%`;

    const params = [
        term,
        term,
        term
    ];

    if (level) {
        sql += ` AND l.level = ?`;
        params.push(level.toUpperCase());
    }

    sql += `
        GROUP BY v.id

        ORDER BY
            CASE
                WHEN v.expression = ? THEN 0
                WHEN v.reading = ? THEN 1
                ELSE 2
            END

        LIMIT 50
    `;

    params.push(
        keyword.trim(),
        keyword.trim()
    );

    const result = db.exec(sql, params);

    if (!result.length) {
        return [];
    }

    return result[0].values.map(formatVocabulary);
}

// ========================================
// MENGAMBIL KOSAKATA BERDASARKAN JLPT
// ========================================

export function getVocabularyByLevel(
    level,
    limit = 1000,
    offset = 0
) {
    if (!db) {
        throw new Error("Database belum diinisialisasi.");
    }

    const normalizedLevel = level.toUpperCase();

    if (!["N5", "N4"].includes(normalizedLevel)) {
        throw new Error("Level JLPT harus N5 atau N4.");
    }

    const result = db.exec(`
        SELECT
            v.id,
            v.expression,
            v.reading,
            v.romaji,
            v.meaning,
            v.part_of_speech,
            GROUP_CONCAT(DISTINCT l.level) AS levels

        FROM vocabularies v

        JOIN vocabulary_levels vl
            ON v.id = vl.vocabulary_id

        JOIN jlpt_levels l
            ON vl.level_id = l.id

        WHERE l.level = ?

        GROUP BY v.id

        ORDER BY v.expression ASC

        LIMIT ? OFFSET ?
    `, [
        normalizedLevel,
        limit,
        offset
    ]);

    if (!result.length) {
        return [];
    }

    return result[0].values.map(formatVocabulary);
}

// ========================================
// DETAIL KOSAKATA BERDASARKAN ID
// ========================================

export function getVocabularyById(id) {
    if (!db) {
        throw new Error("Database belum diinisialisasi.");
    }

    const result = db.exec(`
        SELECT
            v.id,
            v.expression,
            v.reading,
            v.romaji,
            v.meaning,
            v.part_of_speech,
            GROUP_CONCAT(DISTINCT l.level) AS levels

        FROM vocabularies v

        LEFT JOIN vocabulary_levels vl
            ON v.id = vl.vocabulary_id

        LEFT JOIN jlpt_levels l
            ON vl.level_id = l.id

        WHERE v.id = ?

        GROUP BY v.id
    `, [id]);

    if (!result.length || !result[0].values.length) {
        return null;
    }

    return formatVocabulary(result[0].values[0]);
}

// ========================================
// STATISTIK DATABASE
// ========================================

export function getDatabaseStats() {
    if (!db) {
        throw new Error("Database belum diinisialisasi.");
    }

    const total = db.exec(`
        SELECT COUNT(*) FROM vocabularies
    `);

    const levels = db.exec(`
        SELECT
            l.level,
            COUNT(DISTINCT vl.vocabulary_id)
        FROM jlpt_levels l
        LEFT JOIN vocabulary_levels vl
            ON l.id = vl.level_id
        GROUP BY l.id
    `);

    return {
        totalVocabulary: total[0].values[0][0],
        levels: Object.fromEntries(
            levels[0].values.map(row => [
                row[0],
                row[1]
            ])
        )
    };
}

