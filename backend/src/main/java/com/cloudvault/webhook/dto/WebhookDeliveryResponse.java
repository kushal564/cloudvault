package com.cloudvault.webhook.dto;

import com.cloudvault.webhook.entity.WebhookDelivery;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WebhookDeliveryResponse {
    private UUID id;
    private UUID endpointId;
    private String eventType;
    private String payload;
    private String signature;
    private Integer responseStatusCode;
    private String responseBody;
    private String status;
    private int attemptNumber;
    private Instant deliveredAt;
    private Instant createdAt;

    public static WebhookDeliveryResponse from(WebhookDelivery delivery) {
        return WebhookDeliveryResponse.builder()
                .id(delivery.getId())
                .endpointId(delivery.getEndpoint().getId())
                .eventType(delivery.getEventType())
                .payload(delivery.getPayload())
                .signature(delivery.getSignature())
                .responseStatusCode(delivery.getResponseStatusCode())
                .responseBody(delivery.getResponseBody())
                .status(delivery.getStatus())
                .attemptNumber(delivery.getAttemptNumber())
                .deliveredAt(delivery.getDeliveredAt())
                .createdAt(delivery.getCreatedAt())
                .build();
    }
}
