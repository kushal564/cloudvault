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

@Component
@Slf4j
public class OpenAiClient {

    private final String apiKey;
    private final String baseUrl;
    private final String chatModel;
    private final String embeddingModel;
    private final ObjectMapper objectMapper;
    private volatile HttpClient httpClient;

    public OpenAiClient(
            @Value("${cloudvault.ai.openai.api-key:}") String apiKey,
            @Value("${cloudvault.ai.openai.base-url:https://api.openai.com/v1}") String baseUrl,
            @Value("${cloudvault.ai.openai.chat-model:gpt-4o-mini}") String chatModel,
            @Value("${cloudvault.ai.openai.embedding-model:text-embedding-3-small}") String embeddingModel,
            ObjectMapper objectMapper) {
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.baseUrl = baseUrl != null && !baseUrl.isBlank() ? baseUrl.trim() : "https://api.openai.com/v1";
        this.chatModel = chatModel != null && !chatModel.isBlank() ? chatModel : "gpt-4o-mini";
        this.embeddingModel = embeddingModel != null && !embeddingModel.isBlank() ? embeddingModel : "text-embedding-3-small";
        this.objectMapper = objectMapper;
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

    public float[] generateEmbedding(String text) {
        if (!isConfigured()) {
            return null;
        }

        try {
            Map<String, Object> requestBody = Map.of(
                    "input", text,
                    "model", embeddingModel
            );

            String jsonPayload = objectMapper.writeValueAsString(requestBody);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/embeddings"))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .timeout(Duration.ofSeconds(20))
                    .build();

            HttpResponse<String> response = getHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                JsonNode embeddingNode = root.path("data").path(0).path("embedding");
                if (embeddingNode.isArray()) {
                    float[] vector = new float[embeddingNode.size()];
                    for (int i = 0; i < embeddingNode.size(); i++) {
                        vector[i] = (float) embeddingNode.get(i).asDouble();
                    }
                    return vector;
                }
            } else {
                log.warn("OpenAI embedding API returned HTTP {}: {}", response.statusCode(), response.body());
            }
        } catch (Exception e) {
            log.error("Failed to generate OpenAI embedding: {}", e.getMessage());
        }
        return null;
    }

    public String generateChatCompletion(String systemPrompt, List<Map<String, String>> messages) {
        if (!isConfigured()) {
            return null;
        }

        try {
            List<Map<String, String>> fullMessages = new ArrayList<>();
            fullMessages.add(Map.of("role", "system", "content", systemPrompt));
            fullMessages.addAll(messages);

            Map<String, Object> requestBody = Map.of(
                    "model", chatModel,
                    "messages", fullMessages,
                    "temperature", 0.2
            );

            String jsonPayload = objectMapper.writeValueAsString(requestBody);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/chat/completions"))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .timeout(Duration.ofSeconds(30))
                    .build();

            HttpResponse<String> response = getHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 200) {
                JsonNode root = objectMapper.readTree(response.body());
                return root.path("choices").path(0).path("message").path("content").asText();
            } else {
                log.warn("OpenAI chat completion returned HTTP {}: {}", response.statusCode(), response.body());
            }
        } catch (Exception e) {
            log.error("Failed to call OpenAI chat completion: {}", e.getMessage());
        }
        return null;
    }
}
