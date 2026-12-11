const Inspection = require("../models/Inspection");
const Deposit = require("../models/Deposit");
const { withPhotos, removePhotos } = require("../utils/evidence");
const { text, validId } = require("../utils/validation");

exports.getAll = async (req, res) => {
    res.json(await Inspection.find({ tenancy: req.tenancy._id }).sort({ createdAt: 1 }));
};

exports.create = async (req, res) => {
    const { type, condition } = req.body ?? {};
    const roomName = text(req.body?.roomName, 120);
    const description = text(req.body?.description ?? "", 2000);

    if (!["Move-in", "Move-out"].includes(type) || !roomName || description === null ||
        !["Excellent", "Good", "Fair", "Damaged"].includes(condition)) {
        return res.status(400).json({ message: "Enter a valid inspection type and room condition" });
    }

    if (req.tenancy.status !== "Active") {
        return res.status(409).json({ message: "This tenancy is completed" });
    }

    if (!await Deposit.exists({ tenancy: req.tenancy._id })) {
        return res.status(409).json({ message: "Record the security deposit first" });
    }

    if (type === "Move-out" && !await Inspection.exists({
        tenancy: req.tenancy._id, type: "Move-in", status: "Approved"
    })) {
        return res.status(409).json({ message: "Approve the move-in inspection first" });
    }

    const inspection = await Inspection.findOne({ tenancy: req.tenancy._id, type }) ??
        new Inspection({ tenancy: req.tenancy._id, type, createdBy: req.user.id });

    if (String(inspection.createdBy) !== req.user.id) {
        return res.status(403).json({ message: "Only the inspection creator can edit rooms" });
    }
    if (inspection.status === "Approved") {
        return res.status(409).json({ message: "An approved inspection is locked" });
    }

    const room = inspection.rooms.find(entry => entry.roomName.trim().toLowerCase() === roomName.toLowerCase());
    if (!room && inspection.rooms.length >= 50) {
        return res.status(400).json({ message: "Each inspection supports up to 50 rooms" });
    }

    const previousPhotos = room && req.files?.length ? [...room.photos] : [];
    await withPhotos(req.files, async photos => {
        if (room) {
            room.set({ roomName, condition, description });
            if (photos.length) room.photos = photos;
        } else {
            inspection.rooms.push({ roomName, condition, description, photos });
        }
        inspection.status = "Pending";
        inspection.reviewNote = undefined;
        await inspection.save();
    });

    await removePhotos(previousPhotos.filter(name => !inspection.rooms.some(item => item.photos.includes(name))));
    res.status(201).json(inspection);
};

exports.review = async (req, res) => {
    const { status } = req.body ?? {};
    const note = text(req.body?.note ?? "", 1000);
    if (!validId(req.params.id) || !["Approved", "Disputed"].includes(status) ||
        note === null || (status === "Disputed" && !note)) {
        return res.status(400).json({ message: "Choose a valid review status and add a reason for a dispute" });
    }

    const inspection = await Inspection.findOne({ _id: req.params.id, tenancy: req.tenancy._id });
    if (!inspection) return res.status(404).json({ message: "Inspection not found" });

    if (String(inspection.createdBy) === req.user.id) {
        return res.status(403).json({ message: "The other party must review this inspection" });
    }
    if (req.tenancy.status !== "Active" || inspection.status !== "Pending") {
        return res.status(409).json({ message: "Only a pending inspection on an active tenancy can be reviewed" });
    }

    inspection.status = status;
    inspection.reviewNote = status === "Disputed" ? note : undefined;
    await inspection.save();
    res.json(inspection);
};
