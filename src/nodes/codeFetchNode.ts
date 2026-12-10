import { GraphState, GraphStateUpdate } from '../core/graph/state';
import * as fs from 'fs';
import * as path from 'path';

export const codeFetchNode = async (state: GraphState): Promise<GraphStateUpdate> => {
  const { targetFiles } = state;
  const fileContents: { filePath: string; content: string }[] = [];
  const errors: { failedNode: string; reason: string }[] = [];

  for (const file of targetFiles) {
    try {
      // In a real app, this might fetch from GitHub API using a tool.
      // Here we assume local files for now.
      const resolvedPath = path.resolve(process.cwd(), file);
      const content = await fs.promises.readFile(resolvedPath, 'utf8');
      fileContents.push({ filePath: file, content });
    } catch (error: any) {
      errors.push({ failedNode: 'codeFetchNode', reason: \`Failed to read \${file}: \${error.message}\` });
    }
  }

  if (errors.length > 0) {
    return { fileContents, errors };
  }

  return { fileContents };
};
