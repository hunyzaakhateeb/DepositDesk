const User = require("../models/User");
const Property = require("../models/Property");
const Tenancy = require("../models/Tenancy");
const Deposit = require("../models/Deposit");
const Inspection = require("../models/Inspection");
const withPropertyLock = require("../utils/propertyLock");
const { date, email, money, validId } = require("../utils/validation");

exports.getAll = async (req, res) => {
    const filter = req.user.role === "landlord"
        ? { property: { $in: await Property.distinct("_id", { landlord: req.user.id }) } }
        : { tenant: req.user.id };

    const tenancies = await Tenancy.find(filter).populate("property")
        .populate("tenant", "name email phone").sort({ createdAt: -1 });
    res.json(tenancies.filter(tenancy => tenancy.property));
};

exports.report = async (req, res) => {
    const [tenant, landlord, inspections, deposit] = await Promise.all([
        User.findById(req.tenancy.tenant).select("name email phone"),
        User.findById(req.tenancy.property.landlord).select("name email phone"),
        Inspection.find({ tenancy: req.tenancy._id }).sort({ createdAt: 1 }),
        Deposit.findOne({ tenancy: req.tenancy._id })
    ]);
    res.json({ tenancy: req.tenancy, tenant, landlord, inspections, deposit });
};

exports.assign = async (req, res) => {
    const body = req.body ?? {};
    const { propertyId } = body;
    const address = email(body.email);
    const startDate = date(body.startDate);
    const endDate = body.endDate ? date(body.endDate) : undefined;
    const amount = money(body.amount);

    if (!validId(propertyId) || !address || !startDate ||
        endDate === null || (endDate && endDate < startDate) || amount === null) {
        return res.status(400).json({ message: "Enter a property, valid tenant email, rental dates and deposit amount" });
    }

    await withPropertyLock(propertyId, async () => {
        const property = await Property.findOne({ _id: propertyId, landlord: req.user.id });
        if (!property) return res.status(404).json({ message: "Property not found" });

        const tenant = await User.findOne({ email: address, role: "tenant" });
        if (!tenant) return res.status(400).json({ message: "No tenant account matches that email" });
        if (property.status !== "Available" ||
            await Tenancy.exists({ property: propertyId, status: "Active" })) {
            return res.status(409).json({ message: "This property already has an active tenancy or settlement" });
        }

        const previousTenancies = await Tenancy.distinct("_id", { property: propertyId });
        if (await Deposit.exists({
            tenancy: { $in: previousTenancies }, refundStatus: "Processing", refundDate: { $ne: null }
        })) {
            return res.status(409).json({ message: "Finish recording the previous refund before assigning a tenant" });
        }

        const tenancy = new Tenancy({ property: propertyId, tenant: tenant._id, startDate, endDate });
        const deposit = new Deposit({ tenancy: tenancy._id, amount });
        try {
            await deposit.save();
            await tenancy.save();
            await property.updateOne({ status: "Occupied" });
        } catch (error) {
            await Tenancy.deleteOne({ _id: tenancy._id });
            await Deposit.deleteOne({ _id: deposit._id });
            if (!await Tenancy.exists({ property: propertyId, status: "Active" })) {
                await Property.updateOne({ _id: propertyId }, { status: "Available" });
            }
            throw error;
        }
        res.status(201).json(tenancy);
    });
};
