const Property = require("../models/Property");
const Tenancy = require("../models/Tenancy");
const Inspection = require("../models/Inspection");
const withPropertyLock = require("../utils/propertyLock");
const { text, money, validId } = require("../utils/validation");

function propertyFields(body) {
    const name = text(body.name, 120);
    const address = text(body.address, 500);
    const description = text(body.description ?? "", 2000);
    const { type } = body;
    const monthlyRent = money(body.monthlyRent);
    const bedrooms = body.bedrooms === undefined ? undefined : money(body.bedrooms);
    if (!name || !address || description === null ||
        !["Apartment", "House", "Villa", "Other"].includes(type) ||
        monthlyRent === null || (bedrooms !== undefined && !Number.isInteger(bedrooms))) return null;

    return { name, address, type, bedrooms, monthlyRent, description };
}

exports.getAll = async (req, res) => {
    const landlord = req.user.role === "landlord";
    const filter = landlord ? { landlord: req.user.id } : {
        _id: { $in: await Tenancy.distinct("property", { tenant: req.user.id }) }
    };
    res.json(await Property.find(filter).sort({ createdAt: -1 }));
};

exports.getOne = async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid property ID" });

    const landlord = req.user.role === "landlord";
    const property = await Property.findOne({
        _id: req.params.id, ...(landlord ? { landlord: req.user.id } : {})
    });
    if (!property) return res.status(404).json({ message: "Property not found" });

    const tenancies = await Tenancy.find({
        property: property._id, ...(landlord ? {} : { tenant: req.user.id })
    }).select("tenant startDate endDate status").populate("tenant", "name email phone")
        .sort({ startDate: -1 });

    if (!landlord && !tenancies.length) {
        return res.status(404).json({ message: "Property not found" });
    }

    const inspections = await Inspection.find({ tenancy: { $in: tenancies.map(t => t._id) } });
    res.json({ property, tenancies, inspections });
};

exports.create = async (req, res) => {
    const fields = propertyFields(req.body ?? {});
    if (!fields) return res.status(400).json({ message: "Enter valid property and rental details" });

    res.status(201).json(await Property.create({ ...fields, landlord: req.user.id }));
};

exports.update = async (req, res) => {
    const fields = propertyFields(req.body ?? {});
    if (!validId(req.params.id) || !fields) {
        return res.status(400).json({ message: "Enter valid property and rental details" });
    }

    const property = await Property.findOneAndUpdate(
        { _id: req.params.id, landlord: req.user.id }, { $set: fields },
        { returnDocument: "after", runValidators: true }
    );
    if (!property) return res.status(404).json({ message: "Property not found" });
    res.json(property);
};

exports.remove = async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid property ID" });

    await withPropertyLock(req.params.id, async () => {
        const property = await Property.findOne({ _id: req.params.id, landlord: req.user.id });
        if (!property) return res.status(404).json({ message: "Property not found" });
        if (await Tenancy.exists({ property: property._id })) {
            return res.status(409).json({ message: "A property with tenancy history cannot be deleted" });
        }
        await property.deleteOne();
        res.json({ message: "Property deleted" });
    });
};
