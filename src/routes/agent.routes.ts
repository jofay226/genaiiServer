import express from "express";
import { agentController } from "../controllers/agent.controller.ts";

const router = express.Router();


router.post("/agent", agentController )


export default router