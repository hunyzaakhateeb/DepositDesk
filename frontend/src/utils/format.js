export const money = new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2
}).format;
const calendarDate = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium", timeZone: "UTC"
});
const eventDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

export const formatDate = (value, calendar = false) => {
    const date = value && new Date(value);
    return date && Number.isFinite(+date) ? (calendar ? calendarDate : eventDate).format(date) : "—";
};

export function comparisonRows(records) {
    const rows = new Map();
    for (const inspection of records) {
        const field = inspection.type === "Move-in" ? "before" : "after";
        for (const room of inspection.rooms) {
            const key = room.roomName.trim().toLowerCase();
            const row = rows.get(key) ?? { key, name: room.roomName };
            row[field] = room;
            rows.set(key, row);
        }
    }
    return [...rows.values()];
}
