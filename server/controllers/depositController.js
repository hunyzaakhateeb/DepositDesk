const Deposit = require("../models/Deposit");
const Inspection = require("../models/Inspection");
const Property = require("../models/Property");
const Tenancy = require("../models/Tenancy");
const { money, text, validId } = require("../utils/validation");
const { withPhotos, removePhotos } = require("../utils/evidence");

const findDeposit = req => Deposit.findOne({ tenancy: req.tenancy._id });

async function canSettle(tenancy) {
    const approved = await Inspection.distinct("type", { tenancy, status: "Approved" });
    return approved.includes("Move-in") && approved.includes("Move-out");
}

async function editableDeposit(req, res) {
    const deposit = await findDeposit(req);
    if (!deposit) {
        res.status(404).json({ message: "Deposit not found" });
        return null;
    }
    if (deposit.refundStatus !== "Pending" || req.tenancy.status !== "Active") {
        res.status(409).json({ message: "The deposit is locked for settlement" });
        return null;
    }
    return deposit;
}

exports.get = async (req, res) => {
    const deposit = await findDeposit(req);
    if (!deposit) return res.status(404).json({ message: "Deposit not found" });

    res.json({ ...deposit.toJSON(), inspectionsApproved: await canSettle(req.tenancy._id) });
};

exports.addDeduction = async (req, res) => {
    const reason = text(req.body?.reason, 1000);
    const amount = money(req.body?.amount);
    if (!reason || amount === null || amount <= 0) {
        return res.status(400).json({ message: "Enter a reason and a positive amount with up to two decimal places" });
    }

    const deposit = await editableDeposit(req, res);
    if (!deposit) return;

    if (!await canSettle(req.tenancy._id)) {
        return res.status(409).json({ message: "Approve both inspections before proposing deductions" });
    }
    if (deposit.deductions.length >= 50) {
        return res.status(400).json({ message: "The deposit supports up to 50 deductions" });
    }

    const cents = deposit.deductions.reduce((sum, entry) => sum + Math.round(entry.amount * 100), 0);
    if (cents + Math.round(amount * 100) > Math.round(deposit.amount * 100)) {
        return res.status(400).json({ message: "Proposed deductions cannot exceed the original deposit" });
    }

    await withPhotos(req.files, async evidence => {
        deposit.deductions.push({ reason, amount, evidence });
        await deposit.save();
    });
    res.status(201).json(deposit);
};

exports.reviewDeduction = async (req, res) => {
    if (req.user.role !== "tenant") {
        return res.status(403).json({ message: "Only tenants can review deductions" });
    }

    const { status } = req.body ?? {};
    const note = text(req.body?.note ?? "", 1000);
    if (!validId(req.params.id) || !["Accepted", "Disputed"].includes(status) ||
        note === null || (status === "Disputed" && !note)) {
        return res.status(400).json({ message: "Choose a valid status and add a reason for a dispute" });
    }

    const deposit = await editableDeposit(req, res);
    if (!deposit) return;

    const deduction = deposit.deductions.id(req.params.id);
    if (!deduction) return res.status(404).json({ message: "Deduction not found" });

    if (deduction.status === "Accepted" || (deduction.status === "Disputed" && status !== "Accepted")) {
        return res.status(409).json({ message: "This deduction has already been reviewed" });
    }

    deduction.status = status;
    deduction.reviewNote = status === "Disputed" ? note : undefined;
    await deposit.save();
    res.json(deposit);
};

exports.removeDeduction = async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid deduction ID" });

    const deposit = await editableDeposit(req, res);
    if (!deposit) return;

    const deduction = deposit.deductions.id(req.params.id);
    if (!deduction) return res.status(404).json({ message: "Deduction not found" });
    if (deduction.status === "Accepted") {
        return res.status(409).json({ message: "An accepted deduction is locked" });
    }

    const evidence = [...deduction.evidence];
    deduction.deleteOne();
    await deposit.save();
    await removePhotos(evidence.filter(name => !deposit.deductions.some(item => item.evidence.includes(name))));
    res.json(deposit);
};

exports.updateRefund = async (req, res) => {
    const { status } = req.body ?? {};
    const reference = text(req.body?.paymentReference ?? "", 160);
    const paymentReference = reference || undefined;
    const deposit = await findDeposit(req);
    if (!deposit) return res.status(404).json({ message: "Deposit not found" });

    if (status === "Refunded" && deposit.refundStatus === "Refunded" &&
        reference !== null && paymentReference === deposit.paymentReference) return res.json(deposit);
    if (status === "Processing" && deposit.refundStatus === "Processing" && !deposit.refundDate) {
        return res.json(deposit);
    }

    const nextStatus = { Pending: "Processing", Processing: "Refunded" };
    if (nextStatus[deposit.refundStatus] !== status) {
        return res.status(409).json({ message: "Invalid refund status transition" });
    }
    if (req.tenancy.status !== "Active" && !deposit.refundDate) {
        return res.status(409).json({ message: "This tenancy is completed" });
    }
    if (deposit.deductions.some(d => d.status !== "Accepted") || deposit.refundAmount < 0) {
        return res.status(409).json({ message: "Resolve all deductions before recording a refund" });
    }
    if (!await canSettle(req.tenancy._id)) {
        return res.status(409).json({ message: "Both inspections must be approved" });
    }

    if (status === "Processing") {
        deposit.refundStatus = status;
        await deposit.save();
        return res.json(deposit);
    }

    if (reference === null || (deposit.refundAmount > 0 && !paymentReference)) {
        return res.status(400).json({ message: "Enter a valid external payment reference" });
    }
    if (deposit.refundDate && paymentReference !== deposit.paymentReference) {
        return res.status(409).json({ message: "Retry with the reference already recorded for this payment" });
    }

    // Store the payment details before releasing occupancy so completion can be retried.
    if (!deposit.refundDate) {
        deposit.refundDate = new Date();
        deposit.paymentReference = paymentReference;
        await deposit.save();
    }

    await Tenancy.updateOne({ _id: req.tenancy._id }, { status: "Completed" });
    if (!await Tenancy.exists({ property: req.tenancy.property._id, status: "Active" })) {
        await Property.updateOne({ _id: req.tenancy.property._id }, { status: "Available" });
    }
    deposit.refundStatus = "Refunded";
    await deposit.save();

    res.json(deposit);
};
