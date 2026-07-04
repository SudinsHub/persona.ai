import OpenAI from "openai";
import * as fs from "node:fs";
import * as path from "node:path";

const MODEL = "gemini-3.1-flash-lite";

// Stateful memory in module scope (persists across requests in dev/prod Node instances)
let currentKeyIndex = 0;
let lastRotationTime = Date.now();
const TEN_MINUTES_MS = 10 * 60 * 1000;

function checkRotationReset() {
  const now = Date.now();
  if (now - lastRotationTime >= TEN_MINUTES_MS) {
    if (currentKeyIndex !== 0) {
      console.log(`[KeyRotation] 10 minutes elapsed since last rotation. Resetting active key index from Key ${currentKeyIndex + 1} to Key 1.`);
      currentKeyIndex = 0;
    }
    lastRotationTime = now;
  }
}

export async function POST(request) {
  try {
    const { tutor, messages } = await request.json();

    // Select system prompt based on tutor dropdown selection
    const isPiyush = tutor === "piyush";
    const promptFilename = isPiyush ? "piyush_system_prompt.txt" : "hitesh_combined_system_prompt.txt";
    const promptPath = path.join(process.cwd(), promptFilename);
    
    let systemPrompt = "";
    if (fs.existsSync(promptPath)) {
      systemPrompt = fs.readFileSync(promptPath, "utf-8").trim();
    } else {
      throw new Error(`System prompt file not found: ${promptFilename}`);
    }

    // Prepend the system prompt to the message list
    const apiMessages = [
      { role: "system", content: systemPrompt },
      ...messages
    ];

    // Check if 10 minutes elapsed since last rotation to reset back to Key 1
    checkRotationReset();

    // Load Gemini API Keys from environment
    const keys = [
      process.env.GEMINI_API_KEY_1,
      process.env.GEMINI_API_KEY_2,
      process.env.GEMINI_API_KEY_3
    ].map(k => k?.trim()).filter(Boolean);

    if (keys.length === 0) {
      return new Response(
        JSON.stringify({ error: "No Gemini API keys configured. Please configure GEMINI_API_KEY_1, GEMINI_API_KEY_2, GEMINI_API_KEY_3 in your environment variables or .env.local file." }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Safeguard index bounds in case environment variables count changed dynamically
    if (currentKeyIndex >= keys.length) {
      currentKeyIndex = 0;
    }

    let lastError = null;
    let success = false;
    let reply = "";

    // Iterate starting from the persistent active key index. No rolling back to earlier keys in this call.
    while (currentKeyIndex < keys.length) {
      const apiKey = keys[currentKeyIndex];
      try {
        const client = new OpenAI({
          apiKey: apiKey,
          baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
        });

        console.log(`[KeyRotation] Attempting completion using Key ${currentKeyIndex + 1}...`);
        const response = await client.chat.completions.create({
          model: MODEL,
          messages: apiMessages,
        });

        reply = response.choices[0].message.content;
        success = true;
        break; // Request succeeded! Exit try loop.
      } catch (error) {
        lastError = error;
        const isRateLimit = 
          error.status === 429 || 
          String(error.message).includes("429") || 
          String(error.message).toLowerCase().includes("resource exhausted") ||
          String(error.message).toLowerCase().includes("rate limit");

        if (isRateLimit && currentKeyIndex + 1 < keys.length) {
          console.warn(`[KeyRotation] Key ${currentKeyIndex + 1} returned 429 (Resource Exhausted). Rotating state to Key ${currentKeyIndex + 2}.`);
          currentKeyIndex++;
          lastRotationTime = Date.now();
          continue; // Re-evaluate using next key
        } else {
          // If not 429, or if we have hit the last key in our chain, stop and return the error
          break;
        }
      }
    }

    if (success) {
      return new Response(JSON.stringify({ reply }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Check if the final failure is a rate limit error
    const isFinalRateLimit = 
      lastError.status === 429 || 
      String(lastError.message).includes("429") || 
      String(lastError.message).toLowerCase().includes("resource exhausted") ||
      String(lastError.message).toLowerCase().includes("rate limit");

    if (isFinalRateLimit) {
      return new Response(
        JSON.stringify({ error: "Resource Exhausted" }),
        {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({ error: lastError?.message || "Failed to process chat completion" }),
      {
        status: lastError?.status || 500,
        headers: { "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error("Chat API error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to process chat completion" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
