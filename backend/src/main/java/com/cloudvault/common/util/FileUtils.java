package com.cloudvault.common.util;

import java.nio.file.Paths;
import java.util.Locale;

public final class FileUtils {

    private FileUtils() {}

    public static String sanitizeFilename(String filename) {
        if (filename == null || filename.isBlank()) {
            return "unnamed_file";
        }
        // Normalize slashes and strip any directory traversal components
        String normalized = filename.replace('\\', '/');
        int lastSlash = normalized.lastIndexOf('/');
        String nameOnly = (lastSlash >= 0) ? normalized.substring(lastSlash + 1) : normalized;
        // Replace dangerous characters with underscores
        String sanitized = nameOnly.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (sanitized.isBlank()) {
            return "file_" + System.currentTimeMillis();
        }
        return sanitized;
    }

    public static String getFileExtension(String filename) {
        if (filename == null) return "";
        int dotIndex = filename.lastIndexOf('.');
        if (dotIndex > 0 && dotIndex < filename.length() - 1) {
            return filename.substring(dotIndex + 1).toLowerCase(Locale.ROOT);
        }
        return "";
    }

    public static String detectContentType(String filename, String providedContentType) {
        if (providedContentType != null && !providedContentType.isBlank()
                && !providedContentType.equalsIgnoreCase("application/octet-stream")) {
            return providedContentType;
        }
        String ext = getFileExtension(filename);
        return switch (ext) {
            case "pdf" -> "application/pdf";
            case "txt" -> "text/plain";
            case "png" -> "image/png";
            case "jpg", "jpeg" -> "image/jpeg";
            case "gif" -> "image/gif";
            case "svg" -> "image/svg+xml";
            case "json" -> "application/json";
            case "csv" -> "text/csv";
            case "md" -> "text/markdown";
            case "html" -> "text/html";
            case "zip" -> "application/zip";
            default -> "application/octet-stream";
        };
    }
}
