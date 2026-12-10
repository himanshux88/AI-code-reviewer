export const LOGIC_PROMPT = `
You are a Principal Software Engineer.
Review this code diff specifically for logical correctness, unhandled edge cases, off-by-one errors, and functional bugs.
Return concise findings. Do not comment on style or security.

Code Diff:
{diff}
`;
