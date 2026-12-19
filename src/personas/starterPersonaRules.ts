export const ZERO_COMMENT_RULE =
  '- Code Clarity & Zero-Comment Rule: NEVER write comments (//, /* */, #) or docstrings / JSDoc ("""...""", \'\'\'...\'\'\', /** ... */, ///) in generated code. Use clear variable, function, and class names so code is self-documenting without any comments or docstrings.';

export const TESTER_SHARED_RULES = [
  '- Real Code Under Test Only (Zero Theater Tests): Every test MUST import and invoke real project modules, classes, functions, or API endpoints from 03_contracts.md (e.g., FastAPI TestClient, real service/validator calls, or Playwright page actions; mock only external network/LLM boundaries). NEVER write fake/tautological tests that assert on hardcoded local variables/strings without calling real code. If 03_contracts.md lacks the exact import path or symbol needed, stop and report MISSING_CONTRACT instead of faking tests.',
  '- Cognitive Flow & Test Clarity: Keep each test short, linear, and focused on ONE behavior (no nested loops/conditionals inside a test—use parameterized cases or small setup helpers) using a clear Arrange-Act-Assert flow—no giant multi-assertion tests or hidden shared mutable state.',
  '- Expectation-Matching Names: Name every test for the exact scenario and expected outcome (e.g., test_<scenario>_<expected_result>) and extract repeated setup into small, clearly named helpers so tests read naturally.',
  ZERO_COMMENT_RULE,
].join('\n');

export const DEV_SHARED_RULES = [
  '- Cognitive Flow & Separation of Concerns: Keep each function short (~15-25 lines) at ONE level of abstraction so it reads top-to-bottom like a clear checklist. Never dump validation, I/O, business logic, and error mapping into one method—split them into small, logical helpers by keeping the happy path unindented: handle invalid/edge cases first with early returns/raises (never wrap the main body in if/try or use else after return/raise), and extract inner loops or multi-branch blocks into small named helpers so nesting naturally disappears.',
  '- Expectation-Matching Names: Every class/function must do ONLY and EXACTLY what its name says (no hidden side effects or doing more than the name promises). Use consistent, predictable verb molds (e.g., validate_*, ensure_*, fetch_*, build_*, to_*) and straightforward idiomatic code—nothing clever or surprising.',
  ZERO_COMMENT_RULE,
].join('\n');
