import express from "express";
import  verifyJWT  from "../middleware/auth.js";
import { verifyAdminJWT } from "../middleware/adminAuth.js";
import {
  createBuild,
  getMyBuilds,
  updateBuild,
  deleteBuild,
  getAllBuilds,
  updateBuildStatus
} from "../controllers/buildController.js";

const router = express.Router();

// ----------------- CUSTOMER ROUTES -----------------
router.post("/", verifyJWT, createBuild);
router.get("/", verifyJWT, getMyBuilds);
router.put("/:id", verifyJWT, updateBuild);
router.delete("/:id", verifyJWT, deleteBuild);

// ----------------- ADMIN ROUTES -----------------
router.get("/all", verifyAdminJWT, getAllBuilds);
router.put("/:id/status", verifyAdminJWT, updateBuildStatus);

export default router;
