import { GraphState, GraphStateUpdate } from '../core/graph/state';
import { getLLMClient } from '../core/llm/client';
import { PromptTemplate } from '@langchain/core/prompts';

const AGGREGATION_PROMPT = \`
You are the Tech Lead. You have received three separate reviews (Security, Logic, Style) and some static analysis results for a PR.
Synthesize these inputs into a single, cohesive Markdown report for the developer.
Remove redundancies. Highlight the most critical issues first.

Static Analysis:
{staticAnalysis}

Security Review:
{security}

Logic Review:
{logic}

Style Review:
{style}
\`;

export const aggregationNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { staticAnalysisResults, securityReview, logicReview, styleReview } = state;
  let finalReport = '';
  const errors: { failedNode: string; reason: string }[] = [];

  try {
    const llm = getLLMClient();
    if (!llm) {
        throw new Error('LLM Client not initialized');
    }
    
    const prompt = PromptTemplate.fromTemplate(AGGREGATION_PROMPT);
    const formattedPrompt = await prompt.format({
      staticAnalysis: staticAnalysisResults.join('\\n'),
      security: securityReview.join('\\n'),
      logic: logicReview.join('\\n'),
      style: styleReview.join('\\n'),
    });
    
    const response = await llm.invoke(formattedPrompt);
    finalReport = response.content as string;
  } catch (error: any) {
    errors.push({ failedNode: 'aggregationNode', reason: error.message });
  }

  if (errors.length > 0) {
    return { finalReport: 'Aggregation failed due to errors.', errors, status: 'failed' };
  }

  return { finalReport, status: 'completed' };
};
