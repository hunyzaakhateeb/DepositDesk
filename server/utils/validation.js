const { isValidObjectId } = require("mongoose");

function text(value, max) {
    return typeof value === "string" && value.trim().length <= max
        ? value.trim() : null;
}

function email(value) {
    const normalized = text(value, 254)?.toLowerCase();
    return /^\S+@[^\s@]+\.[^\s@]+$/.test(normalized || "") &&
        normalized.split("@").length === 2 ? normalized : null;
}

function money(value) {
    if (!["number", "string"].includes(typeof value) ||
        !/^\d+(\.\d{1,2})?$/.test(String(value).trim())) return null;
    const amount = Number(value);
    return Number.isSafeInteger(Math.round(amount * 100)) ? amount : null;
}

function date(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const result = new Date(value);
    return Number.isFinite(+result) && result.toISOString().startsWith(value) ? result : null;
}

function validId(value) {
    return typeof value === "string" && isValidObjectId(value);
}

module.exports = { text, email, money, date, validId };
