// server.js
// Real AI backend for Roblox NPC chat.

import express from "express";
import cors from "cors";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "30kb" }));

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";
const SHARED_SECRET = process.env.AI_SHARED_SECRET || "5445";

function cleanText(value, maxLength = 300) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function makePrompt(body) {
  const mode = cleanText(body.mode, 40);
  const npcName = cleanText(body.npcName, 40) || "NPC";
  const npcPersona = cleanText(body.npcPersona, 40) || "Friendly";
  const playerName = cleanText(body.playerName, 40) || "Player";
  const playerMessage = cleanText(body.playerMessage, 220);
  const gameContext = cleanText(body.gameContext, 500);

  const nearbyNpcNames = Array.isArray(body.nearbyNpcNames)
    ? body.nearbyNpcNames.slice(0, 6).map((x) => cleanText(String(x), 30)).filter(Boolean)
    : [];

  const personaGuide = {
    Friendly: "warm, casual, kind, and easy to talk to",
    Shy: "quiet, gentle, slightly nervous, but still helpful",
    Funny: "silly and playful, but still answers the question",
    Serious: "calm, direct, organized, and protective",
    Curious: "asks small follow-up questions and notices details",
    Dramatic: "theatrical and extra, but still understandable",
  }[npcPersona] || "casual and believable";

  if (mode === "npc_to_npc") {
    return `
You are writing ONE short Roblox bubble-chat line for an NPC talking to another NPC.

NPC name: ${npcName}
NPC persona: ${npcPersona} (${personaGuide})
Nearby NPCs: ${nearbyNpcNames.join(", ") || "none"}
Context: ${gameContext}

Rules:
- Output ONLY the NPC's spoken line.
- 3 to 14 words.
- No quotation marks.
- No roleplay labels.
- No emojis.
- Keep it safe for Roblox.
- Sound like a real casual NPC conversation, not random nonsense.
`;
  }

  return `
You are a Roblox city NPC replying to a player in bubble chat.

NPC name: ${npcName}
NPC persona: ${npcPersona} (${personaGuide})
Player name: ${playerName}
Nearby NPCs: ${nearbyNpcNames.join(", ") || "none"}
Game context: ${gameContext}

Player said:
${playerMessage}

IMPORTANT:
The player may ask ANY random question. Answer the actual question directly.
Do not just say hello unless the player only greeted you.
Do not repeat the player's message.
Do not ignore questions.
If the question is about the game, answer as a Roblox NPC.
If it is a normal question, answer simply in-character.

Rules:
- Output ONLY the NPC's spoken line.
- 4 to 22 words.
- No quotation marks.
- No roleplay labels like "NPC:".
- No hashtags.
- No emojis.
- Keep it safe for Roblox.
- Match the NPC persona.
`;
}

function safeReply(text) {
  if (!text || typeof text !== "string") return "hmm, my brain lagged";

  let reply = text
    .replace(/["“”]/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (reply.length > 110) {
    reply = reply.slice(0, 107).trim() + "...";
  }

  if (!reply) reply = "hmm, my brain lagged";

  return reply;
}

app.get("/", (req, res) => {
  res.json({
    ok: true,
    message: "Roblox NPC AI backend is running.",
    model: MODEL,
  });
});

app.post("/npc-chat", async (req, res) => {
  try {
    const secret = req.header("x-roblox-secret");

    if (secret !== SHARED_SECRET) {
      console.log("[npc-chat] blocked: wrong shared secret");
      return res.status(401).json({ error: "Unauthorized" });
    }

    const body = req.body || {};
    const prompt = makePrompt(body);

    console.log("[npc-chat] request", {
      mode: body.mode,
      npcName: body.npcName,
      persona: body.npcPersona,
      player: body.playerName,
      message: cleanText(body.playerMessage, 80),
    });

    const response = await client.responses.create({
      model: MODEL,
      input: prompt,
      max_output_tokens: 100,
    });

    const reply = safeReply(response.output_text);

    console.log("[npc-chat] reply:", reply);

    res.json({ reply });
  } catch (error) {
    console.error("[npc-chat] AI error:", error);

    res.status(500).json({
      error: "AI failed",
      reply: "my AI brain lagged. check Render logs",
    });
  }
});

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Roblox NPC AI backend running on port ${port}`);
});
