const router = require("express").Router();
const path = require("node:path");

const inspection = require("../controllers/inspectionController");
const { protect } = require("../middleware/authMiddleware");
const access = require("../middleware/tenancyAccess");
const upload = require("../middleware/uploadMiddleware");

const Inspection = require("../models/Inspection");
const Deposit = require("../models/Deposit");

const { getPhoto } = require("../utils/evidence");

router.use(protect);

router.get(
    "/:tenancyId",
    access,
    inspection.getAll
);

router.post(
    "/:tenancyId",
    access,
    upload.array("photos", 5),
    access.withLock(inspection.create)
);

router.patch(
    "/:tenancyId/:id/review",
    access,
    access.withLock(inspection.review)
);

router.get(
    "/:tenancyId/photo/:filename",
    access,
    async (req, res, next) => {
        try {
            const { filename } = req.params;

            if (
                filename !== path.basename(filename) ||
                !/^[\w-]+\.(jpe?g|png|webp)$/i.test(filename)
            ) {
                return res.status(404).json({
                    message: "Photo not found"
                });
            }

            const filter = {
                tenancy: req.tenancy._id
            };

            const [room, deduction] = await Promise.all([
                Inspection.exists({
                    ...filter,
                    "rooms.photos": filename
                }),

                Deposit.exists({
                    ...filter,
                    "deductions.evidence": filename
                })
            ]);

            if (!room && !deduction) {
                return res.status(404).json({
                    message: "Photo not found"
                });
            }

            const contents = await getPhoto(filename);

            const types = {
                ".jpg": "image/jpeg",
                ".jpeg": "image/jpeg",
                ".png": "image/png",
                ".webp": "image/webp"
            };

            res.set({
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
                "Content-Type":
                    types[path.extname(filename).toLowerCase()]
            });

            res.send(contents);

        } catch (error) {
            next(error);
        }
    }
);

module.exports = router;