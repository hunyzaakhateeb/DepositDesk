const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { email, text } = require("../utils/validation");

function publicProfile(user) {
    const { _id, name, email, phone, role, createdAt } = user;
    return { id: _id, name, email, phone, role, createdAt };
}

function validPassword(password) {
    return typeof password === "string" && Buffer.byteLength(password) <= 72;
}

function validNewPassword(password) {
    return validPassword(password) && password.length >= 6;
}

const passwordRequirements = "Use at least 6 characters and at most 72 bytes for the password";

function profileFields(body) {
    const name = text(body.name, 100);
    const phone = text(body.phone ?? "", 30);
    if (!name || phone === null || (phone && !/^[+\d().\s-]{5,30}$/.test(phone))) {
        return null;
    }
    return { name, phone };
}

exports.register = async (req, res) => {
    const body = req.body ?? {};
    const fields = profileFields(body);
    const address = email(body.email);
    const { password, role } = body;

    if (!fields || !address || !["landlord", "tenant"].includes(role)) {
        return res.status(400).json({ message: "Enter a valid name, email, phone and role" });
    }
    if (!validNewPassword(password)) {
        return res.status(400).json({ message: passwordRequirements });
    }

    await User.create({ ...fields, email: address, password: await bcrypt.hash(password, 12), role });
    res.status(201).json({ message: "Registration successful" });
};

exports.login = async (req, res) => {
    const { email: address, password } = req.body ?? {};
    const normalized = email(address);
    if (!normalized || !validPassword(password)) {
        return res.status(400).json({ message: "Enter a valid email and password" });
    }

    const user = await User.findOne({ email: normalized }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
        algorithm: "HS256", expiresIn: "1d"
    });
    res.json({ token, user: publicProfile(user) });
};

exports.profile = (req, res) => res.json(publicProfile(req.account));

exports.changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (!currentPassword || !validPassword(currentPassword)) {
        return res.status(400).json({ message: "Enter your current password" });
    }
    if (!validNewPassword(newPassword)) {
        return res.status(400).json({ message: passwordRequirements });
    }

    const user = await User.findById(req.account._id).select("password");
    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
        return res.status(400).json({ message: "Current password is incorrect" });
    }
    if (currentPassword === newPassword) {
        return res.status(400).json({ message: "Choose a different new password" });
    }

    const result = await User.updateOne(
        { _id: user._id, password: user.password },
        { $set: { password: await bcrypt.hash(newPassword, 12) } }
    );
    if (!result.matchedCount) {
        return res.status(409).json({ message: "Your password changed. Enter your current password and try again." });
    }
    res.json({ message: "Password changed." });
};

exports.updateProfile = async (req, res) => {
    const fields = profileFields(req.body ?? {});
    if (!fields) return res.status(400).json({ message: "Enter a valid name and phone number" });

    req.account.set(fields);
    await req.account.save();
    res.json(publicProfile(req.account));
};
