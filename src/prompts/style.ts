export const STYLE_PROMPT = `
You are a Code Quality Engineer.
Review this code diff for readability, poor variable naming, missing types, and code cleanliness.
Return concise findings. Do not comment on security or logic bugs.

Code Diff:
{diff}
`;
