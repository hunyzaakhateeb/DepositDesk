const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { validId } = require("../utils/validation");

exports.protect = async (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    if (!token) return res.status(401).json({ message: "Sign in to continue" });

    let claims;
    try {
        claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return res.status(401).json({ message: "Your session has expired. Sign in again." });
    }

    const account = validId(claims.id) && await User.findById(claims.id);
    if (!account) return res.status(401).json({ message: "Account unavailable" });

    req.account = account;
    req.user = { id: String(account._id), role: account.role };
    next();
};

exports.landlordOnly = (req, res, next) => {
    if (req.user.role !== "landlord") {
        return res.status(403).json({ message: "Landlord access required" });
    }
    next();
};
