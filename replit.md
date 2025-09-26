# JobParser Pro

## Overview

JobParser Pro is an AI-powered job description analysis application that automatically extracts and structures key information from raw job postings. The system uses OpenAI's GPT-5 model to parse unstructured job descriptions and extract relevant details like company name, position, location, work type, contact information, and posting dates. Users can input job descriptions through a web interface, view parsed results in a dashboard format, and manage their job data with full CRUD operations.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Full-Stack Architecture
The application follows a monorepo structure with clear separation between client, server, and shared code. The frontend is built with React and TypeScript, while the backend uses Express.js with Node.js. The architecture supports both development and production environments with proper build processes.

### Frontend Architecture
- **Framework**: React 18 with TypeScript for type safety
- **UI Components**: Shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design tokens and CSS variables
- **State Management**: TanStack Query (React Query) for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Forms**: React Hook Form with Zod validation for form handling

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **API Design**: RESTful API with proper HTTP status codes and error handling
- **Request Processing**: JSON parsing, URL encoding, and request logging middleware
- **Error Handling**: Centralized error handling with custom error responses
- **Development Tools**: Hot reloading with Vite integration in development mode

### Database Layer
- **ORM**: Drizzle ORM for type-safe database operations
- **Database**: PostgreSQL with Neon serverless connection
- **Schema Management**: Code-first schema definition with migration support
- **Connection**: Connection pooling with @neondatabase/serverless
- **Validation**: Zod schemas for runtime type validation and API contracts

### AI Integration
- **Provider**: OpenAI GPT-5 for natural language processing
- **Functionality**: Intelligent parsing of unstructured job descriptions
- **Data Extraction**: Structured extraction of company, position, location, work type, and contact details
- **Confidence Scoring**: AI confidence ratings for extracted information quality assessment

### Authentication & Security
The current implementation includes a basic user schema but authentication is not yet implemented. The application uses secure HTTP practices and environment variable management for sensitive configuration.

### Build & Deployment
- **Development**: Vite dev server with hot reloading and runtime error overlays
- **Production**: Static asset building with Express.js server bundling via esbuild
- **Environment**: Environment-specific configurations with NODE_ENV detection
- **Assets**: Proper asset resolution and public directory serving

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: PostgreSQL serverless database connection
- **drizzle-orm**: Type-safe ORM for database operations
- **drizzle-kit**: Database schema management and migrations
- **openai**: Official OpenAI API client for GPT integration

### UI & Frontend
- **@tanstack/react-query**: Server state management and caching
- **@radix-ui/***: Accessible UI component primitives
- **tailwindcss**: Utility-first CSS framework
- **wouter**: Minimal client-side routing
- **react-hook-form**: Form state management and validation

### Development & Build Tools
- **vite**: Fast development server and build tool
- **tsx**: TypeScript execution for Node.js
- **esbuild**: Fast JavaScript bundler for server-side code
- **@replit/vite-plugin-***: Replit-specific development enhancements

### Utilities
- **zod**: Schema validation and type inference
- **date-fns**: Date manipulation and formatting
- **clsx & tailwind-merge**: Conditional CSS class handling
- **class-variance-authority**: Component variant management