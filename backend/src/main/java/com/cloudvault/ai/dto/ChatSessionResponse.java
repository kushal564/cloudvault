package com.cloudvault.ai.dto;

import com.cloudvault.ai.entity.ChatMessage;
import com.cloudvault.ai.entity.ChatSession;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatSessionResponse {
    private UUID id;
    private String title;
    private Instant createdAt;
    private Instant updatedAt;
    private List<MessageDto> messages;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MessageDto {
        private UUID id;
        private String role;
        private String content;
        private String sourcesJson;
        private Instant createdAt;

        public static MessageDto from(ChatMessage message) {
            return MessageDto.builder()
                    .id(message.getId())
                    .role(message.getRole())
                    .content(message.getContent())
                    .sourcesJson(message.getSourcesJson())
                    .createdAt(message.getCreatedAt())
                    .build();
        }
    }

    public static ChatSessionResponse from(ChatSession session, List<ChatMessage> messages) {
        return ChatSessionResponse.builder()
                .id(session.getId())
                .title(session.getTitle())
                .createdAt(session.getCreatedAt())
                .updatedAt(session.getUpdatedAt())
                .messages(messages != null ? messages.stream().map(MessageDto::from).toList() : List.of())
                .build();
    }
}
