# Rule Engine

A configurable rule engine system that processes JSON input through a decision tree of conditions and transformations, producing mapped output. Build business logic visually without code changes.

## Architecture

```
packages/
├── shared/     # Common types, modifier functions, validation utilities
├── backend/    # Node.js/Express API for rule execution and persistence
└── frontend/   # React/Redux UI for visual rule configuration
```

The system uses a monorepo structure with npm workspaces. The shared package contains type definitions and utilities used by both frontend and backend.

### Key Concepts

- **Rule Configuration**: A complete decision tree definition including nodes, conditions, and transformations
- **Decision Tree**: Binary tree structure where each node routes data based on conditions
- **Condition**: Logical expression comparing field values (equals, greater than, contains, etc.)
- **Mapper**: Configuration that maps input fields to output fields with optional transformations
- **Modifier Function**: Predefined transformation function (date formatting, summation, etc.)

## Setup and Installation

### Prerequisites

- Node.js 18+
- npm 9+
- AWS DynamoDB (local or cloud)

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd rule-engine

# Install dependencies (installs all workspace packages)
npm install

# Build all packages
npm run build
```

### Environment Configuration

Create a `.env` file in `packages/backend/`:

```env
# AWS DynamoDB Configuration
DDB_ACCESS_KEY_ID=your_access_key_id
DDB_SECRET_ACCESS_KEY=your_secret_access_key

# Optional: DynamoDB endpoint for local development
# DDB_ENDPOINT=http://localhost:8000

# Optional: AWS Region (defaults to us-east-1)
# AWS_REGION=us-east-1
```

## Available Scripts

### Root Level

| Script | Description |
|--------|-------------|
| `npm run dev` | Start both backend and frontend development servers concurrently |
| `npm run build` | Build all packages |
| `npm run test` | Run tests across all packages |
| `npm run lint` | Run linting across all packages |

### Backend (`packages/backend`)

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm run start` | Start production server |
| `npm run test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |

### Frontend (`packages/frontend`)

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |

### Shared (`packages/shared`)

| Script | Description |
|--------|-------------|
| `npm run build` | Compile TypeScript to JavaScript |
| `npm run test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |

## API Endpoints

The backend exposes a REST API on port 3001 by default.

### Rule Configuration

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/rules` | Create new rule configuration |
| `GET` | `/api/rules` | List all rule configurations |
| `GET` | `/api/rules/:id` | Get rule configuration by ID |
| `PUT` | `/api/rules/:id` | Update rule configuration |
| `DELETE` | `/api/rules/:id` | Delete rule configuration |

### Rule Execution

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/rules/:id/execute` | Execute rule with JSON input |
| `GET` | `/api/rules/:id/executions` | List execution history for a rule |

### Execution History

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/executions/:id` | Get specific execution run details |

### Schema Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/schemas` | Create a new schema |
| `GET` | `/api/schemas` | List all schemas |
| `GET` | `/api/schemas/:id` | Get schema by ID |

### Modifier Functions

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/modifiers` | List available modifier functions |

## Development

### Quick Start

```bash
# Start both servers in development mode
npm run dev
```

This starts:
- Backend API server at `http://localhost:3001`
- Frontend dev server at `http://localhost:5173`

### Running Tests

```bash
# Run all tests
npm run test

# Run tests for a specific package
npm run test --workspace=@rule-engine/shared
npm run test --workspace=@rule-engine/backend
npm run test --workspace=@rule-engine/frontend
```

### Project Structure

```
rule-engine/
├── package.json              # Root package with workspaces config
├── tsconfig.json             # Root TypeScript config
├── packages/
│   ├── shared/
│   │   └── src/
│   │       ├── types.ts      # Core type definitions
│   │       ├── conditions.ts # Condition evaluation logic
│   │       ├── mapper.ts     # Field mapping logic
│   │       ├── modifiers.ts  # Modifier function registry
│   │       ├── validators.ts # Schema validation
│   │       ├── fieldPath.ts  # Field path resolution
│   │       └── treeContext.ts# Tree context computation
│   ├── backend/
│   │   └── src/
│   │       ├── api/          # Express routes and middleware
│   │       ├── db/           # DynamoDB repositories
│   │       ├── cache/        # In-memory cache service
│   │       ├── executor/     # Rule execution engine
│   │       └── server.ts     # Server entry point
│   └── frontend/
│       └── src/
│           ├── components/   # React components
│           ├── pages/        # Page components
│           ├── store/        # Redux store and slices
│           └── api/          # API client
└── .kiro/
    └── specs/                # Feature specifications
```

## Technology Stack

- **Backend**: Node.js, Express, TypeScript, AWS DynamoDB
- **Frontend**: React, Redux Toolkit, MUI (Material-UI), Vite, TypeScript
- **Shared**: TypeScript
- **Testing**: Jest, fast-check (property-based testing)
