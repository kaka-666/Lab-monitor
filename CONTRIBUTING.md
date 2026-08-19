# Contributing Guide

Thanks for your interest in contributing to `lab-monitor`.

## Development Setup

1. Install dependencies:

```bash
npm install
```

2. Start local development server:

```bash
npm run dev
```

3. Run tests before submitting:

```bash
npm test
```

## How to Contribute

1. Fork this repository and create a feature branch from `main`.
2. Keep changes focused and small (one topic per pull request).
3. Add or update tests when behavior changes.
4. Update documentation when relevant (`README.md` and in-code comments).
5. Open a pull request with:
   - Clear motivation and summary
   - Test steps and results
   - Screenshots for UI changes (if applicable)

## Commit Message Suggestion

Use concise commit messages in imperative mood, for example:

- `feat: add alarm filter by channel`
- `fix: avoid duplicate point rendering`
- `docs: update deployment section`

## Reporting Issues

When opening an issue, include:

- Expected behavior
- Actual behavior
- Reproduction steps
- Runtime/environment details (OS, browser, Node.js version)

## Code Style

- Follow existing TypeScript and Vue style used in this repository.
- Prefer readable code and clear naming over clever shortcuts.
- Keep components and stores focused on a single responsibility.
