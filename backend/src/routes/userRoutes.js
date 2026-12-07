const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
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

router.get(
    "/",
    authorize("admin", "teacher"),
    requireHandler(userController.getUsers, "getUsers")
);
router.post(
    "/",
    authorize("admin"),
    requireHandler(userController.createUser, "createUser")
);
router.put(
    "/me/profile-pic",
    requireHandler(userController.updateMyProfilePic, "updateMyProfilePic")
);
router.put(
    "/:id",
    authorize("admin"),
    requireHandler(userController.updateUser, "updateUser")
);

module.exports = router;