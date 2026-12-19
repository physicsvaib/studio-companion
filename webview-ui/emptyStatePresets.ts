export interface LanguagePreset {
  id: string;
  label: string;
  suggestions: Array<{ label: string; prompt: string }>;
}

export const LANGUAGE_PRESETS: LanguagePreset[] = [
  {
    id: 'typescript',
    label: 'TypeScript / JS',
    suggestions: [
      { label: 'Explain open file', prompt: 'Explain what the active file does and highlight any potential issues.' },
      { label: 'Find bugs', prompt: 'Review the active file for bugs, edge cases, and async/null handling gaps.' },
      { label: 'Write unit tests', prompt: 'Write unit tests for the active TypeScript/JavaScript file.' },
      { label: 'Refactor & types', prompt: 'Refactor the active file for cleaner modularity and strict TypeScript types.' },
    ],
  },
  {
    id: 'python',
    label: 'Python',
    suggestions: [
      { label: 'Explain open file', prompt: 'Explain what the active Python file does and its data flow.' },
      { label: 'Find bugs', prompt: 'Review the active Python file for edge cases, exceptions, and performance issues.' },
      { label: 'Write pytest tests', prompt: 'Write pytest unit tests for the active Python module.' },
      { label: 'Add type hints', prompt: 'Refactor the active Python file with clean type hints and docstrings.' },
    ],
  },
  {
    id: 'rust',
    label: 'Rust',
    suggestions: [
      { label: 'Explain ownership/flow', prompt: 'Explain the ownership, lifetimes, and logic in the active Rust file.' },
      { label: 'Review safety & errors', prompt: 'Check the active Rust file for unwrap() risks, Result handling, and edge cases.' },
      { label: 'Write cargo tests', prompt: 'Write #[cfg(test)] unit tests for the active Rust module.' },
      { label: 'Idiomatic refactor', prompt: 'Refactor the active Rust code to be more idiomatic and modular.' },
    ],
  },
  {
    id: 'go',
    label: 'Go',
    suggestions: [
      { label: 'Explain package/file', prompt: 'Explain what the active Go file does and how errors/goroutines are handled.' },
      { label: 'Find concurrency bugs', prompt: 'Review the active Go file for race conditions, nil checks, and error wrapping.' },
      { label: 'Write table tests', prompt: 'Write idiomatic Go table-driven unit tests for the active file.' },
      { label: 'Simplify interfaces', prompt: 'Refactor the active Go file into smaller, cohesive functions.' },
    ],
  },
  {
    id: 'java',
    label: 'Java',
    suggestions: [
      { label: 'Explain class/service', prompt: 'Explain the responsibilities and dependencies of the active Java class.' },
      { label: 'Find bugs & NPEs', prompt: 'Review the active Java file for null safety, resource leaks, and edge cases.' },
      { label: 'Write JUnit tests', prompt: 'Write JUnit 5 unit tests for the active Java class.' },
      { label: 'SOLID refactor', prompt: 'Refactor the active Java class following SOLID principles.' },
    ],
  },
  {
    id: 'cpp',
    label: 'C / C++',
    suggestions: [
      { label: 'Explain & memory check', prompt: 'Explain the active C/C++ file and check for memory leaks or UB.' },
      { label: 'Find bugs', prompt: 'Review the active C/C++ file for pointer safety, bounds, and resource cleanup.' },
      { label: 'Write unit tests', prompt: 'Write unit tests for the active C/C++ module.' },
      { label: 'Modernize RAII', prompt: 'Refactor the active C/C++ code for cleaner RAII and modularity.' },
    ],
  },
  {
    id: 'general',
    label: 'General',
    suggestions: [
      { label: 'Explain open file', prompt: 'Explain what the active file does and highlight any potential issues.' },
      { label: 'Find bugs', prompt: 'Review the active file for bugs, edge cases, and error handling gaps.' },
      { label: 'Write tests', prompt: 'Write comprehensive unit tests for the active file.' },
      { label: 'Refactor', prompt: 'Refactor the active file to improve clarity and maintainability.' },
    ],
  },
];
