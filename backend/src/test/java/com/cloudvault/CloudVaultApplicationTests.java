package com.cloudvault;

import com.cloudvault.ai.service.DocumentChunkingService;
import com.cloudvault.common.util.FileUtils;
import com.cloudvault.common.util.HashUtils;
import com.cloudvault.common.util.TokenGenerator;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("local")
class CloudVaultApplicationTests {

    @Test
    @DisplayName("Context loads successfully")
    void contextLoads() {
    }

    @Test
    @DisplayName("TokenGenerator produces valid API keys and share tokens")
    void testTokenGeneration() {
        String apiKey = TokenGenerator.generateApiKey();
        assertNotNull(apiKey);
        assertTrue(apiKey.startsWith("cv_live_"));

        String shareToken = TokenGenerator.generateShareToken();
        assertNotNull(shareToken);
        assertTrue(shareToken.startsWith("cv_share_"));

        String webhookSecret = TokenGenerator.generateWebhookSecret();
        assertNotNull(webhookSecret);
        assertTrue(webhookSecret.startsWith("whsec_"));
    }

    @Test
    @DisplayName("HashUtils produces deterministic SHA-256 hex strings")
    void testSha256Hashing() {
        String input = "CloudVault Secure Multi-tenant File Storage";
        String hash1 = HashUtils.sha256Hex(input);
        String hash2 = HashUtils.sha256Hex(input);

        assertNotNull(hash1);
        assertEquals(64, hash1.length());
        assertEquals(hash1, hash2);
    }

    @Test
    @DisplayName("FileUtils correctly sanitizes filenames and detects MIME types")
    void testFileUtils() {
        String unsafe = "../../sensitive/secret report (2026)*.pdf";
        String sanitized = FileUtils.sanitizeFilename(unsafe);
        assertFalse(sanitized.contains(".."));
        assertFalse(sanitized.contains("/"));
        assertTrue(sanitized.endsWith(".pdf"));

        assertEquals("application/pdf", FileUtils.detectContentType("doc.pdf", null));
        assertEquals("text/plain", FileUtils.detectContentType("readme.txt", null));
        assertEquals("image/png", FileUtils.detectContentType("photo.png", null));
    }

    @Test
    @DisplayName("DocumentChunkingService correctly chunks long texts with overlap")
    void testDocumentChunking() {
        DocumentChunkingService chunkingService = new DocumentChunkingService(200, 40);
        String sampleText = "CloudVault is a developer-first cloud file storage infrastructure platform. " +
                "Different businesses can register and use CloudVault to manage their files without building their own storage infrastructure. " +
                "Features include secure file storage, developer APIs, large-file upload management, file processing, file versioning, and AI Document Assistant.";

        List<String> chunks = chunkingService.chunkText(sampleText);
        assertNotNull(chunks);
        assertTrue(chunks.size() >= 2);
        for (String chunk : chunks) {
            assertTrue(chunk.length() <= 250);
        }
    }
}
