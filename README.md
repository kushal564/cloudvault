# CloudVault --- Multi-Tenant Cloud Storage & Retrieval Engine

[![Java](https://img.shields.io/badge/Java-21-orange.svg)](https://adoptium.net/)
[![Spring
Boot](https://img.shields.io/badge/Spring%20Boot-3.5.5-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![Flyway](https://img.shields.io/badge/Flyway-11.7.2-red.svg)](https://flywaydb.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-blue.svg)](https://www.postgresql.org/)
[![AWS SDK
v2](https://img.shields.io/badge/AWS%20SDK%20v2-2.29.50-yellow.svg)](https://aws.amazon.com/sdk-for-java/)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-Swagger%203.0-green.svg)](https://swagger.io/)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

> **CloudVault** is a developer-first, multi-tenant cloud storage engine
> and file infrastructure platform built with **Java 21** and **Spring
> Boot 3.5**. It provides SaaS applications with direct-to-S3 ingestion,
> atomic quota management, immutable versioning, secure presigned share
> links, asynchronous document extraction pipelines, event webhooks, and
> an integrated RAG-powered AI document search assistant.

------------------------------------------------------------------------

## 🌐 Live Deployment

CloudVault is deployed and accessible online:

  ----------------------------------------------------------------------------------------------
  Service                             Live URL
  ----------------------------------- ----------------------------------------------------------
  **Frontend**                        https://cloudvault-1-dvda.onrender.com

  **Backend API**                     https://cloudvault-v1.onrender.com

  **Swagger UI**                      https://cloudvault-v1.onrender.com/swagger-ui/index.html

  **Health Check**                    https://cloudvault-v1.onrender.com/actuator/health

  **Source Code**                     https://github.com/kushal564/cloudvault
  ----------------------------------------------------------------------------------------------

The React frontend is hosted as a Render Static Site. The Spring Boot
backend runs as a Docker-based Render Web Service in Oregon (US West).
The backend uses Neon PostgreSQL for persistent relational data, AWS S3
for file storage, and Google Gemini with pgvector for the RAG-powered
document assistant.

> **Deployment note:** Render Free services may spin down after
> inactivity, so the first request after a period of inactivity can take
> longer while the backend starts.

------------------------------------------------------------------------

## 🏛️ System Architecture

CloudVault is engineered as an enterprise-grade **Modular Monolith**,
adhering to clean architectural boundaries, strict tenant context
isolation, and asynchronous event-driven pipelines.

    com.cloudvault
    ├── auth         # Stateless JWT authentication, RBAC (ADMIN, USER), BCrypt hashing
    ├── tenant       # Multi-tenant context (ThreadLocal), quotas, subscription tiers
    ├── user         # User management, tenant memberships & invitations
    ├── apikey       # Developer API keys (SHA-256 hashed, cv_live_... prefix)
    ├── storage      # S3 / MinIO integration, Presigned URLs, Local filesystem fallback
    ├── file         # File metadata persistence, soft delete, search, content filtering
    ├── folder       # Hierarchical folder organization and tree navigation
    ├── upload       # S3 Multipart & direct single-PUT upload sessions with quota commit
    ├── sharing      # Secure share links, expiration, optional password protection
    ├── version      # Immutable file versioning, rollback without overwriting S3 objects
    ├── processing   # Asynchronous pipeline (PDFBox text extraction, SHA-256 checksums)
    ├── quota        # Atomic JPQL storage reservation & usage accounting
    ├── webhook      # Event dispatch with HMAC-SHA256 signature & exponential backoff
    ├── lifecycle    # Automated retention policies & soft-delete recycle bin
    ├── ai           # Document chunking, cosine similarity vector search, Gemini RAG assistant with PGVector
    ├── audit        # Compliance and security audit trail
    ├── common       # Standard ApiResponse wrapper, exceptions, utilities
    └── config       # OpenAPI / Swagger, Security, ThreadPoolTaskExecutor

------------------------------------------------------------------------

## ⚡ Core Engine Capabilities

1.  **Strict Multi-Tenancy**: Every entity is isolated by `tenant_id`.
    Tenant boundary enforcement occurs at the service and repository
    query level to eliminate cross-tenant leakage.
2.  **Direct-to-S3 Ingestion**: Clients upload files directly to **AWS
    S3** or **MinIO** via presigned URLs. Large files completely bypass
    Spring Boot server memory and network limits.
3.  **S3 Multipart Upload Sessions**: Orchestrated chunked uploads for
    files up to 500MB with resumable session lifecycle (`initiate`,
    `part presigned URLs`, `complete`, `abort`).
4.  **Atomic Quota Reservation**: Storage space is atomically reserved
    during upload initialization using optimistic locking and JPQL
    queries, preventing quota overcommit race conditions.
5.  **Asynchronous Processing Pipeline**: Decoupled task execution
    processes documents via **Apache PDFBox 3.x** and computes SHA-256
    integrity checksums in the background.
6.  **Integrated RAG Document Assistant**: Automatically chunks document
    text with semantic overlap, performs vector search via cosine
    similarity, and answers queries with citations.
7.  **Developer-First Programmatic APIs**: Services authenticate using
    developer API keys (`X-API-Key: cv_live_...`) with permission scopes
    and usage tracking.
8.  **Reliable Webhooks**: Event notification dispatch with HMAC-SHA256
    request signing and exponential backoff retry policies.

------------------------------------------------------------------------

## 🛠️ Technology Stack

-   **Runtime**: Java 21 (Eclipse Temurin JDK)
-   **Framework**: Spring Boot 3.5.5
    -   Spring MVC (RESTful API Engine)
    -   Spring Security (Stateless JWT + API Key Filter Pipeline)
    -   Spring Data JPA / Hibernate 6.6
    -   Spring Boot Actuator (Health & Metrics)
-   **Database & Migration**:
    -   PostgreSQL 16 with `pgvector`
    -   Flyway 11.7 (Automated incremental schema migrations)
    -   H2 Database (Zero-dependency in-memory mode for tests and local
        dev)
-   **Storage & Cloud**:
    -   AWS SDK for Java v2 (`software.amazon.awssdk:s3:2.29.50`)
    -   Amazon S3 & MinIO (S3-compatible local server)
    -   Local Filesystem fallback provider
-   **Document Processing & Security**:
    -   Apache PDFBox 3.0.4 (Text extraction)
    -   JJWT 0.12.6 (JWT parsing and signing)
-   **Documentation**:
    -   Springdoc OpenAPI 2.8.16 (Swagger UI 3.0)
-   **Containerization**:
    -   Docker (Multi-stage Eclipse Temurin JRE build)
    -   Docker Compose (Orchestration for Backend, PostgreSQL, and
        MinIO)

------------------------------------------------------------------------

## 🚀 Getting Started

### Prerequisites

-   **JDK 21** or later
-   **Maven 3.9+** (or use bundled `./mvnw.cmd` / `./mvnw`)
-   **Docker & Docker Compose** (optional, for containerized execution)

------------------------------------------------------------------------

### Option 1: Local Development (Zero Dependencies)

In `local` profile, CloudVault starts using an in-memory **H2 Database**
and stores files on the local filesystem (`./storage-data`), requiring
zero external services:

``` bash
# 1. Copy environment template
cp .env.example .env

# 2. Build and run the Spring Boot application
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=local
# Or using Maven wrapper:
.\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=local
```

Access the services: - **REST API**: <http://localhost:8080> -
**Interactive Swagger UI**: <http://localhost:8080/swagger-ui.html> -
**OpenAPI 3.0 JSON Spec**: <http://localhost:8080/v3/api-docs> -
**Health Check Endpoint**: <http://localhost:8080/actuator/health> -
**H2 Web Console**: <http://localhost:8080/h2-console> (JDBC URL:
`jdbc:h2:mem:cloudvault`, User: `sa`, Password: *empty*)

------------------------------------------------------------------------

### Option 2: Docker Compose (PostgreSQL + MinIO S3 + Backend)

To launch the full backend infrastructure stack:

``` bash
# 1. Start PostgreSQL (with pgvector), MinIO S3, and CloudVault Backend
docker compose up -d --build

# 2. View logs
docker compose logs -f backend
```

Services exposed: - **Backend API & Swagger**:
<http://localhost:8080/swagger-ui.html> - **MinIO S3 Console**:
<http://localhost:9001> (`minioadmin` / `minioadmin`) - **MinIO S3 API
Endpoint**: <http://localhost:9000> - **PostgreSQL Database**:
`localhost:5432` (`cloudvault` / `cloudvault_secret`)

------------------------------------------------------------------------

### Option 3: Running the React Frontend

The frontend is a lightweight, pure JavaScript + React (JSX) + plain CSS
application built with Vite:

``` bash
# 1. Navigate to the frontend directory
cd frontend

# 2. Install dependencies (React, React Router DOM, Axios, Vite)
npm install

# 3. Start the development server (proxies /api to http://localhost:8080)
npm run dev
```

Access the frontend application at: - **Web App**:
<http://localhost:5173>

------------------------------------------------------------------------

## 📖 API Documentation & Authentication

CloudVault REST APIs are documented interactively via OpenAPI / Swagger.

### Authentication Mechanisms

CloudVault supports dual authentication schemes:

1.  **User JWT Bearer Token**:
    -   Send `Authorization: Bearer <jwt_token>` header.
    -   Obtain token from `POST /api/v1/auth/login` or
        `POST /api/v1/auth/register`.
2.  **Developer API Key**:
    -   Send `X-API-Key: cv_live_...` header.
    -   Generated from `POST /api/v1/api-keys`.

### Key Endpoints

  -----------------------------------------------------------------------------------------------
  Category          Endpoint                               Method            Description
  ----------------- -------------------------------------- ----------------- --------------------
  **Auth**          `/api/v1/auth/register`                `POST`            Register a new
                                                                             tenant & admin user

  **Auth**          `/api/v1/auth/login`                   `POST`            Authenticate and
                                                                             obtain JWT

  **API Keys**      `/api/v1/api-keys`                     `GET`, `POST`     Manage developer API
                                                                             keys

  **Files**         `/api/v1/files`                        `GET`             List & filter files
                                                                             in tenant scope

  **Uploads**       `/api/v1/uploads/direct`               `POST`            Initiate
                                                                             direct-to-S3
                                                                             presigned upload

  **Uploads**       `/api/v1/uploads/multipart/initiate`   `POST`            Initiate chunked S3
                                                                             multipart session

  **Folders**       `/api/v1/folders`                      `GET`, `POST`     Manage hierarchical
                                                                             folder structure

  **Sharing**       `/api/v1/shares`                       `POST`            Create
                                                                             password-protected /
                                                                             expiring share links

  **Versions**      `/api/v1/files/{id}/versions`          `GET`, `POST`     Manage immutable
                                                                             file versions &
                                                                             rollbacks

  **AI Assistant**  `/api/v1/ai/chat`                      `POST`            RAG-powered document
                                                                             question answering

  **Webhooks**      `/api/v1/webhooks`                     `GET`, `POST`     Register HTTP
                                                                             callback endpoints

  **Quotas**        `/api/v1/tenants/quota`                `GET`             Inspect storage
                                                                             consumption & limits
  -----------------------------------------------------------------------------------------------

------------------------------------------------------------------------

## 🔒 Security & Secrets Management

-   **Zero Secret Commits**: Real passwords, JWT secrets, and AWS
    credentials are read strictly from environment variables (`.env`).
-   **SHA-256 Hashing**: API keys and webhook signatures are stored as
    cryptographic hashes. Raw keys are presented only once at creation
    time.
-   **BCrypt Encryption**: User passwords are encrypted with strong
    BCrypt rounds.
-   **Presigned URLs**: S3 bucket credentials are never exposed to
    clients; clients receive time-bounded, single-operation presigned
    URLs.

------------------------------------------------------------------------

## 🧪 Testing

Execute the test suite using Maven:

``` bash
cd backend
mvn test
# Or using Maven wrapper:
.\mvnw.cmd test
```

Tests run against an isolated in-memory PostgreSQL-mode H2 database with
all Flyway migrations automatically applied.

------------------------------------------------------------------------

## 📄 License

Licensed under the [Apache License, Version 2.0](LICENSE).
