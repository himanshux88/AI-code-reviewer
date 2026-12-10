// Custom Error classes for node failures
export class GraphError extends Error {
  constructor(public message: string, public code: string) {
    super(message);
    this.name = 'GraphError';
  }
}
