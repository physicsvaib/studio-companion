# Project Guidance

## Configuration & Dependencies
- Pin all production dependencies in `package.json` to exact versions or use `~` for minor patching; avoid loose `*` wildcards to prevent unexpected breaking changes.
- Enforce strict TypeScript mode (`strict: true`) in `tsconfig.json` to catch type errors at compile time, including `noImplicitAny`.
- Rust crates must specify an edition compatible with the project (e.g., 2021) and use semantic versioning for external dependencies.

## Code Quality & Linting
- Enforce ESLint and Prettier rules for all JavaScript/TypeScript files to maintain consistent formatting and logic standards across the codebase.
- Run Clippy on Rust code before merging; ensure `doc = "..."` comments are present on all public functions and structs for documentation generation.
- Use `.gitignore` to exclude node_modules, target directories, and build artifacts from version control to keep repositories clean.

## Testing Strategy
- Unit tests must be written for every module using Jest/Vitest (TS) or Cargo test (Rust); coverage should exceed 80% on critical paths.
- Integration tests are required for API endpoints, database connections, or file I/O operations to validate end-to-end functionality in isolation.
- CI pipelines must automatically trigger linting and testing on every push and pull request to prevent regressions from reaching production.

## Version Control & Branching
- Use conventional commit messages (e.g., `feat: add user auth`, `fix: resolve null pointer`) for clear changelog generation and automated documentation updates.
- All development work should be done in feature branches off the protected `main` branch to ensure stability during active releases.
- Merge commits via Squash or Rebase to keep the main branch history linear, readable, and free of unnecessary merge noise.
