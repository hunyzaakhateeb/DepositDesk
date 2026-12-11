const multer = require("multer");

const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);

module.exports = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 5, fields: 6, fieldSize: 4096, parts: 12 },
    fileFilter(req, file, cb) {
        if (allowed.has(file.mimetype)) return cb(null, true);
        cb(Object.assign(new Error("Only JPG, PNG and WebP images are allowed"), { status: 400 }));
    }
});
