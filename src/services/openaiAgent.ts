// agentHandler.ts
import OpenAI from "openai";
import prisma from "../utils/prismaConfig.ts";

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 🛡️ Security check
function isDangerousPayload(obj) {
  const str = JSON.stringify(obj).toLowerCase();
  return /(delete|drop|truncate|alter|update|insert|merge)\b/.test(str);
}

// 🧠 Safe query executor
export async function safeQueryDB(args) {
  const { type, filter = {}, limit = 20 } = args;
  const safeLimit = Math.min(limit, 100);

  if (type === "sample") {
    const rows = await prisma.listing.findMany({
      take: safeLimit,
      orderBy: { dateListed: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      city: r.city,
      price: r.price,
      bedrooms: r.bedrooms,
      sizeSqft: r.sizeSqft,
      dateListed: r.dateListed,
    }));
  }

  if (type === "filter") {
    const where: any = {};
    if (filter.city) where.city = filter.city;
    if (filter.bedrooms) where.bedrooms = Number(filter.bedrooms);
    if (filter.priceMin || filter.priceMax) {
      where.price = {};
      if (filter.priceMin) where.price.gte = Number(filter.priceMin);
      if (filter.priceMax) where.price.lte = Number(filter.priceMax);
    }

    const rows = await prisma.listing.findMany({ where, take: safeLimit });
    return rows.map((r) => ({
      id: r.id,
      city: r.city,
      price: r.price,
      bedrooms: r.bedrooms,
      sizeSqft: r.sizeSqft,
      dateListed: r.dateListed,
    }));
  }

  if (type === "aggregate") {
    const total = await prisma.listing.count();
    const avg = await prisma.listing.aggregate({ _avg: { price: true } });
    const topCities = await prisma.$queryRaw`
      SELECT city, COUNT(*) AS cnt, AVG(price) AS avg_price
      FROM "Listing"
      GROUP BY city
      ORDER BY cnt DESC
      LIMIT 10;
    `;
    return { total, avgPrice: avg._avg.price, topCities };
  }

  return { error: "Unknown query type." };
}

// 📊 Aggregates function
export async function getAggregates() {
  const total = await prisma.listing.count();
  const avg = await prisma.listing.aggregate({ _avg: { price: true } });
  const byCity = await prisma.$queryRaw`
    SELECT city, COUNT(*) AS cnt, AVG(price) AS avg_price
    FROM "Listing"
    GROUP BY city
    ORDER BY cnt DESC
    LIMIT 10;
  `;
  const sample = await prisma.listing.findMany({
    take: 5,
    orderBy: { dateListed: "desc" },
  });
  return { total, avgPrice: avg._avg.price, byCity, sample };
}

// 🤖 Main handler
export async function handleAgent({ userMessage }) {
  const system = {
    role: "system",
    content:
      "You are a safe Real Estate Insights assistant. Use only the provided tools for DB queries. Do not modify data.",
  };

  const tools = [
    {
      type: "function",
      function: {
        name: "query_db",
        description: "Run read-only database queries.",
        parameters: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["sample", "filter", "aggregate"] },
            filter: { type: "object" },
            limit: { type: "integer" },
          },
          required: ["type"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "get_aggregates",
        description: "Get total listings, average price, and top cities.",
        parameters: { type: "object", properties: {} },
      },
    },
  ];

  // 🧩 Step 1: Ask model for what tool it wants to call
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [system, { role: "user", content: userMessage }],
    tools,
    tool_choice: "auto",
    max_tokens: 800,
  });

  const msg = response.choices?.[0]?.message;

  // 🧩 Step 2: If the model requested a tool
  if (msg?.tool_calls?.length) {
    const toolCall = msg.tool_calls[0];
    const fnName = toolCall.function.name;
    const args = JSON.parse(toolCall.function.arguments || "{}");

    if (isDangerousPayload(args)) {
      console.warn("[SECURITY] Dangerous payload blocked:", args);
      return { assistant: "⚠️ Operation blocked for safety reasons." };
    }

    let result;
    if (fnName === "query_db") result = await safeQueryDB(args);
    else if (fnName === "get_aggregates") result = await getAggregates();

    // 🧩 Step 3: Send tool result back to model — FIXED HERE ✅
    const followUp = await client.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        system,
        { role: "user", content: userMessage },
        msg,
        {
          role: "tool",
          tool_call_id: toolCall.id, // ✅ required fix
          content: JSON.stringify(result),
        },
      ],
    });

    return {
      assistant: followUp.choices[0].message.content,
      tool: fnName,
      result,
    };
  }

  // 🧩 Step 4: Normal response
  return { assistant: msg?.content || "Sorry, I couldn't process that." };
}
