package com.cloudvault.ai.controller;

import com.cloudvault.ai.dto.AiStatusResponse;
import com.cloudvault.ai.dto.ChatRequest;
import com.cloudvault.ai.dto.ChatResponse;
import com.cloudvault.ai.dto.ChatSessionResponse;
import com.cloudvault.ai.service.AiAssistantService;
import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/ai")
@RequiredArgsConstructor
@Tag(name = "AI Document Assistant", description = "RAG-powered document question answering and vector search")
public class AiController {

    private final AiAssistantService aiAssistantService;

    @PostMapping("/chat")
    @Operation(summary = "Ask question about uploaded documents using RAG")
    public ResponseEntity<ApiResponse<ChatResponse>> chat(
            @CurrentUser UserPrincipal principal,
            @Valid @RequestBody ChatRequest request) {
        ChatResponse response = aiAssistantService.askQuestion(
                principal.getTenantId(), principal.getUserId(), request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/status")
    @Operation(summary = "Get AI Document Assistant configuration status and index metrics")
    public ResponseEntity<ApiResponse<AiStatusResponse>> getStatus(
            @CurrentUser UserPrincipal principal) {
        AiStatusResponse response = aiAssistantService.getStatus(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/chat/sessions")
    @Operation(summary = "List chat history sessions")
    public ResponseEntity<ApiResponse<List<ChatSessionResponse>>> listSessions(
            @CurrentUser UserPrincipal principal) {
        List<ChatSessionResponse> sessions = aiAssistantService.listSessions(principal.getTenantId());
        return ResponseEntity.ok(ApiResponse.success(sessions));
    }

    @GetMapping("/chat/sessions/{id}")
    @Operation(summary = "Get chat session with messages")
    public ResponseEntity<ApiResponse<ChatSessionResponse>> getSession(
            @CurrentUser UserPrincipal principal,
            @PathVariable UUID id) {
        ChatSessionResponse session = aiAssistantService.getSession(principal.getTenantId(), id);
        return ResponseEntity.ok(ApiResponse.success(session));
    }
}
