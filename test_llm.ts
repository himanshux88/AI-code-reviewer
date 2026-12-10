import { llm } from "./src/core/llm/client";
async function run() {
  try {
    console.log("Calling LLM...");
    const res = await llm.invoke("Say hello");
    console.log("Response:", res.content);
  } catch (e) {
    console.error("LLM Error:", e);
  }
}
run();
