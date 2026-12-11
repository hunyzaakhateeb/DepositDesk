const Tenancy = require("../models/Tenancy");
const withPropertyLock = require("../utils/propertyLock");
const { validId } = require("../utils/validation");

async function findTenancy(req, res) {
    if (!validId(req.params.tenancyId)) {
        res.status(400).json({ message: "Invalid tenancy ID" });
        return null;
    }

    const tenancy = await Tenancy.findById(req.params.tenancyId).populate("property");

    if (!tenancy?.property) {
        res.status(404).json({ message: "Tenancy not found" });
        return null;
    }

    if (String(tenancy.property.landlord) !== req.user.id &&
        String(tenancy.tenant) !== req.user.id) {
        res.status(403).json({ message: "Access denied" });
        return null;
    }

    return tenancy;
}

async function tenancyAccess(req, res, next) {
    req.tenancy = await findTenancy(req, res);
    if (req.tenancy) next();
}

tenancyAccess.withLock = handler => async (req, res) => {
    await withPropertyLock(req.tenancy.property._id, async () => {
        req.tenancy = await findTenancy(req, res);
        if (req.tenancy) await handler(req, res);
    });
};

module.exports = tenancyAccess;
