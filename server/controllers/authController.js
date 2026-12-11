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
    if (!validPassword(password) || password.length < 6) {
        return res.status(400).json({ message: "Use at least 6 characters and at most 72 bytes for the password" });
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

exports.updateProfile = async (req, res) => {
    const fields = profileFields(req.body ?? {});
    if (!fields) return res.status(400).json({ message: "Enter a valid name and phone number" });

    req.account.set(fields);
    await req.account.save();
    res.json(publicProfile(req.account));
};
