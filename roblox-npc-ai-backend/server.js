// server.js
// Real AI backend for Roblox NPC chat.
// Keep your OpenAI API key on this server, never inside Roblox.

import express from "express";
import cors from "cors";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "20kb" }));

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const MODEL = process.env.OPENAI_MODEL || "gpt-5.5";
const SHARED_SECRET = process.env.AI_SHARED_SECRET || "CHANGE_THIS_SECRET";

function cleanText(value, maxLength = 200) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function makePrompt(body) {
  const mode = cleanText(body.mode, 40);
  const npcName = cleanText(body.npcName, 40) || "NPC";
  const npcPersona = cleanText(body.npcPersona, 40) || "Friendly";
  const playerName = cleanText(body.playerName, 40) || "Player";
  const playerMessage = cleanText(body.playerMessage, 160);
  const gameContext = cleanText(body.gameContext, 400);
  const nearbyNpcNames = Array.isArray(body.nearbyNpcNames)
    ? body.nearbyNpcNames.slice(0, 6).map((x) => cleanText(String(x), 30)).filter(Boolean)
    : [];

  const personaGuide = {
    Friendly: "warm, casual, supportive",
    Shy: "quiet, gentle, a little nervous",
    Funny: "silly, playful, meme-like but not too random",
    Serious: "calm, organized, protective",
    Curious: "asks questions and notices details",
    Dramatic: "extra, theatrical, emotional",
  }[npcPersona] || "casual and believable";

  if (mode === "npc_to_npc") {
    return `
You are writing ONE Roblox NPC bubble chat line.
NPC name: ${npcName}
NPC persona: ${npcPersona} (${personaGuide})
Nearby NPCs: ${nearbyNpcNames.join(", ") || "none"}
Context: ${gameContext}

Make the NPC say one natural short line to another NPC.
Rules:
- Output ONLY the NPC's spoken line.
- 3 to 12 words.
- No quotation marks.
- No hashtags.
- No roleplay labels.
- Keep it safe for Roblox.
- Sound like a real casual Roblox NPC, not random nonsense.
`;
  }

  return `
You are a Roblox city NPC replying to a player in bubble chat.
NPC name: ${npcName}
NPC persona: ${npcPersona} (${personaGuide})
Player name: ${playerName}
Nearby NPCs: ${nearbyNpcNames.join(", ") || "none"}
Game context: ${gameContext}
Player said: ${playerMessage}

Reply as this NPC.
Rules:
- Output ONLY the NPC's spoken line.
- 3 to 18 words.
- No quotation marks.
- No hashtags.
- No roleplay labels.
- Do not claim you are a real human.
- Keep it safe for Roblox.
- If the player gives a command, acknowledge it naturally.
- Match the persona.
`;
}

function safeReply(text) {
  if (!text || typeof text !== "string") return "hmm";
  let reply = text
    .replace(/["“”]/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Keep bubble chat short.
  if (reply.length > 90) reply = reply.slice(0, 87).trim() + "...";
  if (!reply) reply = "hmm";

  return reply;
}

app.get("/", (req, res) => {
  res.json({
    ok: true,
    message: "Roblox NPC AI backend is running.",
  });
});

app.post("/npc-chat", async (req, res) => {
  try {
    const secret = req.header("x-roblox-secret");

    if (secret !== SHARED_SECRET) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const prompt = makePrompt(req.body || {});

    const response = await client.responses.create({
      model: MODEL,
      input: prompt,
      max_output_tokens: 80,
    });

    const reply = safeReply(response.output_text);

    res.json({ reply });
  } catch (error) {
    console.error("AI error:", error);
    res.status(500).json({
      error: "AI failed",
      reply: "my brain lagged for a second",
    });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Roblox NPC AI backend running on port ${port}`);
});
