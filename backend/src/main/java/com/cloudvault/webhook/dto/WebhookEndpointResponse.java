package com.cloudvault.webhook.dto;

import com.cloudvault.webhook.entity.WebhookEndpoint;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WebhookEndpointResponse {
    private UUID id;
    private UUID tenantId;
    private String url;
    private String secret;
    private String description;
    private boolean isActive;
    private List<String> subscribedEvents;
    private Instant createdAt;
    private Instant updatedAt;

    public static WebhookEndpointResponse from(WebhookEndpoint endpoint) {
        List<String> events = endpoint.getSubscribedEvents() != null
                ? Arrays.asList(endpoint.getSubscribedEvents().split(","))
                : List.of();

        return WebhookEndpointResponse.builder()
                .id(endpoint.getId())
                .tenantId(endpoint.getTenant().getId())
                .url(endpoint.getUrl())
                .secret(endpoint.getSecret())
                .description(endpoint.getDescription())
                .isActive(endpoint.isActive())
                .subscribedEvents(events)
                .createdAt(endpoint.getCreatedAt())
                .updatedAt(endpoint.getUpdatedAt())
                .build();
    }
}
