import OpenAI from "openai";
import * as readline from "node:readline";

import * as fs from "node:fs";

const client = new OpenAI({
  baseURL: "http://localhost:11434/v1",
  apiKey: "ollama",
});

// const MODEL = "qwen3:4b";
const MODEL = "gemma3:4b";
const systemPrompt = fs.readFileSync("hitesh_hindi.txt", "utf-8").trim();
const messages = [
  { role: "system", content: systemPrompt },
];

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function prompt(query) {
  return new Promise((resolve) => rl.question(query, resolve));
}

async function chat(userMessage) {
  messages.push({ role: "user", content: userMessage });

  const response = await client.chat.completions.create({
    model: MODEL,
    messages,

  });

  const assistantMessage = response.choices[0].message.content;
  messages.push({ role: "assistant", content: assistantMessage });

  return assistantMessage;
}

async function main() {
  console.log(`\n🤖 Chat with ${MODEL} (type "exit" to quit)\n`);

  while (true) {
    const userInput = await prompt("You: ");

    if (userInput.trim().toLowerCase() === "exit") {
      console.log("Bye!");
      rl.close();
      break;
    }

    if (!userInput.trim()) continue;

    try {
      const reply = await chat(userInput);
      console.log(`\nAssistant: ${reply}\n`);
    } catch (err) {
      console.error(`\nError: ${err.message}\n`);
    }
  }
}

main();
