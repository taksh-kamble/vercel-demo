import express from "express";
import { verifyCertificate } from "../controllers/certificateController.js";

const router = express.Router();

router.post("/", verifyCertificate);

export default router;
