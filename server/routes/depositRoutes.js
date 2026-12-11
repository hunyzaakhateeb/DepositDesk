const router = require("express").Router();
const deposit = require("../controllers/depositController");
const { protect, landlordOnly } = require("../middleware/authMiddleware");
const access = require("../middleware/tenancyAccess");
const upload = require("../middleware/uploadMiddleware");

router.use(protect);
router.get("/:tenancyId", access, deposit.get);
router.post("/:tenancyId/deductions", landlordOnly, access, upload.array("photos", 5),
    access.withLock(deposit.addDeduction));
router.patch("/:tenancyId/deductions/:id", access, access.withLock(deposit.reviewDeduction));
router.delete("/:tenancyId/deductions/:id", landlordOnly, access, access.withLock(deposit.removeDeduction));
router.patch("/:tenancyId/refund", landlordOnly, access, access.withLock(deposit.updateRefund));

module.exports = router;
