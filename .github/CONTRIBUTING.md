# Contributing to ODV Platform

Thank you for your interest in contributing to the ODV Platform! This document provides guidelines and workflows for contributing to our codebase.

## Table of Contents
- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Branching Strategy](#branching-strategy)
- [Commit Guidelines](#commit-guidelines)
- [Pull Request Process](#pull-request-process)
- [Code Style Guidelines](#code-style-guidelines)
- [Testing Requirements](#testing-requirements)
- [Documentation](#documentation)
- [AI-Assisted Development](#ai-assisted-development)

## Code of Conduct

We are committed to providing a welcoming and inclusive environment. All contributors must:
- Be respectful and professional in all interactions
- Welcome newcomers and help them get started
- Focus on constructive criticism and collaborative problem-solving
- Respect differing viewpoints and experiences

## Getting Started

1. **Fork the Repository**
   ```bash
   # Clone your fork
   git clone https://github.com/YOUR_USERNAME/odv-platform.git
   cd odv-platform
   
   # Add upstream remote
   git remote add upstream https://github.com/ODV-PLATFORM/odv-platform.git
   ```

2. **Set Up Development Environment**
   ```bash
   # Install dependencies
   npm install
   cd odv-truest && npm install
   cd ../gseat-pro && npm install
   
   # Set up environment variables
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Verify Setup**
   ```bash
   # Run tests
   npm test
   
   # Start development server
   cd odv-truest && npm start
   ```

## Development Workflow

### 1. Stay Updated
```bash
# Fetch latest changes
git fetch upstream
git checkout main
git merge upstream/main
```

### 2. Create Feature Branch
```bash
# Branch naming convention: type/description
git checkout -b feature/add-valet-dashboard
# or
git checkout -b fix/assignment-timezone-bug
# or
git checkout -b docs/update-api-guide
```

### 3. Make Changes
- Write clean, self-documenting code
- Follow the project's architectural patterns
- Update tests as needed
- Add documentation for new features

### 4. Commit Changes
Follow our commit message conventions (see below)

### 5. Push and Create PR
```bash
git push origin feature/your-feature-name
# Then create a Pull Request on GitHub
```

## Branching Strategy

### Main Branches
- `main` - Production-ready code
- `develop` - Integration branch for features
- `feat/solid-gold-bricks` - Current active development branch

### Feature Branches
- `feature/*` - New features
- `fix/*` - Bug fixes
- `docs/*` - Documentation updates
- `refactor/*` - Code refactoring
- `test/*` - Test additions/updates
- `chore/*` - Maintenance tasks

### Branch Protection Rules
- `main` branch is protected
- All changes must go through PR review
- Requires passing CI/CD checks
- Requires up-to-date with main before merging

## Commit Guidelines

We follow [Conventional Commits](https://www.conventionalcommits.org/) specification:

### Format
```
<type>(<scope>): <subject>

<body>

<footer>
```

### Types
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Test additions or updates
- `chore`: Maintenance tasks
- `perf`: Performance improvements
- `ci`: CI/CD changes

### Examples
```bash
# Feature commit
git commit -m "feat(payouts): add weekly payout summary dashboard

- Implement PayoutSummaryPanel component
- Add Firebase listeners for real-time updates
- Include PowerScore calculations in summary"

# Bug fix commit
git commit -m "fix(assignments): correct timezone handling for Pacific clients

Fixes #234"

# Documentation commit
git commit -m "docs(api): update webhook configuration guide"
```

### AI-Assisted Commits
For commits made with AI assistance:
```bash
git commit -m "feat(scheduler): implement intelligent shift recommendations

AI-assisted implementation of shift recommendation algorithm

🤖 Generated with [ChatGPT Codex]
Co-Authored-By: AI Assistant <ai@openai.com>"
```

## Pull Request Process

1. **Before Creating a PR**
   - Ensure your branch is up-to-date with main
   - Run all tests locally
   - Review your own changes
   - Update documentation if needed

2. **Creating the PR**
   - Use the PR template
   - Provide clear description of changes
   - Link related issues
   - Add screenshots for UI changes
   - Specify any breaking changes

3. **PR Review Process**
   - At least one approval required
   - Address all review comments
   - Keep PR focused and reasonably sized
   - Squash commits before merging

4. **Merging Strategy**
   - We use **squash and merge** for clean history
   - PR title becomes the commit message
   - Delete branch after merging

## Code Style Guidelines

### JavaScript/React
- Use ES6+ features
- Follow React hooks best practices
- Prefer functional components
- Use meaningful variable/function names

### File Organization
```
/bricksOS/[brick-name]/
  ├── components/      # React components
  ├── services/       # Business logic
  ├── hooks/          # Custom hooks
  └── brick.config.ts # Brick configuration
```

### Component Naming
- Components: PascalCase (e.g., `PayoutDashboard.jsx`)
- Utilities: camelCase (e.g., `calculatePowerScore.js`)
- Constants: UPPER_SNAKE_CASE (e.g., `MAX_RETRIES`)

### Imports Order
1. External libraries
2. Internal libraries/services
3. Components
4. Utilities/helpers
5. Styles/assets

## Testing Requirements

### Unit Tests
- Test individual functions and components
- Aim for 80% code coverage
- Use Jest and React Testing Library

### Integration Tests
- Test component interactions
- Test Firebase operations
- Mock external dependencies

### Manual Testing
- Test on different browsers
- Test responsive design
- Verify mobile app compatibility

## Documentation

### Code Documentation
- Add JSDoc comments for functions
- Document complex logic
- Include usage examples

### Feature Documentation
- Update README for new features
- Add to relevant documentation files
- Include in CHANGELOG.md

### API Documentation
- Document all endpoints
- Include request/response examples
- Note authentication requirements

## AI-Assisted Development

### Using AI Tools
We support AI-assisted development with:
- ChatGPT Codex for automated PRs
- Claude for code analysis and improvements
- GitHub Copilot for code suggestions

### AI Development Guidelines
1. **Always Review AI-Generated Code**
   - Verify logic correctness
   - Check for security issues
   - Ensure code style compliance

2. **Document AI Usage**
   - Mark AI-assisted commits
   - Note AI tools used in PRs
   - Credit AI contributions

3. **AI Integration Points**
   - `/agents/` - AI agent configurations
   - Matrix commands for automated tasks
   - Autonomous building capabilities

### AI PR Workflow
```bash
# For AI-generated changes
git commit -m "feat: [AI] implement feature X

This commit was generated by ChatGPT Codex
Task: [describe the task given to AI]

🤖 Generated with [Tool Name]
Co-Authored-By: AI Assistant <ai@provider.com>"
```

## Environment-Specific Guidelines

### Desktop Development (GSeat-Pro)
- Focus on desktop UI/UX
- Test with keyboard navigation
- Optimize for larger screens

### RunPod Development (AI Services)
- Ensure GPU compatibility
- Monitor resource usage
- Test distributed processing

### Mobile Development
- Test on iOS and Android
- Verify offline capabilities
- Optimize for touch interfaces

## Getting Help

- **Discord**: Join our development channel
- **Issues**: Check existing issues or create new ones
- **Documentation**: Refer to `/docs/` directory
- **AI Assistants**: Use Matrix commands for guidance

## Recognition

We value all contributions! Contributors will be:
- Listed in CONTRIBUTORS.md
- Mentioned in release notes
- Invited to contributor meetings

Thank you for helping make ODV Platform better! 🚀