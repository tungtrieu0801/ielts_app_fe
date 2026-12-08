import { lookupWordApi } from "../../services/translationApi.js";

const CACHE_STORAGE_KEY = "ielts_word_vi_cache_v1";
const MAX_CACHE_ENTRIES = 500;

const memoryCache = new Map();
const inFlightRequests = new Map();
let cacheLoaded = false;

const loadPersistedCache = () => {
    if (cacheLoaded) return;
    cacheLoaded = true;
    try {
        const raw = localStorage.getItem(CACHE_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
            Object.entries(parsed).forEach(([k, v]) => {
                if (typeof v === "string" && v.trim()) {
                    memoryCache.set(k, v);
                }
            });
        }
    } catch {
        // Ignore storage read errors
    }
};

const persistCacheEntry = (key, value) => {
    memoryCache.set(key, value);
    if (memoryCache.size > MAX_CACHE_ENTRIES) {
        const oldestKey = memoryCache.keys().next().value;
        if (oldestKey !== undefined) {
            memoryCache.delete(oldestKey);
        }
    }
    try {
        const obj = Object.fromEntries(memoryCache.entries());
        localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
    } catch {
        // Ignore storage quota/access errors
    }
};

const fetchJsonWithTimeout = async (url, timeoutMs = 2500) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    } finally {
        clearTimeout(timer);
    }
};

/**
 * Parse raw synonyms/antonyms (array or comma/semicolon-separated string)
 * into normalized unique items with optional embedded meaning in parentheses.
 */
export const parseWordRelations = (raw) => {
    const tokens = Array.isArray(raw)
        ? raw.flatMap((item) => (typeof item === "string" ? item.split(/[;,]/) : []))
        : typeof raw === "string"
            ? raw.split(/[;,]/)
            : [];

    const seen = new Set();
    const items = [];

    const PLACEHOLDER_TOKENS = new Set([
        "-", "--", "–", "—", "none", "n/a", "na", "null", "undefined", "nothing", "không", "không có",
    ]);

    for (const token of tokens) {
        const trimmed = String(token || "").trim();
        if (!trimmed || PLACEHOLDER_TOKENS.has(trimmed.toLowerCase())) continue;

        let word = trimmed;
        let embeddedMeaning = "";

        const parenMatch = trimmed.match(/^(.+?)\s*\(([^)]+)\)$/);
        if (parenMatch) {
            const candidateWord = parenMatch[1].trim();
            const candidateNote = parenMatch[2].trim();
            const isPosTag = /^(n|v|adj|adv|prep|conj|pron|det|n\.|v\.|adj\.|adv\.|noun|verb|adjective|adverb)$/i.test(candidateNote);
            if (!isPosTag && candidateWord) {
                word = candidateWord;
                embeddedMeaning = candidateNote;
            }
        }

        if (!/[a-zA-Z0-9\u00C0-\u024F]/.test(word)) continue;

        const key = word.toLowerCase();
        if (!key || PLACEHOLDER_TOKENS.has(key) || seen.has(key)) continue;
        seen.add(key);

        items.push({ word, key, embeddedMeaning });
    }

    return items;
};

export const getCachedTranslation = (term, localDictionary = null) => {
    loadPersistedCache();
    const cleanKey = String(term || "").trim().toLowerCase();
    if (!cleanKey) return "";

    if (localDictionary instanceof Map && localDictionary.has(cleanKey)) {
        return localDictionary.get(cleanKey);
    }
    return memoryCache.get(cleanKey) || "";
};

const isUsefulTranslation = (translated, source) => {
    if (!translated || typeof translated !== "string") return false;
    const cleanTranslated = translated.trim();
    if (!cleanTranslated) return false;
    if (cleanTranslated.toLowerCase() === source.toLowerCase()) return false;
    return true;
};

/**
 * Resolve English -> Vietnamese meaning using local cache, free translation endpoints,
 * and backend `/translation/lookup-word` fallback.
 */
export const translateEnglishToVietnamese = async (term, localDictionary = null) => {
    const cleanWord = String(term || "").trim();
    const cleanKey = cleanWord.toLowerCase();
    if (!cleanKey) return "";

    const cached = getCachedTranslation(cleanKey, localDictionary);
    if (cached) return cached;

    if (inFlightRequests.has(cleanKey)) {
        return inFlightRequests.get(cleanKey);
    }

    const requestPromise = (async () => {
        const encoded = encodeURIComponent(cleanWord);

        // 1. Google GTX API
        const gtx = await fetchJsonWithTimeout(
            `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t&q=${encoded}`,
            2500
        );
        if (Array.isArray(gtx?.[0])) {
            const text = gtx[0].map((item) => item?.[0] || "").join("").trim();
            if (isUsefulTranslation(text, cleanWord)) {
                persistCacheEntry(cleanKey, text);
                return text;
            }
        }

        // 2. Google Clients5 API
        const clients5 = await fetchJsonWithTimeout(
            `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=vi&q=${encoded}`,
            2500
        );
        const c5Text = typeof clients5 === "string"
            ? clients5
            : Array.isArray(clients5)
                ? (typeof clients5[0] === "string" ? clients5[0] : clients5[0]?.[0])
                : "";
        if (isUsefulTranslation(c5Text, cleanWord)) {
            const normalized = c5Text.trim();
            persistCacheEntry(cleanKey, normalized);
            return normalized;
        }

        // 3. MyMemory Free API
        const myMemory = await fetchJsonWithTimeout(
            `https://api.mymemory.translated.net/get?q=${encoded}&langpair=en|vi`,
            2500
        );
        const mmText = myMemory?.responseData?.translatedText;
        if (
            isUsefulTranslation(mmText, cleanWord) &&
            !mmText.includes("MYMEMORY WARNING")
        ) {
            const normalized = mmText.trim();
            persistCacheEntry(cleanKey, normalized);
            return normalized;
        }

        // 4. Backend fallback (/translation/lookup-word)
        try {
            const res = await lookupWordApi(cleanWord);
            if (isUsefulTranslation(res?.translation, cleanWord)) {
                const normalized = res.translation.trim();
                persistCacheEntry(cleanKey, normalized);
                return normalized;
            }
        } catch {
            // Ignore backend fallback errors
        }

        return "";
    })();

    inFlightRequests.set(cleanKey, requestPromise);
    try {
        return await requestPromise;
    } finally {
        inFlightRequests.delete(cleanKey);
    }
};
