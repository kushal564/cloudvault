package com.cloudvault.processing.service;

import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;

@Service
@Slf4j
public class TextExtractionService {

    public String extractText(InputStream inputStream, String contentType, String filename) {
        if (contentType == null) contentType = "";
        contentType = contentType.toLowerCase();

        try {
            if (contentType.contains("pdf") || (filename != null && filename.toLowerCase().endsWith(".pdf"))) {
                return extractPdfText(inputStream);
            } else if (contentType.startsWith("text/") || (filename != null && (filename.toLowerCase().endsWith(".txt") || filename.toLowerCase().endsWith(".md")))) {
                return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
            }
        } catch (Exception e) {
            log.warn("Text extraction failed for file '{}' (type: {}): {}", filename, contentType, e.getMessage());
        }
        return null;
    }

    private String extractPdfText(InputStream inputStream) {
        try {
            byte[] bytes = inputStream.readAllBytes();
            try (PDDocument document = Loader.loadPDF(bytes)) {
                PDFTextStripper stripper = new PDFTextStripper();
                stripper.setSortByPosition(true);
                return stripper.getText(document);
            }
        } catch (Exception e) {
            log.error("Failed to extract text from PDF: {}", e.getMessage());
            return null;
        }
    }
}
