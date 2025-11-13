import type { Request, Response } from "express";
import { handleAgent } from "../services/openaiAgent.ts";

export const agentController =  async (req: Request, res: Response) => {
    try {
        const { userMessage } = req.body;
        const result = await handleAgent({ userMessage });
    
        // // if handleAgent returned callCreateTicket placeholder, do it here (so ticket creation logs happen in server)
        // if (result.callCreateTicket) {
        //   const ticketRes = await createTicket(result.callCreateTicket);
        //   // return assistant message + ticket info
        //   res.json({ assistant: `Ticket created: ${ticketRes.ticket?.url || ticketRes.ticket?.id}`, tool: "create_ticket", result: ticketRes });
        //   return;
        // }
        res.json(result);
      } catch (err) {
        console.error("agent endpoint error", err);
        res.status(500).json({ error: "agent failed" });
      }
}