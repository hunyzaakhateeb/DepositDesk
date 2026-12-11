const Property = require("../models/Property");
const Tenancy = require("../models/Tenancy");
const Deposit = require("../models/Deposit");
const Inspection = require("../models/Inspection");

exports.stats = async (req, res) => {
    const landlord = req.user.role === "landlord";
    let properties;
    let tenancies;

    if (landlord) {
        properties = await Property.find({ landlord: req.user.id });
        tenancies = await Tenancy.find({ property: { $in: properties.map(p => p._id) } });
    } else {
        tenancies = await Tenancy.find({ tenant: req.user.id });
        properties = await Property.find({ _id: { $in: tenancies.map(t => t.property) } });
    }

    const names = new Map(properties.map(p => [String(p._id), p.name]));
    const rentals = new Map(tenancies.map(t => [String(t._id), names.get(String(t.property))]));
    const filter = { tenancy: { $in: tenancies.map(t => t._id) } };
    const [deposits, inspections] = await Promise.all([Deposit.find(filter), Inspection.find(filter)]);
    const pendingRefunds = deposits.filter(d => d.refundStatus !== "Refunded");
    const completedRefunds = deposits.filter(d => d.refundStatus === "Refunded");
    const activity = [
        ...tenancies.map(t => ({ id: t._id, label: `Tenancy ${t.status.toLowerCase()}`,
            property: rentals.get(String(t._id)), date: t.updatedAt, link: "/tenants" })),
        ...inspections.map(i => ({ id: i._id, label: `${i.type} inspection · ${i.status}`,
            property: rentals.get(String(i.tenancy)), date: i.updatedAt,
            link: `/${i.type.toLowerCase()}?tenancy=${i.tenancy}` })),
        ...deposits.map(d => ({ id: d._id, label: `Deposit · ${d.refundStatus}`,
            property: rentals.get(String(d.tenancy)), date: d.updatedAt, link: `/refunds?tenancy=${d.tenancy}` }))
    ].sort((a, b) => b.date - a.date).slice(0, 8);
    const sum = (list, key) => list.reduce((total, item) => total + Math.round(item[key] * 100), 0) / 100;

    res.json({
        properties: properties.length,
        available: properties.filter(p => p.status === "Available").length,
        occupied: properties.filter(p => p.status === "Occupied").length,
        tenancies: tenancies.filter(t => t.status === "Active").length,
        deposits: sum(deposits, "amount"),
        deductions: sum(deposits, "totalDeductions"),
        refunds: sum(pendingRefunds, "refundAmount"),
        pendingRefunds: pendingRefunds.length,
        completedRefunds: completedRefunds.length,
        refunded: sum(completedRefunds, "refundAmount"),
        pendingApprovals: inspections.filter(i => i.status === "Pending").length,
        approvalsForYou: inspections.filter(i => i.status === "Pending" && String(i.createdBy) !== req.user.id).length,
        activity
    });
};
