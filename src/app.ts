import express from 'express';
import cors from 'cors';
import agentRoutes from './routes/agent.routes.ts'
import dotenv from 'dotenv';

dotenv.config();
const app = express();

app.use(express.json());
app.use(cors());





app.use("/", agentRoutes )

export default app;