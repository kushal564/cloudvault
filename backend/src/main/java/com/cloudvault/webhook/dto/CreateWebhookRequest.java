package com.cloudvault.webhook.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.validator.constraints.URL;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateWebhookRequest {

    @NotBlank(message = "Webhook URL is required")
    @URL(message = "Must be a valid URL")
    private String url;

    private String description;

    @NotEmpty(message = "At least one subscribed event is required")
    private List<String> subscribedEvents;
}
