# CloudVault — Developer-First Cloud File Storage Infrastructure Platform

> **CloudVault** is a multi-tenant cloud file storage infrastructure platform with an integrated RAG-powered AI Document Assistant. Designed for SaaS applications that require secure storage, direct-to-S3 uploads, file processing pipelines, retention policies, and AI document search without building custom storage backends.

---

## 🏛️ System Architecture

CloudVault is built as a **Modular Monolith** using **Java 21** and **Spring Boot 3.5.x**, enforcing strict package boundaries, tenant isolation, and asynchronous processing.

```
com.cloudvault
├── auth         # JWT authentication, RBAC (ADMIN, USER), BCrypt password hashing
├── tenant       # Multi-tenant context (ThreadLocal), quotas, subscription tiers
├── user         # User management, tenant memberships
├── apikey       # Developer API keys (SHA-256 hashed, cv_live_... prefix)
├── storage      # S3 / MinIO integration, Presigned URLs, Local filesystem fallback
├── file         # File metadata persistence, soft delete, search, content filtering
├── folder       # Hierarchical folder organization and tree navigation
├── upload       # S3 Multipart & direct single-PUT upload sessions with quota commit
├── sharing      # Secure share links, expiration, optional password protection
├── version      # Immutable file versioning, rollback without overwriting S3 objects
├── processing   # Asynchronous pipeline (PDFBox extraction, SHA-256 checksums)
├── quota        # Atomic JPQL storage reservation & usage accounting
├── webhook      # Event notification dispatch with HMAC-SHA256 signature & exponential backoff
├── lifecycle    # Automated retention policies & soft-delete recycle bin
├── ai           # Document chunking, cosine similarity vector search, OpenAI RAG assistant
├── audit        # Compliance and security audit trail
├── common       # Standard ApiResponse, exceptions, utilities
└── config       # OpenAPI / Swagger, Security, ThreadPoolTaskExecutor
```

---

## ⚡ Key Highlights & Differentiation

1. **True Multi-Tenancy**: Every entity is scoped to a `tenant_id`. Access control is enforced at the repository and service levels, preventing cross-tenant leakage.
2. **Direct-to-Storage Ingestion**: Browsers and external applications upload directly to **AWS S3** or **MinIO** via presigned URLs. Large files bypass Spring Boot memory constraints.
3. **Atomic Quota Reservation**: Storage space is atomically reserved during upload initialization using optimistic locking and JPQL, preventing race conditions.
4. **Asynchronous Processing Pipeline**: Decoupled document processing parses PDF text via **Apache PDFBox 3.x** and generates SHA-256 integrity checksums.
5. **Integrated Document RAG Assistant**: Document text is chunked with semantic overlap, indexed with embeddings, and queryable with source citations.
6. **Developer-First APIs**: External services authenticate with developer API keys (`X-API-Key: cv_live_...`).

---

## 🛠️ Technology Stack

### Backend
- **Java 21** (Temurin JDK)
- **Spring Boot 3.5.5** (Web, Security, Data JPA, Validation, Actuator)
- **PostgreSQL 16** with **Flyway** migrations
- **AWS SDK for Java v2 (2.29.50)** for Amazon S3 and Presigned URL generation
- **Apache PDFBox 3.0.4** for document text extraction
- **JJWT 0.12.6** for stateless token authentication
- **Springdoc OpenAPI 2.8.16** for Swagger UI documentation

### Frontend
- **React 18** + **Vite** + **TypeScript**
- **Tailwind CSS** (Navy SaaS theme)
- **Axios** with JWT refresh interceptors and `X-API-Key` headers
- **Lucide Icons** & **Recharts** for storage analytics

### Storage & Infra
- **AWS S3** or **MinIO** (S3-compatible local server)
- **Docker** & **Docker Compose**

---

## 🚀 Getting Started

### Option 1: Full Docker Compose (Recommended)

1. **Clone the repository and copy environment variables:**
   ```bash
   cp .env.example .env
   ```

2. **Start all services (PostgreSQL, MinIO, Backend, Frontend):**
   ```bash
   docker compose up -d
   ```

3. **Access Services:**
   - **CloudVault Dashboard**: [http://localhost:3000](http://localhost:3000)
   - **Backend REST API**: [http://localhost:8080](http://localhost:8080)
   - **Swagger API Documentation**: [http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html)
   - **MinIO Console**: [http://localhost:9001](http://localhost:9001) (`minioadmin` / `minioadmin`)

---

### Option 2: Local Development (H2 In-Memory DB & Local Storage)

When running locally without Docker:

1. **Build and run the Backend:**
   ```bash
   cd backend
   mvn spring-boot:run -Dspring-boot.run.profiles=local
   ```
   *In `local` mode, CloudVault starts with an H2 database and stores files on the local filesystem (`./data/files`), requiring zero external dependencies.*

2. **Start the Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📡 Developer API Quick Reference

External applications authenticate using the `X-API-Key` header:

```bash
# 1. Register a Tenant & Admin User
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "tenantName": "Acme Corp",
    "firstName": "Jane",
    "lastName": "Dev",
    "email": "jane@acme.com",
    "password": "Password123!"
  }'

# 2. Login & Obtain JWT Token
curl -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "jane@acme.com",
    "password": "Password123!"
  }'

# 3. Create a Developer API Key
curl -X POST http://localhost:8080/api/v1/api-keys \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name": "Ingestion Pipeline"}'

# 4. Initiate Direct Upload (using Developer API Key)
curl -X POST http://localhost:8080/api/v1/uploads/initiate \
  -H "X-API-Key: cv_live_..." \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "quarterly-report.pdf",
    "contentType": "application/pdf",
    "fileSize": 1048576
  }'

# 5. Complete Upload & Trigger Asynchronous AI Ingest
curl -X POST http://localhost:8080/api/v1/uploads/<SESSION_ID>/complete \
  -H "X-API-Key: cv_live_..." \
  -H "Content-Type: application/json" \
  -d '{"checksum": "<OPTIONAL_SHA256>"}'

# 6. Ask AI Assistant Questions About Uploaded Documents
curl -X POST http://localhost:8080/api/v1/ai/chat \
  -H "X-API-Key: cv_live_..." \
  -H "Content-Type: application/json" \
  -d '{"question": "What were the key revenue figures in the quarterly report?"}'
```

---

## 🔒 Security Best Practices Implemented

- **Password Hashing**: BCrypt with salted rounds.
- **API Keys**: Stored as SHA-256 hashes in the database; raw keys are displayed only once upon generation.
- **Public Shares**: Uses cryptographically secure high-entropy tokens with optional BCrypt-hashed password protection.
- **Presigned URLs**: S3 download and upload tokens expire in 15 minutes.
- **Webhooks**: Signatures computed using `HmacSHA256` and included in the `X-CloudVault-Signature` header.
- **Tenant Context**: Enforced via a `TenantContext` ThreadLocal filter with safety clear on request completion.

---

## 📄 License
MIT License. Built with Google DeepMind Antigravity.
