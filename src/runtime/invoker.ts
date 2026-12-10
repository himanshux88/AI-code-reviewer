// Wrapper for compiling and invoking the graph with a thread_id
import { graphBuilder } from '../core/graph/builder';
import { MemorySaver } from '@langchain/langgraph';
import { env } from '../config/env';

/**
 * Invokes the AI Code Reviewer graph.
 * 
 * LangSmith Integration:
 * To enable full tracing and observability for production, simply ensure these 
 * environment variables are set before execution:
 * - LANGCHAIN_TRACING_V2=true
 * - LANGCHAIN_API_KEY=<your_api_key>
 * - LANGCHAIN_PROJECT=AI_Code_Reviewer_V2
 */
export const invokeGraph = async (payload: any, threadId: string) => {
  // 1. Initialize Checkpointer
  // For production, use PostgresSaver or similar. MemorySaver is strictly for local dev/testing.
  const checkpointer = new MemorySaver();

  // 2. Compile Graph with Human-in-the-Loop Interrupt
  const app = graphBuilder.compile({
    checkpointer,
    // The graph will completely pause execution right BEFORE hitting this node.
    // This allows a human to review the state.finalSummary, modify it if needed,
    // and then manually resume the graph execution.
    interruptBefore: ["postReview"]
  });

  console.log(\`[System] Starting Graph Execution for Thread: \${threadId}\`);
  
  // 3. Initial Invocation
  const stream = await app.stream(payload, { 
    configurable: { thread_id: threadId },
    streamMode: "values" 
  });

  // Example of consuming the stream to show progression
  for await (const state of stream) {
    const currentStatus = state.status || 'running';
    console.log(\`[Graph Status Update] \${currentStatus}\`);
  }

  // 4. Checking if we paused for human approval
  const finalState = await app.getState({ configurable: { thread_id: threadId } });
  
  if (finalState.next.includes('postReview')) {
    console.log('\\n[Human In The Loop] Execution paused! Waiting for approval.');
    console.log('To approve and resume, the client application would call:');
    console.log(\`await app.invoke(null, { configurable: { thread_id: "\${threadId}" } })\`);
  }

  return finalState;
};
