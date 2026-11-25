package com.cloudvault.ai.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class DocumentChunkingService {

    private final int chunkSize;
    private final int chunkOverlap;

    public DocumentChunkingService(
            @Value("${cloudvault.ai.chunk-size:1000}") int chunkSize,
            @Value("${cloudvault.ai.chunk-overlap:150}") int chunkOverlap) {
        this.chunkSize = chunkSize;
        this.chunkOverlap = chunkOverlap;
    }

    public List<String> chunkText(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }

        List<String> chunks = new ArrayList<>();
        String clean = text.replaceAll("\\r\\n", "\n").replaceAll("\\r", "\n").trim();

        if (clean.length() <= chunkSize) {
            chunks.add(clean);
            return chunks;
        }

        int start = 0;
        while (start < clean.length()) {
            int end = Math.min(start + chunkSize, clean.length());

            // If not at the end of text, attempt to break at a newline or period boundary
            if (end < clean.length()) {
                int lastNewline = clean.lastIndexOf('\n', end);
                int lastPeriod = clean.lastIndexOf(". ", end);
                int splitPoint = Math.max(lastNewline, lastPeriod);

                if (splitPoint > start + (chunkSize / 2)) {
                    end = splitPoint + 1;
                }
            }

            String chunk = clean.substring(start, end).trim();
            if (!chunk.isBlank()) {
                chunks.add(chunk);
            }

            if (end >= clean.length()) {
                break;
            }

            start = Math.max(start + 1, end - chunkOverlap);
        }

        return chunks;
    }
}
