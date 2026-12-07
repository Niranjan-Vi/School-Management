const express = require("express");
const router = express.Router();
const marksController = require("../controllers/marksController");
const authMiddleware = require("../middleware/authMiddleware");

const protect =
    typeof authMiddleware?.protect === "function"
        ? authMiddleware.protect
        : typeof authMiddleware === "function"
            ? authMiddleware
            : (req, res, next) => next();

const authorize =
    typeof authMiddleware?.authorize === "function"
        ? authMiddleware.authorize
        : () => (req, res, next) => next();

const requireHandler = (fn, name) => {
    if (typeof fn === "function") return fn;
    return (req, res) =>
        res.status(500).json({ message: `Route handler "${name}" is not defined` });
};

router.use(protect);

router.get("/", requireHandler(marksController.getMarks, "getMarks"));
router.post(
    "/",
    authorize("admin", "teacher"),
    requireHandler(marksController.upsertMarks, "upsertMarks")
);
router.delete(
    "/:id",
    authorize("admin", "teacher"),
    requireHandler(marksController.deleteMarks, "deleteMarks")
);

module.exports = router;