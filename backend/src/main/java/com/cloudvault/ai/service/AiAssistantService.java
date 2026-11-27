package com.cloudvault.ai.service;

import com.cloudvault.ai.dto.*;
import com.cloudvault.ai.entity.ChatMessage;
import com.cloudvault.ai.entity.ChatSession;
import com.cloudvault.ai.entity.DocumentChunk;
import com.cloudvault.ai.repository.ChatMessageRepository;
import com.cloudvault.ai.repository.ChatSessionRepository;
import com.cloudvault.ai.repository.DocumentChunkRepository;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.file.entity.FileRecord;
import com.cloudvault.file.entity.FileStatus;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class AiAssistantService {

    private final DocumentChunkRepository chunkRepository;
    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final FileRepository fileRepository;
    private final TenantService tenantService;
    private final UserService userService;
    private final DocumentChunkingService chunkingService;
    private final VectorSearchService vectorSearchService;
    private final GeminiClient geminiClient;
    private final ObjectMapper objectMapper;

    @Transactional
    public void indexDocument(UUID tenantId, UUID fileId, String extractedText) {
        if (extractedText == null || extractedText.isBlank()) {
            return;
        }

        FileRecord file = fileRepository.findByIdAndTenantId(fileId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("File not found for indexing: " + fileId));

        // Clear existing chunks for this file
        chunkRepository.deleteByFileId(fileId);

        List<String> textChunks = chunkingService.chunkText(extractedText);
        log.info("Splitting file '{}' ({}) into {} chunks for tenant {}",
                file.getOriginalFilename(), fileId, textChunks.size(), tenantId);

        Tenant tenant = file.getTenant();
        List<DocumentChunk> chunksToSave = new ArrayList<>();

        for (int i = 0; i < textChunks.size(); i++) {
            String text = textChunks.get(i);
            String vectorString = null;

            if (geminiClient.isConfigured()) {
                float[] embedding = geminiClient.generateEmbedding(text);
                if (embedding != null && embedding.length == 3072) {
                    vectorString = VectorSearchService.toVectorString(embedding);
                }
            }

            DocumentChunk chunk = DocumentChunk.builder()
                    .tenant(tenant)
                    .file(file)
                    .chunkIndex(i)
                    .content(text)
                    .tokenCount(text.length() / 4) // approximation
                    .embeddingVector(vectorString)
                    .build();

            chunksToSave.add(chunk);
        }

        chunkRepository.saveAll(chunksToSave);
        log.info("Successfully indexed {} document chunks for file: {}", chunksToSave.size(), file.getOriginalFilename());
    }

    @Transactional
    public ChatResponse askQuestion(UUID tenantId, UUID userId, ChatRequest request) {
        Tenant tenant = tenantService.getTenant(tenantId);
        User user = userId != null ? userService.getUserById(userId) : null;

        // Retrieve or create chat session
        ChatSession session;
        if (request.getSessionId() != null) {
            session = sessionRepository.findByIdAndTenantId(request.getSessionId(), tenantId)
                    .orElseThrow(() -> new ResourceNotFoundException("Chat session not found: " + request.getSessionId()));
        } else {
            String title = request.getMessage().length() > 60
                    ? request.getMessage().substring(0, 57) + "..."
                    : request.getMessage();
            session = ChatSession.builder()
                    .tenant(tenant)
                    .user(user)
                    .title(title)
                    .build();
            session = sessionRepository.save(session);
        }

        // Save User question message
        ChatMessage userMsg = ChatMessage.builder()
                .session(session)
                .role("USER")
                .content(request.getMessage())
                .build();
        messageRepository.save(userMsg);

        String userQuery = request.getMessage().trim();
        String queryLower = userQuery.toLowerCase();

        // 1. Resolve Target Document and Determine Intent
        FileRecord targetFile = resolveTargetFile(tenantId, request.getFileId(), queryLower);
        boolean isSummary = isSummarizationQuery(queryLower);

        log.info("[RAG Pipeline] Question: '{}', targetFile: {}, isSummary: {}",
                userQuery, targetFile != null ? targetFile.getOriginalFilename() : "ALL", isSummary);

        // 2. Execute Hybrid Retrieval Strategy
        RetrievalResult retrieval = executeRetrieval(tenantId, targetFile, userQuery, queryLower, isSummary);

        // If retrieval produced an early direct response (e.g. file still processing, no documents, etc.)
        if (retrieval.directResponse != null) {
            return saveAndReturnResponse(session, retrieval.directResponse, retrieval.sources, true, null);
        }

        // Deduplicate sources by filename
        List<DocumentSourceDto> deduplicatedSources = deduplicateSources(retrieval.sources);

        String sourcesJson = null;
        try {
            sourcesJson = objectMapper.writeValueAsString(deduplicatedSources);
        } catch (Exception ignored) {}

        // Check if Gemini is configured
        if (!geminiClient.isConfigured()) {
            String fallbackWarning = "Gemini API key is not configured. Set GEMINI_API_KEY in your environment to enable RAG vector embeddings and conversational answering.";
            String answer = retrieval.contextBuilder.isEmpty()
                    ? "No relevant document chunks found for your question in uploaded files."
                    : "Gemini API key is not configured. However, CloudVault located relevant content in " +
                      deduplicatedSources.size() + " document(s). Please configure GEMINI_API_KEY to generate synthesized answers.";

            return saveAndReturnResponse(session, answer, deduplicatedSources, false, fallbackWarning);
        }

        // 3. Build Strong, Professional RAG Prompt
        String systemPrompt = buildSystemPrompt(retrieval.contextBuilder.toString());

        List<Map<String, String>> messages = new ArrayList<>();
        List<ChatMessage> history = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());
        for (ChatMessage msg : history) {
            if ("USER".equalsIgnoreCase(msg.getRole()) || "ASSISTANT".equalsIgnoreCase(msg.getRole())) {
                messages.add(Map.of("role", msg.getRole().toLowerCase(), "content", msg.getContent()));
            }
        }

        String answer = geminiClient.generateChatCompletion(systemPrompt, messages);
        if (answer == null || answer.isBlank()) {
            answer = "I was unable to generate an answer from Gemini. The AI model may be temporarily busy or rate-limited. Please try again in a few moments.";
        }

        return saveAndReturnResponse(session, answer, deduplicatedSources, true, null);
    }

    private static class RetrievalResult {
        StringBuilder contextBuilder = new StringBuilder();
        List<DocumentSourceDto> sources = new ArrayList<>();
        String directResponse = null;
    }

    /**
     * Executes appropriate retrieval based on query classification:
     * - Document summarization / overview -> sequential chunks in document order
     * - Cross-document overview -> tenant-wide document survey
     * - Specific factual questions -> PGVector cosine similarity search + file context fallback
     */
    private RetrievalResult executeRetrieval(UUID tenantId, FileRecord targetFile, String userQuery, String queryLower, boolean isSummary) {
        RetrievalResult res = new RetrievalResult();

        // Strategy A: Summarization or broad inquiry for a specific document
        if (targetFile != null && isSummary) {
            List<DocumentChunk> fileChunks = chunkRepository.findByTenantIdAndFileId(tenantId, targetFile.getId());
            if (fileChunks.isEmpty()) {
                if (targetFile.getFileStatus() == FileStatus.PROCESSING) {
                    res.directResponse = "The document '" + targetFile.getOriginalFilename() +
                            "' is currently still processing and has not finished indexing yet. Please try again shortly.";
                    return res;
                }
                res.directResponse = "The document '" + targetFile.getOriginalFilename() +
                        "' does not contain any extractable text or indexed content.";
                return res;
            }

            res.sources.add(DocumentSourceDto.builder()
                    .fileId(targetFile.getId())
                    .filename(targetFile.getOriginalFilename())
                    .snippet("Full document sequential contents")
                    .score(1.0)
                    .build());

            res.contextBuilder.append("\n--- Document: ").append(targetFile.getOriginalFilename()).append(" ---\n");
            int charBudget = 16000;
            int totalChars = 0;
            for (DocumentChunk c : fileChunks) {
                if (totalChars + c.getContent().length() > charBudget) break;
                res.contextBuilder.append(c.getContent()).append("\n\n");
                totalChars += c.getContent().length();
            }
            return res;
        }

        // Strategy B: Cross-document overview across all tenant documents
        if (targetFile == null && isSummary) {
            List<DocumentChunk> allChunks = chunkRepository.findByTenantIdWithFile(tenantId);
            if (allChunks.isEmpty()) {
                res.directResponse = "No indexed documents were found in your account. Please upload documents to enable RAG question answering and summarization.";
                return res;
            }

            Map<UUID, List<DocumentChunk>> chunksByFile = new LinkedHashMap<>();
            for (DocumentChunk c : allChunks) {
                chunksByFile.computeIfAbsent(c.getFile().getId(), k -> new ArrayList<>()).add(c);
            }

            int charLimitPerDoc = 4000;
            for (Map.Entry<UUID, List<DocumentChunk>> entry : chunksByFile.entrySet()) {
                List<DocumentChunk> docChunks = entry.getValue();
                if (docChunks.isEmpty()) continue;
                FileRecord f = docChunks.get(0).getFile();

                res.sources.add(DocumentSourceDto.builder()
                        .fileId(f.getId())
                        .filename(f.getOriginalFilename())
                        .score(1.0)
                        .build());

                res.contextBuilder.append("\n--- Document: ").append(f.getOriginalFilename()).append(" ---\n");
                int docChars = 0;
                for (DocumentChunk c : docChunks) {
                    if (docChars + c.getContent().length() > charLimitPerDoc) break;
                    res.contextBuilder.append(c.getContent()).append("\n");
                    docChars += c.getContent().length();
                }
            }
            return res;
        }

        // Strategy C: Specific factual query using PGVector native similarity search
        UUID searchFileId = targetFile != null ? targetFile.getId() : null;
        List<VectorSearchService.ScoredChunk> relevantChunks = vectorSearchService.searchSimilarChunks(
                tenantId, searchFileId, userQuery, 7);

        // If similarity search returned fewer than 2 chunks and a target file was identified,
        // supplement with document chunks so no factual questions fail due to vocabulary mismatch
        if (targetFile != null && (relevantChunks == null || relevantChunks.size() < 3)) {
            List<DocumentChunk> allFileChunks = chunkRepository.findByTenantIdAndFileId(tenantId, targetFile.getId());
            if (!allFileChunks.isEmpty()) {
                res.sources.add(DocumentSourceDto.builder()
                        .fileId(targetFile.getId())
                        .filename(targetFile.getOriginalFilename())
                        .score(1.0)
                        .build());

                res.contextBuilder.append("\n--- Document: ").append(targetFile.getOriginalFilename()).append(" ---\n");
                for (DocumentChunk c : allFileChunks) {
                    res.contextBuilder.append(c.getContent()).append("\n\n");
                }
                return res;
            }
        }

        if (relevantChunks != null && !relevantChunks.isEmpty()) {
            for (VectorSearchService.ScoredChunk scored : relevantChunks) {
                DocumentChunk c = scored.getChunk();
                String snippet = c.getContent().length() > 250
                        ? c.getContent().substring(0, 247) + "..."
                        : c.getContent();

                res.sources.add(DocumentSourceDto.builder()
                        .fileId(c.getFile().getId())
                        .filename(c.getFile().getOriginalFilename())
                        .snippet(snippet)
                        .score(Math.round(scored.getScore() * 100.0) / 100.0)
                        .build());

                // Note: NO (Chunk X) internal identifiers in context!
                res.contextBuilder.append("\n--- Document: ").append(c.getFile().getOriginalFilename()).append(" ---\n")
                        .append(c.getContent())
                        .append("\n");
            }
        }

        return res;
    }

    private FileRecord resolveTargetFile(UUID tenantId, UUID explicitFileId, String queryLower) {
        if (explicitFileId != null) {
            return fileRepository.findByIdAndTenantId(explicitFileId, tenantId).orElse(null);
        }

        List<FileRecord> files = fileRepository.findByTenantIdAndIsDeletedFalse(tenantId, Pageable.unpaged()).getContent();
        if (files.isEmpty()) return null;

        // 1. Resume / CV keyword matching
        if (queryLower.contains("resume") || queryLower.contains("cv")) {
            for (FileRecord f : files) {
                String fn = f.getOriginalFilename().toLowerCase();
                if (fn.contains("resume") || fn.contains("cv")) {
                    return f;
                }
            }
        }

        // 2. Match exact or base file names (e.g. "moodify", "hireflow", "report")
        for (FileRecord f : files) {
            String fn = f.getOriginalFilename().toLowerCase();
            String base = fn.contains(".") ? fn.substring(0, fn.lastIndexOf('.')) : fn;
            if (base.length() > 3 && queryLower.contains(base)) {
                return f;
            }
        }

        // 3. Single-document tenant fallback
        if (files.size() == 1 && (queryLower.contains("document") || queryLower.contains("file") || queryLower.contains("pdf") || queryLower.contains("uploaded"))) {
            return files.get(0);
        }

        return null;
    }

    private boolean isSummarizationQuery(String queryLower) {
        return queryLower.contains("summarize") ||
               queryLower.contains("summary") ||
               queryLower.contains("overview") ||
               queryLower.contains("explain the contents") ||
               queryLower.contains("what information is available") ||
               queryLower.contains("what is in my") ||
               queryLower.contains("tell me about my") ||
               queryLower.contains("what other information") ||
               queryLower.contains("walk me through") ||
               queryLower.contains("describe my") ||
               queryLower.contains("give an outline") ||
               queryLower.contains("give me an outline") ||
               queryLower.contains("all documents");
    }

    private List<DocumentSourceDto> deduplicateSources(List<DocumentSourceDto> sources) {
        Map<UUID, DocumentSourceDto> unique = new LinkedHashMap<>();
        for (DocumentSourceDto src : sources) {
            if (src.getFileId() != null && !unique.containsKey(src.getFileId())) {
                unique.put(src.getFileId(), DocumentSourceDto.builder()
                        .fileId(src.getFileId())
                        .filename(src.getFilename())
                        .snippet(src.getSnippet())
                        .score(src.getScore())
                        .build());
            }
        }
        return new ArrayList<>(unique.values());
    }

    private String buildSystemPrompt(String context) {
        return """
                You are CloudVault AI, an intelligent Document Assistant integrated into the CloudVault storage infrastructure platform.
                Your task is to answer user questions accurately based ONLY on the provided document excerpts.

                CRITICAL INSTRUCTIONS:
                1. Directly answer the user's question first in a conversational, clear, professional tone.
                2. Answer using facts directly stated in the context excerpts below. Do NOT invent, assume, or extrapolate facts, metrics, or technologies not present in the documents.
                3. Use Markdown formatting (headings, bold text, bullet points) to organize information clearly.
                4. For project details, present readable sections:
                   - **Project Name**
                   - **Description**
                   - **Technologies Used**
                   - **Key Functionality & Contributions**
                   - **Deployment / Infrastructure Details** (only if explicitly stated in the source)
                5. If the requested information is genuinely absent from the excerpts, clearly say: "Based on the provided documents, I could not find information regarding that question." Do not fabricate answers.
                6. Combine facts from multiple excerpts into a single, cohesive, non-repetitive response.
                7. CITATION RULE: Do NOT include chunk numbers, chunk indices, or database IDs (such as '(Chunk 0)', 'Chunk 1', or '[Filename (Chunk 0)]') in your response. Document sources are displayed separately in the user interface.

                DOCUMENT CONTEXT:
                """ + (context.isBlank() ? "No relevant document excerpts found." : context);
    }

    private ChatResponse saveAndReturnResponse(ChatSession session, String answer, List<DocumentSourceDto> sources, boolean isConfigured, String warning) {
        String sourcesJson = null;
        try {
            sourcesJson = objectMapper.writeValueAsString(sources);
        } catch (Exception ignored) {}

        ChatMessage assistantMsg = ChatMessage.builder()
                .session(session)
                .role("ASSISTANT")
                .content(answer)
                .sourcesJson(sourcesJson)
                .build();
        messageRepository.save(assistantMsg);

        return ChatResponse.builder()
                .sessionId(session.getId())
                .answer(answer)
                .sources(sources)
                .isConfigured(isConfigured)
                .warningMessage(warning)
                .build();
    }

    @Transactional(readOnly = true)
    public AiStatusResponse getStatus(UUID tenantId) {
        long indexedDocs = fileRepository.countByTenantIdAndIsDeletedFalse(tenantId);
        long indexedChunks = chunkRepository.countByTenantId(tenantId);
        boolean operational = vectorSearchService.isPgvectorOperational();

        return AiStatusResponse.builder()
                .configured(geminiClient.isConfigured())
                .provider("Google Gemini")
                .chatModel(geminiClient.getChatModel())
                .embeddingModel(geminiClient.getEmbeddingModel())
                .model(geminiClient.getEmbeddingModel())
                .vectorDimension(3072)
                .indexedDocumentsCount(indexedDocs)
                .indexedChunksCount(indexedChunks)
                .vectorDatabase("PostgreSQL PGVector")
                .storageType("native vector(3072)")
                .searchMethod("PostgreSQL cosine distance (<=>)")
                .pgvectorOperational(operational)
                .message("AI Document Assistant is active and ready (Gemini + PostgreSQL PGVector native).")
                .build();
    }

    @Transactional(readOnly = true)
    public List<ChatSessionResponse> listSessions(UUID tenantId) {
        return sessionRepository.findByTenantIdOrderByUpdatedAtDesc(tenantId).stream()
                .map(s -> ChatSessionResponse.from(s, List.of()))
                .toList();
    }

    @Transactional(readOnly = true)
    public ChatSessionResponse getSession(UUID tenantId, UUID sessionId) {
        ChatSession session = sessionRepository.findByIdAndTenantId(sessionId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Chat session not found: " + sessionId));

        List<ChatMessage> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());
        return ChatSessionResponse.from(session, messages);
    }
}
