package com.cloudvault.webhook.controller;

import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import com.cloudvault.common.dto.PageResponse;
import com.cloudvault.webhook.dto.CreateWebhookRequest;
import com.cloudvault.webhook.dto.WebhookDeliveryResponse;
import com.cloudvault.webhook.dto.WebhookEndpointResponse;
import com.cloudvault.webhook.service.WebhookService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/webhooks")
@RequiredArgsConstructor
@Tag(name = "Webhooks", description = "Register endpoints and inspect event delivery logs")
public class WebhookController {

    private final WebhookService webhookService;

    @PostMapping
    @Operation(summary = "Register webhook endpoint")
    public ResponseEntity<ApiResponse<WebhookEndpointResponse>> createEndpoint(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody CreateWebhookRequest request) {
        WebhookEndpointResponse response = webhookService.createEndpoint(principal.getTenantId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Webhook endpoint registered", response));
    }

    @GetMapping
    @Operation(summary = "List all webhook endpoints for tenant")
    public ResponseEntity<ApiResponse<List<WebhookEndpointResponse>>> listEndpoints(
            @CurrentUser UserPrincipal principal) {
        List<WebhookEndpointResponse> response = webhookService.listEndpoints(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete webhook endpoint")
    public ResponseEntity<ApiResponse<Void>> deleteEndpoint(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        webhookService.deleteEndpoint(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("Webhook endpoint deleted", null));
    }

    @GetMapping("/{id}/deliveries")
    @Operation(summary = "Get delivery history for an endpoint")
    public ResponseEntity<ApiResponse<PageResponse<WebhookDeliveryResponse>>> getDeliveries(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Page<WebhookDeliveryResponse> deliveries = webhookService.getDeliveries(principal.getTenantId(), id, page, size);
        return ResponseEntity.ok(ApiResponse.success(PageResponse.from(deliveries)));
    }

    @PostMapping("/{id}/test")
    @Operation(summary = "Send a test ping webhook event")
    public ResponseEntity<ApiResponse<WebhookDeliveryResponse>> sendTestPing(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        WebhookDeliveryResponse response = webhookService.sendTestPing(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success("Test ping dispatched", response));
    }

    @GetMapping("/recent-deliveries")
    @Operation(summary = "Get recent webhook deliveries across all tenant endpoints")
    public ResponseEntity<ApiResponse<List<WebhookDeliveryResponse>>> getRecentDeliveries(
            @CurrentUser UserPrincipal principal) {
        List<WebhookDeliveryResponse> deliveries = webhookService.getRecentDeliveries(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(deliveries));
    }
}
