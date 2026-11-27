package com.cloudvault.analytics.controller;

import com.cloudvault.analytics.dto.UploadActivityResponse;
import com.cloudvault.analytics.service.StorageActivityService;
import com.cloudvault.auth.security.CurrentUser;
import com.cloudvault.auth.security.UserPrincipal;
import com.cloudvault.common.dto.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.ZoneId;

@RestController
@RequestMapping("/api/v1/analytics")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Analytics", description = "Real-time tenant analytics and upload activity")
public class AnalyticsController {

    private final StorageActivityService storageActivityService;

    @GetMapping("/upload-activity")
    @Operation(summary = "Get real-time daily upload and deletion activity for authenticated tenant")
    public ResponseEntity<ApiResponse<UploadActivityResponse>> getUploadActivity(
            @CurrentUser UserPrincipal principal,
            @RequestParam(defaultValue = "7") int days,
            @RequestParam(required = false) String timezone,
            @RequestHeader(value = "X-Timezone", required = false) String headerTimezone) {

        ZoneId reportingZone = storageActivityService.resolveZoneId(timezone, headerTimezone);
        UploadActivityResponse response = storageActivityService.getUploadActivity(
                principal.getTenantId(), days, reportingZone);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
