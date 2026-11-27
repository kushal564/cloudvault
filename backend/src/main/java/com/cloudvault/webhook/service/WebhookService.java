package com.cloudvault.webhook.service;

import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.common.util.TokenGenerator;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.webhook.dto.CreateWebhookRequest;
import com.cloudvault.webhook.dto.WebhookDeliveryResponse;
import com.cloudvault.webhook.dto.WebhookEndpointResponse;
import com.cloudvault.webhook.entity.WebhookDelivery;
import com.cloudvault.webhook.entity.WebhookEndpoint;
import com.cloudvault.webhook.repository.WebhookDeliveryRepository;
import com.cloudvault.webhook.repository.WebhookEndpointRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class WebhookService {

    private final WebhookEndpointRepository endpointRepository;
    private final WebhookDeliveryRepository deliveryRepository;
    private final TenantService tenantService;
    private final ObjectMapper objectMapper;
    private volatile HttpClient httpClient;

    private HttpClient getHttpClient() {
        HttpClient client = this.httpClient;
        if (client == null) {
            synchronized (this) {
                client = this.httpClient;
                if (client == null) {
                    this.httpClient = client = HttpClient.newBuilder()
                            .connectTimeout(Duration.ofSeconds(5))
                            .build();
                }
            }
        }
        return client;
    }

    @Transactional
    public WebhookEndpointResponse createEndpoint(UUID tenantId, CreateWebhookRequest request) {
        Tenant tenant = tenantService.getTenant(tenantId);
        String secret = TokenGenerator.generateWebhookSecret();
        String events = String.join(",", request.getSubscribedEvents());

        WebhookEndpoint endpoint = WebhookEndpoint.builder()
                .tenant(tenant)
                .url(request.getUrl().trim())
                .secret(secret)
                .description(request.getDescription())
                .isActive(true)
                .subscribedEvents(events)
                .build();

        endpoint = endpointRepository.save(endpoint);
        log.info("Created webhook endpoint: {} for tenant: {}", endpoint.getUrl(), tenantId);
        return WebhookEndpointResponse.from(endpoint);
    }

    @Transactional(readOnly = true)
    public List<WebhookEndpointResponse> listEndpoints(UUID tenantId) {
        return endpointRepository.findByTenantIdOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(WebhookEndpointResponse::from)
                .toList();
    }

    @Transactional
    public void deleteEndpoint(UUID tenantId, UUID endpointId) {
        WebhookEndpoint endpoint = endpointRepository.findByIdAndTenantId(endpointId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Webhook endpoint not found: " + endpointId));
        endpointRepository.delete(endpoint);
        log.info("Deleted webhook endpoint: {} for tenant: {}", endpointId, tenantId);
    }

    @Transactional(readOnly = true)
    public Page<WebhookDeliveryResponse> getDeliveries(UUID tenantId, UUID endpointId, int page, int size) {
        endpointRepository.findByIdAndTenantId(endpointId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Webhook endpoint not found: " + endpointId));
        return deliveryRepository.findByEndpointIdOrderByCreatedAtDesc(endpointId, PageRequest.of(page, size))
                .map(WebhookDeliveryResponse::from);
    }

    @Transactional(readOnly = true)
    public List<WebhookDeliveryResponse> getRecentDeliveries(UUID tenantId) {
        return deliveryRepository.findTop20ByEndpointTenantIdOrderByCreatedAtDesc(tenantId)
                .stream()
                .map(WebhookDeliveryResponse::from)
                .toList();
    }

    @Transactional
    public WebhookDeliveryResponse sendTestPing(UUID tenantId, UUID endpointId) {
        WebhookEndpoint endpoint = endpointRepository.findByIdAndTenantId(endpointId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Webhook endpoint not found: " + endpointId));

        Map<String, Object> testPayload = new LinkedHashMap<>();
        testPayload.put("event", "ping.test");
        testPayload.put("tenantId", tenantId.toString());
        testPayload.put("timestamp", Instant.now().toString());
        testPayload.put("message", "CloudVault Webhook Test Ping");

        String payloadJson;
        try {
            payloadJson = objectMapper.writeValueAsString(testPayload);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialize webhook test payload", e);
        }

        deliverWithRetry(endpoint, "ping.test", payloadJson, 1);

        return deliveryRepository.findByEndpointIdOrderByCreatedAtDesc(endpointId, PageRequest.of(0, 1))
                .stream()
                .findFirst()
                .map(WebhookDeliveryResponse::from)
                .orElse(null);
    }

    @Async
    public void dispatchEventAsync(UUID tenantId, String eventType, Map<String, Object> data) {
        List<WebhookEndpoint> endpoints = endpointRepository.findByTenantIdAndIsActiveTrue(tenantId);
        if (endpoints.isEmpty()) {
            return;
        }

        Map<String, Object> payloadMap = new LinkedHashMap<>();
        payloadMap.put("event", eventType);
        payloadMap.put("tenantId", tenantId.toString());
        payloadMap.put("timestamp", Instant.now().toString());
        payloadMap.put("data", data);

        String payloadJson;
        try {
            payloadJson = objectMapper.writeValueAsString(payloadMap);
        } catch (Exception e) {
            log.error("Failed to serialize webhook payload: {}", e.getMessage());
            return;
        }

        for (WebhookEndpoint endpoint : endpoints) {
            if (isSubscribed(endpoint, eventType)) {
                deliverWithRetry(endpoint, eventType, payloadJson, 1);
            }
        }
    }

    private boolean isSubscribed(WebhookEndpoint endpoint, String eventType) {
        if (endpoint.getSubscribedEvents() == null) return false;
        String[] subscribed = endpoint.getSubscribedEvents().split(",");
        for (String sub : subscribed) {
            String trimmed = sub.trim();
            if (trimmed.equals("*") || trimmed.equalsIgnoreCase(eventType)) {
                return true;
            }
        }
        return false;
    }

    private void deliverWithRetry(WebhookEndpoint endpoint, String eventType, String payloadJson, int attempt) {
        String signature = calculateHmacSha256(endpoint.getSecret(), payloadJson);

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint.getUrl()))
                    .header("Content-Type", "application/json")
                    .header("User-Agent", "CloudVault-Webhook/1.0")
                    .header("X-CloudVault-Signature", signature)
                    .header("X-CloudVault-Event", eventType)
                    .POST(HttpRequest.BodyPublishers.ofString(payloadJson))
                    .timeout(Duration.ofSeconds(10))
                    .build();

            HttpResponse<String> response = getHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
            boolean success = response.statusCode() >= 200 && response.statusCode() < 300;

            saveDeliveryRecord(endpoint, eventType, payloadJson, signature,
                    response.statusCode(), response.body(), success ? "SUCCESS" : "FAILED", attempt);

            if (!success && attempt < 3) {
                // Exponential backoff
                long backoffMs = (long) Math.pow(2, attempt) * 1000L;
                log.warn("Webhook delivery failed to {}: HTTP {}. Retrying in {} ms (attempt {}/3)...",
                        endpoint.getUrl(), response.statusCode(), backoffMs, attempt);
                try {
                    Thread.sleep(backoffMs);
                } catch (InterruptedException ignored) {}
                deliverWithRetry(endpoint, eventType, payloadJson, attempt + 1);
            }
        } catch (Exception e) {
            log.error("Error delivering webhook to {}: {}", endpoint.getUrl(), e.getMessage());
            saveDeliveryRecord(endpoint, eventType, payloadJson, signature,
                    null, e.getMessage(), "FAILED", attempt);

            if (attempt < 3) {
                long backoffMs = (long) Math.pow(2, attempt) * 1000L;
                try {
                    Thread.sleep(backoffMs);
                } catch (InterruptedException ignored) {}
                deliverWithRetry(endpoint, eventType, payloadJson, attempt + 1);
            }
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void saveDeliveryRecord(WebhookEndpoint endpoint, String eventType, String payload,
                                   String signature, Integer statusCode, String responseBody,
                                   String status, int attempt) {
        try {
            WebhookDelivery delivery = WebhookDelivery.builder()
                    .endpoint(endpoint)
                    .eventType(eventType)
                    .payload(payload)
                    .signature(signature)
                    .responseStatusCode(statusCode)
                    .responseBody(responseBody != null && responseBody.length() > 2000
                            ? responseBody.substring(0, 2000) : responseBody)
                    .status(status)
                    .attemptNumber(attempt)
                    .deliveredAt("SUCCESS".equals(status) ? Instant.now() : null)
                    .build();
            deliveryRepository.save(delivery);
        } catch (Exception e) {
            log.warn("Failed to persist webhook delivery record: {}", e.getMessage());
        }
    }

    public static String calculateHmacSha256(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] hmac = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hmac);
        } catch (Exception e) {
            throw new RuntimeException("Failed to calculate HMAC-SHA256", e);
        }
    }
}
