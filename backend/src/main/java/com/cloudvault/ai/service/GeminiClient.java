package com.cloudvault.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * Gemini REST API client for chat completions and text embeddings.
 * Uses Google Gemini API (generativelanguage.googleapis.com) directly via Java HTTP client.
 *
 * Chat model  : gemini-3.1-flash-lite  (or configured via cloudvault.ai.gemini.chat-model)
 * Fallback    : gemini-3.5-flash-lite  (automatic failover on transient 503/404)
 * Embedding   : gemini-embedding-001   (or configured via cloudvault.ai.gemini.embedding-model)
 * Dimensions  : 3072
 */
@Component
@Slf4j
public class GeminiClient {

    private static final String GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
    private static final String FALLBACK_CHAT_MODEL = "gemini-3.5-flash-lite";

    private final String apiKey;
    private final String chatModel;
    private final String embeddingModel;
    private final ObjectMapper objectMapper;
    private volatile HttpClient httpClient;

    public GeminiClient(
            @Value("${cloudvault.ai.gemini.api-key:}") String apiKey,
            @Value("${cloudvault.ai.gemini.chat-model:gemini-3.1-flash-lite}") String chatModel,
            @Value("${cloudvault.ai.gemini.embedding-model:gemini-embedding-001}") String embeddingModel,
            ObjectMapper objectMapper) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.chatModel = chatModel != null && !chatModel.isBlank() ? chatModel.trim() : "gemini-3.5-flash-lite";
        this.embeddingModel = embeddingModel != null && !embeddingModel.isBlank() ? embeddingModel.trim() : "gemini-embedding-001";
        this.objectMapper = objectMapper;
        if (this.apiKey.isBlank()) {
            log.warn("GeminiClient: GEMINI_API_KEY is not configured. AI features will operate in fallback mode.");
        } else {
            log.info("GeminiClient initialised — chat: {}, embedding: {}", this.chatModel, this.embeddingModel);
        }
    }

    private HttpClient getHttpClient() {
        HttpClient client = this.httpClient;
        if (client == null) {
            synchronized (this) {
                client = this.httpClient;
                if (client == null) {
                    this.httpClient = client = HttpClient.newBuilder()
                            .connectTimeout(Duration.ofSeconds(15))
                            .build();
                }
            }
        }
        return client;
    }

    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    public String getChatModel() {
        return chatModel;
    }

    public String getEmbeddingModel() {
        return embeddingModel;
    }

    // -------------------------------------------------------------------------
    // Embeddings
    // -------------------------------------------------------------------------

    /**
     * Generate a text embedding using the Gemini Embedding API.
     * Endpoint: POST /v1beta/models/{model}:embedContent?key={apiKey}
     */
    public float[] generateEmbedding(String text) {
        if (!isConfigured() || text == null || text.isBlank()) {
            return null;
        }

        long startTime = System.currentTimeMillis();
        String safeEndpoint = GEMINI_BASE + "/models/" + embeddingModel + ":embedContent";

        try {
            Map<String, Object> part = Map.of("text", text);
            Map<String, Object> content = Map.of("parts", List.of(part));
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", "models/" + embeddingModel);
            body.put("content", content);

            String jsonPayload = objectMapper.writeValueAsString(body);
            String url = safeEndpoint + "?key=" + apiKey;

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .timeout(Duration.ofSeconds(25))
                    .build();

            HttpResponse<String> response = getHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            long duration = System.currentTimeMillis() - startTime;

            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode valuesNode = root.path("embedding").path("values");
                if (valuesNode.isArray() && valuesNode.size() > 0) {
                    float[] vector = new float[valuesNode.size()];
                    for (int i = 0; i < valuesNode.size(); i++) {
                        vector[i] = (float) valuesNode.get(i).asDouble();
                    }
                    log.debug("[Gemini Embedding] Succeeded - model: {}, dims: {}, duration: {} ms",
                            embeddingModel, vector.length, duration);
                    return vector;
                } else {
                    log.warn("[Gemini Embedding] Response had no values array. model: {}, duration: {} ms",
                            embeddingModel, duration);
                }
            } else {
                String sanitizedError = sanitizeErrorBody(response.body());
                log.warn("[Gemini Embedding] Failed - model: {}, endpoint: {}, httpStatus: {}, duration: {} ms, message: '{}'",
                        embeddingModel, safeEndpoint, response.statusCode(), duration, sanitizedError);
            }
        } catch (Exception e) {
            long duration = System.currentTimeMillis() - startTime;
            log.error("[Gemini Embedding] Error calling embedding API - model: {}, duration: {} ms, error: {}",
                    embeddingModel, duration, e.getMessage());
        }
        return null;
    }

    // -------------------------------------------------------------------------
    // Chat Completions
    // -------------------------------------------------------------------------

    /**
     * Generate a chat completion using the Gemini GenerateContent API.
     *
     * Endpoint: POST /v1beta/models/{model}:generateContent?key={apiKey}
     *
     * @param systemPrompt  System instruction for the model
     * @param messages      Conversation history: each map has "role" (user/assistant) and "content"
     */
    public String generateChatCompletion(String systemPrompt, List<Map<String, String>> messages) {
        if (!isConfigured()) {
            return null;
        }

        // Attempt completion with primary configured model
        String answer = callGenerateContent(this.chatModel, systemPrompt, messages, 0);

        // If primary model failed (e.g. 404 or 503) and primary model is not the fallback, try fallback model
        if ((answer == null || answer.isBlank()) && !this.chatModel.equals(FALLBACK_CHAT_MODEL)) {
            log.info("[Gemini Chat] Attempting failover to fallback model '{}'", FALLBACK_CHAT_MODEL);
            answer = callGenerateContent(FALLBACK_CHAT_MODEL, systemPrompt, messages, 0);
        }

        return answer;
    }

    private String callGenerateContent(String model, String systemPrompt, List<Map<String, String>> messages, int retryCount) {
        long startTime = System.currentTimeMillis();
        String safeEndpoint = GEMINI_BASE + "/models/" + model + ":generateContent";

        try {
            // Build contents array
            List<Map<String, Object>> contents = new ArrayList<>();
            for (Map<String, String> msg : messages) {
                String role = msg.get("role");
                String content = msg.get("content");
                if (content == null || content.isBlank()) continue;

                // Gemini uses "user" and "model" roles (not "assistant")
                String geminiRole = "assistant".equalsIgnoreCase(role) ? "model" : "user";
                Map<String, Object> part = Map.of("text", content);
                Map<String, Object> turn = Map.of(
                        "role", geminiRole,
                        "parts", List.of(part)
                );
                contents.add(turn);
            }

            if (contents.isEmpty()) {
                contents.add(Map.of(
                        "role", "user",
                        "parts", List.of(Map.of("text", "Hello"))
                ));
            }

            // Both systemInstruction (standard) and system_instruction for compatibility
            Map<String, Object> sysInstruction = Map.of(
                    "parts", List.of(Map.of("text", systemPrompt != null ? systemPrompt : ""))
            );

            Map<String, Object> generationConfig = Map.of(
                    "temperature", 0.2,
                    "maxOutputTokens", 2048
            );

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("systemInstruction", sysInstruction);
            body.put("contents", contents);
            body.put("generationConfig", generationConfig);

            String jsonPayload = objectMapper.writeValueAsString(body);
            String url = safeEndpoint + "?key=" + apiKey;

            boolean hasContext = systemPrompt != null && systemPrompt.contains("CONTEXT EXCERPTS:");
            log.info("[Gemini Chat] Calling API - model: {}, endpoint: {}, contextPassed: {}, historyTurns: {}",
                    model, safeEndpoint, hasContext, contents.size());

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .timeout(Duration.ofSeconds(45))
                    .build();

            HttpResponse<String> response = getHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            long duration = System.currentTimeMillis() - startTime;
            int statusCode = response.statusCode();

            if (statusCode == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode textNode = root
                        .path("candidates").path(0)
                        .path("content").path("parts").path(0)
                        .path("text");
                if (!textNode.isMissingNode()) {
                    String answer = textNode.asText();
                    log.info("[Gemini Chat] Succeeded - model: {}, httpStatus: 200, duration: {} ms, answerLength: {} chars",
                            model, duration, answer.length());
                    return answer;
                } else {
                    log.warn("[Gemini Chat] Unexpected response format (no text part) - model: {}, duration: {} ms",
                            model, duration);
                }
            } else if (statusCode == 503 || statusCode == 429) {
                // High demand / rate limit: retry once with backoff if not already retried
                String sanitizedError = sanitizeErrorBody(response.body());
                log.warn("[Gemini Chat] Transient provider error - model: {}, httpStatus: {}, duration: {} ms, message: '{}'",
                        model, statusCode, duration, sanitizedError);

                if (retryCount < 1) {
                    try {
                        Thread.sleep(1500);
                    } catch (InterruptedException ignored) {
                        Thread.currentThread().interrupt();
                    }
                    log.info("[Gemini Chat] Retrying request (attempt {}) - model: {}", retryCount + 1, model);
                    return callGenerateContent(model, systemPrompt, messages, retryCount + 1);
                }
            } else if (statusCode == 401 || statusCode == 403) {
                String sanitizedError = sanitizeErrorBody(response.body());
                log.error("[Gemini Chat] Authentication/Permission failed - model: {}, httpStatus: {}, message: '{}'",
                        model, statusCode, sanitizedError);
            } else if (statusCode == 404) {
                String sanitizedError = sanitizeErrorBody(response.body());
                log.error("[Gemini Chat] Model not found - model: {}, httpStatus: 404, message: '{}'",
                        model, sanitizedError);
            } else {
                String sanitizedError = sanitizeErrorBody(response.body());
                log.warn("[Gemini Chat] API returned HTTP {} - model: {}, duration: {} ms, message: '{}'",
                        statusCode, model, duration, sanitizedError);
            }
        } catch (Exception e) {
            long duration = System.currentTimeMillis() - startTime;
            log.error("[Gemini Chat] Exception during API call - model: {}, duration: {} ms, error: {}",
                    model, duration, e.getMessage());
        }
        return null;
    }

    private String sanitizeErrorBody(String body) {
        if (body == null || body.isBlank()) {
            return "Empty error body";
        }
        try {
            JsonNode root = objectMapper.readTree(body);
            JsonNode errorNode = root.path("error");
            if (!errorNode.isMissingNode()) {
                String msg = errorNode.path("message").asText();
                String status = errorNode.path("status").asText();
                return String.format("[%s] %s", status, msg);
            }
        } catch (Exception ignored) {}
        return body.length() > 300 ? body.substring(0, 300) + "..." : body;
    }
}
