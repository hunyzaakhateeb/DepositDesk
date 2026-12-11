import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import api, { photoUrl } from "../services/api";
import { comparisonRows, formatDate, money } from "./format";

const margin = 16;
const green = [28, 66, 50];
const muted = [83, 101, 91];
const inr = value => value == null ? "—" : money(value).replace("₹", "INR ");
const contact = person => [person?.name, person?.email, person?.phone].filter(Boolean).join(" · ") || "Unavailable";

async function photo(tenancyId, filename) {
    const { data } = await api.get(photoUrl(tenancyId, filename), { responseType: "blob" });
    const bitmap = await createImageBitmap(data);
    try {
        const ratio = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
        canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
        const context = canvas.getContext("2d");
        context.fillStyle = "white";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return { url: canvas.toDataURL("image/jpeg", 0.8), ratio: canvas.width / canvas.height };
    } finally {
        bitmap.close();
    }
}

export async function generateReport({ tenancy, landlord, tenant, inspections, deposit }) {
    const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
    const height = pdf.internal.pageSize.getHeight();
    const width = pdf.internal.pageSize.getWidth();
    const contentWidth = width - margin * 2;
    const completed = tenancy.status === "Completed" && deposit?.refundStatus === "Refunded";
    let y = 28;

    function section(title, needed = 24) {
        if (y + needed > height - 19) {
            pdf.addPage();
            y = 28;
        }
        pdf.setFont("helvetica", "bold").setFontSize(12).setTextColor(...green);
        pdf.text(title, margin, y);
        y += 5;
    }

    function table(title, headings, rows) {
        section(title);
        autoTable(pdf, {
            startY: y, head: [headings], body: rows,
            margin: { top: 27, bottom: 19, left: margin, right: margin },
            styles: { font: "helvetica", fontSize: 9, cellPadding: 3, overflow: "linebreak", valign: "top" },
            headStyles: { fillColor: green, textColor: 255 },
            alternateRowStyles: { fillColor: [242, 246, 241] },
            rowPageBreak: "avoid"
        });
        y = pdf.lastAutoTable.finalY + 10;
    }

    pdf.setFont("helvetica", "bold").setFontSize(24).setTextColor(...green);
    pdf.text("Rental handover report", margin, y);
    y += 8;
    pdf.setFont("helvetica", "normal").setFontSize(10).setTextColor(...muted);
    pdf.text(`${completed ? "Completed settlement" : "Provisional settlement"}  |  Generated ${formatDate(new Date())}`, margin, y);
    y += 12;

    table("Property and tenancy", ["Field", "Details"], [
        ["Property", tenancy.property.name], ["Address", tenancy.property.address],
        ["Landlord", contact(landlord)], ["Tenant", contact(tenant)],
        ["Start date", formatDate(tenancy.startDate, true)], ["End date", formatDate(tenancy.endDate, true)],
        ["Tenancy status", tenancy.status]
    ]);

    table("Deposit and refund", ["Field", "Details"], [
        ["Original security deposit", inr(deposit?.amount)], ["Total accepted deductions", inr(deposit?.totalDeductions)],
        ["Final refundable amount", inr(deposit?.refundAmount)],
        ["Refund status", deposit?.refundStatus ?? "No deposit recorded"],
        ["Payment reference", deposit?.paymentReference || (deposit?.refundDate && deposit.refundAmount === 0 ? "No payment required" : "—")], ["Refund date", formatDate(deposit?.refundDate)]
    ]);

    table("Deduction decisions", ["Reason", "Amount", "Status", "Dispute reason"],
        deposit?.deductions.length ? deposit.deductions.map(item =>
            [item.reason, inr(item.amount), item.status, item.reviewNote || "—"]) : [["No deductions recorded", "—", "—", "—"]]);

    for (const type of ["Move-in", "Move-out"]) {
        const inspection = inspections.find(item => item.type === type);
        table(`${type} inspection`, ["Field", "Details"], inspection ? [
            ["Status", inspection.status], ["Recorded", formatDate(inspection.createdAt)],
            ["Notes", inspection.notes || "—"], ["Dispute reason", inspection.reviewNote || "—"]
        ] : [["Status", "Not recorded"]]);
        if (inspection?.rooms.length) table(`${type} room records`, ["Room", "Condition", "Notes"],
            inspection.rooms.map(room => [room.roomName, room.condition, room.description || "—"]));
    }

    const comparison = comparisonRows(inspections);
    const condition = room => room ? [room.condition, room.description].filter(Boolean).join("\n") : "Not recorded";
    table("Room-wise condition comparison", ["Room", "Move-in", "Move-out", "Rating comparison"],
        comparison.length ? comparison.map(({ name, before, after }) => [
            name, condition(before), condition(after),
            before && after ? before.condition === after.condition ? "Same rating" : "Rating changed" : "Incomplete"
        ]) : [["No rooms recorded", "—", "—", "—"]]);

    const evidence = [
        ...inspections.flatMap(item => item.rooms.flatMap(room =>
            room.photos.map((filename, index) => ({ filename, label: `${item.type} · ${room.roomName} · Photo ${index + 1}` })))),
        ...(deposit?.deductions ?? []).flatMap(item => (item.evidence ?? []).map((filename, index) =>
            ({ filename, label: `Deduction · ${item.reason} · Photo ${index + 1}` })))
    ];
    let missing = 0;
    if (evidence.length) {
        section("Photographic evidence", 84);
        const slot = (contentWidth - 8) / 2;
        for (let start = 0; start < evidence.length; start += 2) {
            if (y + 65 > height - 19) {
                pdf.addPage();
                y = 28;
            }
            const images = await Promise.allSettled(evidence.slice(start, start + 2)
                .map(item => photo(tenancy._id, item.filename)));
            images.forEach((result, index) => {
                const x = margin + index * (slot + 8);
                pdf.setFont("helvetica", "normal").setFontSize(9).setTextColor(...muted);
                const caption = pdf.splitTextToSize(evidence[start + index].label, slot).slice(0, 2);
                pdf.text(caption, x, y + 3);
                if (result.status === "fulfilled") {
                    const { url, ratio } = result.value;
                    const drawWidth = Math.min(slot, 49 * ratio);
                    pdf.addImage(url, "JPEG", x, y + 12, drawWidth, drawWidth / ratio, undefined, "FAST");
                } else {
                    missing++;
                    pdf.text("Photo unavailable", x, y + 16);
                }
            });
            y += 66;
        }
    }

    const total = pdf.getNumberOfPages();
    for (let page = 1; page <= total; page++) {
        pdf.setPage(page);
        pdf.setFont("helvetica", "bold").setFontSize(12).setTextColor(...green);
        pdf.text("DepositDesk", margin, 15);
        pdf.setDrawColor(205, 218, 209).line(margin, 20, width - margin, 20);
        pdf.line(margin, height - 14, width - margin, height - 14);
        pdf.setFont("helvetica", "normal").setFontSize(8).setTextColor(...muted);
        pdf.text("Rental handover and deposit settlement", margin, height - 9);
        pdf.text(`Page ${page} of ${total}`, width - margin, height - 9, { align: "right" });
    }

    pdf.setProperties({ title: "DepositDesk rental handover report", creator: "DepositDesk" });
    const name = tenancy.property.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
    pdf.save(`depositdesk-${name || tenancy._id}-handover.pdf`);
    return missing;
}
