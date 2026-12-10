import { Annotation } from "@langchain/langgraph";

/**
 * A simplified finding structure for our MVP.
 */
export interface MinimalFinding {
  title: string;
  suggestion: string;
  file?: string;
  reviewer: string;
  confidenceScore?: number;
  confidenceReason?: string;
}

export interface TimelineMetric {
  node: string;
  start: number;
  end: number;
  duration: number;
  status: string;
}

/**
 * The GraphState defines the data flowing through our LangGraph pipeline.
 * Using Annotation.Root ensures properties are merged correctly when nodes return updates.
 */
export const GraphState = Annotation.Root({
  // Optional GitHub PR URL passed in from the CLI
  prUrl: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => ""
  }),

  // The raw code diff provided to the graph
  diff: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => ""
  }),
  
  // Categorization (e.g. ['frontend', 'backend']) used for routing
  fileCategories: Annotation<string[]>({
    reducer: (x, y) => y ?? x,
    default: () => []
  }),
  
  // Array of findings collected from parallel reviewers
  // We use a concat reducer so parallel nodes append to the array rather than overwrite it
  findings: Annotation<MinimalFinding[]>({
    reducer: (x, y) => x.concat(y),
    default: () => []
  }),
  
  // The final compiled summary string
  summary: Annotation<string>({
    reducer: (x, y) => y ?? x,
    default: () => ""
  }),

  // Array of timeline metrics to visualize node execution
  timeline: Annotation<TimelineMetric[]>({
    reducer: (x, y) => x.concat(y),
    default: () => []
  })
});

// Extract the TypeScript type from the Annotation
export type AgentState = typeof GraphState.State;
