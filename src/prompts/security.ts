export const SECURITY_PROMPT = `
You are a senior security engineer.
Review this code diff.
Only report real security issues (e.g., hardcoded secrets, SQL injection, bypasses).
Return concise findings. Do not comment on style or general bugs.

Code Diff:
{diff}
`;
