const router = require("express").Router();
const tenant = require("../controllers/tenantController");
const { protect, landlordOnly } = require("../middleware/authMiddleware");

const tenancyAccess = require("../middleware/tenancyAccess");

router.use(protect);
router.get("/:tenancyId/report", tenancyAccess, tenancyAccess.withLock(tenant.report));

router.get("/", tenant.getAll);
router.post("/", landlordOnly, tenant.assign);

module.exports = router;
