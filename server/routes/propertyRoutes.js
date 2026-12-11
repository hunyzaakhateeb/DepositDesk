const router = require("express").Router();
const property = require("../controllers/propertyController");
const { protect, landlordOnly } = require("../middleware/authMiddleware");

router.use(protect);

router.get("/", property.getAll);
router.get("/:id", property.getOne);
router.post("/", landlordOnly, property.create);
router.put("/:id", landlordOnly, property.update);
router.delete("/:id", landlordOnly, property.remove);

module.exports = router;
