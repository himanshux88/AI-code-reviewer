import { Octokit } from '@octokit/rest';
import { retry } from '@octokit/plugin-retry';
import { throttling } from '@octokit/plugin-throttling';
import { env } from '../../config/env';

// --- DOMAIN TYPES ---

export interface PullRequestContext {
  owner: string;
  repo: string;
  pullNumber: number;
}

export interface PullRequestDetails {
  title: string;
  description: string;
  headSha: string;
  baseSha: string;
  author: string;
  state: 'open' | 'closed' | 'merged';
}

export interface ReviewComment {
  path: string;
  position: number;
  body: string;
}

export interface ReviewSubmission {
  commitId: string;
  body: string;
  event: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT';
  comments: ReviewComment[];
}

export interface ExistingComment {
  id: number;
  path: string;
  position: number;
  body: string;
  user: string;
}

// --- AUTHENTICATION STRATEGIES ---

/**
 * Strategy interface to support switching between Personal Access Tokens
 * and GitHub App authentication without modifying the client logic.
 */
export interface IGitHubAuth {
  getAuthOptions(): Record<string, any>;
}

export class PersonalAccessTokenAuth implements IGitHubAuth {
  constructor(private token: string) {}
  
  getAuthOptions() {
    return { auth: this.token };
  }
}

export class GitHubAppAuth implements IGitHubAuth {
  constructor(private appId: string, private privateKey: string, private installationId: string) {}
  
  getAuthOptions() {
    throw new Error('GitHubAppAuth not yet implemented. Use @octokit/auth-app when ready.');
    // return { authStrategy: createAppAuth, auth: { appId, privateKey, installationId } };
  }
}

// --- ERROR HANDLING ---

export class GitHubClientError extends Error {
  constructor(message: string, public readonly cause?: any) {
    super(message);
    this.name = 'GitHubClientError';
  }
}

// --- GITHUB CLIENT INTERFACE ---

/**
 * Dependency Injection interface. 
 * Allows mocking the entire GitHub API in unit tests.
 */
export interface IGitHubClient {
  getPullRequest(context: PullRequestContext): Promise<PullRequestDetails>;
  getChangedFiles(context: PullRequestContext): Promise<string[]>;
  getRawDiff(context: PullRequestContext): Promise<string>;
  getFileContent(context: PullRequestContext, path: string, ref: string): Promise<string>;
  getExistingReviewComments(context: PullRequestContext): Promise<ExistingComment[]>;
  submitReview(context: PullRequestContext, review: ReviewSubmission): Promise<void>;
  updateReviewComment(context: PullRequestContext, commentId: number, body: string): Promise<void>;
}

// --- PRODUCTION GITHUB CLIENT ---

// Enhance standard Octokit with retry and throttling plugins for reliability
const ProductionOctokit = Octokit.plugin(retry, throttling);

export class GitHubClient implements IGitHubClient {
  private octokit: InstanceType<typeof ProductionOctokit>;
  
  // Immutability Caches (Performance: Avoid duplicate API calls during a single graph run)
  private prDetailsCache: Map<string, PullRequestDetails> = new Map();
  private rawDiffCache: Map<string, string> = new Map();

  constructor(authStrategy: IGitHubAuth) {
    const authOptions = authStrategy.getAuthOptions();

    this.octokit = new ProductionOctokit({
      ...authOptions,
      throttle: {
        onRateLimit: (retryAfter: number, options: any, octokit: any) => {
          octokit.log.warn(\`Rate limit exhausted for \${options.method} \${options.url}\`);
          // Retry automatically once
          if (options.request.retryCount === 0) {
            octokit.log.info(\`Retrying after \${retryAfter} seconds!\`);
            return true;
          }
        },
        onSecondaryRateLimit: (retryAfter: number, options: any, octokit: any) => {
          octokit.log.warn(\`Secondary rate limit detected for \${options.method} \${options.url}\`);
          if (options.request.retryCount === 0) {
            return true;
          }
        },
      },
      log: {
        debug: (msg: string) => console.debug(\`[GitHub Debug]\`, msg),
        info: (msg: string) => console.info(\`[GitHub Info]\`, msg),
        warn: (msg: string) => console.warn(\`[GitHub Warn]\`, msg),
        error: (msg: string) => console.error(\`[GitHub Error]\`, msg),
      }
    });
  }

  private getCacheKey(context: PullRequestContext): string {
    return \`\${context.owner}/\${context.repo}/\${context.pullNumber}\`;
  }

  public async getPullRequest(context: PullRequestContext): Promise<PullRequestDetails> {
    const cacheKey = this.getCacheKey(context);
    if (this.prDetailsCache.has(cacheKey)) {
      return this.prDetailsCache.get(cacheKey)!;
    }

    try {
      const startTime = Date.now();
      const { data } = await this.octokit.rest.pulls.get({
        owner: context.owner,
        repo: context.repo,
        pull_number: context.pullNumber,
      });
      console.log(\`[GitHub API] getPullRequest took \${Date.now() - startTime}ms\`);

      const details: PullRequestDetails = {
        title: data.title,
        description: data.body || '',
        headSha: data.head.sha,
        baseSha: data.base.sha,
        author: data.user?.login || 'unknown',
        state: data.state as 'open' | 'closed',
      };

      this.prDetailsCache.set(cacheKey, details);
      return details;
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to fetch PR details for \${cacheKey}\`, error);
    }
  }

  public async getChangedFiles(context: PullRequestContext): Promise<string[]> {
    try {
      const startTime = Date.now();
      const files: string[] = [];
      
      // Handle pagination for large PRs
      for await (const response of this.octokit.paginate.iterator(
        this.octokit.rest.pulls.listFiles,
        {
          owner: context.owner,
          repo: context.repo,
          pull_number: context.pullNumber,
          per_page: 100
        }
      )) {
        files.push(...response.data.map(f => f.filename));
      }
      
      console.log(\`[GitHub API] getChangedFiles took \${Date.now() - startTime}ms\`);
      return files;
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to fetch changed files for \${this.getCacheKey(context)}\`, error);
    }
  }

  public async getRawDiff(context: PullRequestContext): Promise<string> {
    const cacheKey = this.getCacheKey(context);
    if (this.rawDiffCache.has(cacheKey)) {
      return this.rawDiffCache.get(cacheKey)!;
    }

    try {
      const startTime = Date.now();
      // Custom mediaType required to get unified diff format instead of JSON
      const response = await this.octokit.rest.pulls.get({
        owner: context.owner,
        repo: context.repo,
        pull_number: context.pullNumber,
        mediaType: {
          format: 'diff'
        }
      });
      console.log(\`[GitHub API] getRawDiff took \${Date.now() - startTime}ms\`);

      const diffString = response.data as unknown as string;
      this.rawDiffCache.set(cacheKey, diffString);
      return diffString;
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to fetch raw diff for \${cacheKey}\`, error);
    }
  }

  public async getFileContent(context: PullRequestContext, path: string, ref: string): Promise<string> {
    try {
      const startTime = Date.now();
      const { data } = await this.octokit.rest.repos.getContent({
        owner: context.owner,
        repo: context.repo,
        path,
        ref,
      });
      console.log(\`[GitHub API] getFileContent took \${Date.now() - startTime}ms\`);

      if ('content' in data && data.encoding === 'base64') {
        return Buffer.from(data.content, 'base64').toString('utf-8');
      }
      throw new Error('Unsupported file content format returned from GitHub');
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to fetch content for \${path} at \${ref}\`, error);
    }
  }

  public async getExistingReviewComments(context: PullRequestContext): Promise<ExistingComment[]> {
    try {
      const startTime = Date.now();
      const comments: ExistingComment[] = [];

      for await (const response of this.octokit.paginate.iterator(
        this.octokit.rest.pulls.listReviewComments,
        {
          owner: context.owner,
          repo: context.repo,
          pull_number: context.pullNumber,
          per_page: 100
        }
      )) {
        comments.push(...response.data.map(c => ({
          id: c.id,
          path: c.path,
          position: c.position || 0,
          body: c.body,
          user: c.user?.login || 'unknown'
        })));
      }

      console.log(\`[GitHub API] getExistingReviewComments took \${Date.now() - startTime}ms\`);
      return comments;
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to fetch existing comments for \${this.getCacheKey(context)}\`, error);
    }
  }

  public async submitReview(context: PullRequestContext, review: ReviewSubmission): Promise<void> {
    try {
      const startTime = Date.now();
      
      // We batch the main body and all inline comments into a single API call for performance and rate limits
      await this.octokit.rest.pulls.createReview({
        owner: context.owner,
        repo: context.repo,
        pull_number: context.pullNumber,
        commit_id: review.commitId,
        body: review.body,
        event: review.event,
        comments: review.comments,
      });

      console.log(\`[GitHub API] submitReview (batch) took \${Date.now() - startTime}ms\`);
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to submit batched review for \${this.getCacheKey(context)}\`, error);
    }
  }

  public async updateReviewComment(context: PullRequestContext, commentId: number, body: string): Promise<void> {
    try {
      const startTime = Date.now();
      
      await this.octokit.rest.pulls.updateReviewComment({
        owner: context.owner,
        repo: context.repo,
        comment_id: commentId,
        body,
      });

      console.log(\`[GitHub API] updateReviewComment took \${Date.now() - startTime}ms\`);
    } catch (error: any) {
      throw new GitHubClientError(\`Failed to update comment \${commentId}\`, error);
    }
  }
}

// --- FACTORY ---

/**
 * Instantiates the production GitHub client using environment credentials.
 */
export const createGitHubClient = (): IGitHubClient => {
  if (!env.GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN environment variable is missing');
  }
  const authStrategy = new PersonalAccessTokenAuth(env.GITHUB_TOKEN);
  return new GitHubClient(authStrategy);
};
