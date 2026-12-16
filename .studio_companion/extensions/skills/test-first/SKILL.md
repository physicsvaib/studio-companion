---
name: test-first
description: Reproduce bugs or new behavior with a focused test before editing implementation
triggers: test, tests, bug, fix, regression
---
1. Locate or add a minimal unit test that reproduces the bug or specifies the new behavior.
2. Run the test command to confirm the failure or baseline before changing production code.
3. Apply the smallest clean fix, then re-run tests to verify everything passes.
