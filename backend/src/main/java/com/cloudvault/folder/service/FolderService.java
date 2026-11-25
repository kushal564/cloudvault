package com.cloudvault.folder.service;

import com.cloudvault.common.exception.ApiException;
import com.cloudvault.common.exception.ResourceNotFoundException;
import com.cloudvault.file.repository.FileRepository;
import com.cloudvault.folder.dto.CreateFolderRequest;
import com.cloudvault.folder.dto.FolderResponse;
import com.cloudvault.folder.dto.UpdateFolderRequest;
import com.cloudvault.folder.entity.Folder;
import com.cloudvault.folder.repository.FolderRepository;
import com.cloudvault.tenant.entity.Tenant;
import com.cloudvault.tenant.service.TenantService;
import com.cloudvault.user.entity.User;
import com.cloudvault.user.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class FolderService {

    private final FolderRepository folderRepository;
    private final FileRepository fileRepository;
    private final TenantService tenantService;
    private final UserService userService;

    @Transactional
    public FolderResponse createFolder(UUID tenantId, UUID userId, CreateFolderRequest request) {
        Tenant tenant = tenantService.getTenant(tenantId);
        User user = userId != null ? userService.getUserById(userId) : null;
        String name = request.getName().trim();

        Folder parentFolder = null;
        String path = "/" + name;

        if (request.getParentFolderId() != null) {
            parentFolder = folderRepository.findByIdAndTenantId(request.getParentFolderId(), tenantId)
                    .orElseThrow(() -> new ResourceNotFoundException("Parent folder not found: " + request.getParentFolderId()));
            path = parentFolder.getPath() + "/" + name;

            if (folderRepository.existsByTenantIdAndParentFolderIdAndName(tenantId, parentFolder.getId(), name)) {
                throw new ApiException("A folder named '" + name + "' already exists in this directory");
            }
        } else {
            if (folderRepository.existsByTenantIdAndParentFolderIsNullAndName(tenantId, name)) {
                throw new ApiException("A root folder named '" + name + "' already exists");
            }
        }

        Folder folder = Folder.builder()
                .tenant(tenant)
                .parentFolder(parentFolder)
                .name(name)
                .path(path)
                .createdBy(user)
                .build();

        folder = folderRepository.save(folder);
        log.info("Created folder: {} (path: {}) for tenant: {}", folder.getName(), folder.getPath(), tenantId);
        return FolderResponse.from(folder, 0L, 0L);
    }

    @Transactional(readOnly = true)
    public List<FolderResponse> listFolders(UUID tenantId, UUID parentFolderId) {
        List<Folder> folders;
        if (parentFolderId != null) {
            folders = folderRepository.findByTenantIdAndParentFolderIdOrderByNameAsc(tenantId, parentFolderId);
        } else {
            folders = folderRepository.findByTenantIdAndParentFolderIsNullOrderByNameAsc(tenantId);
        }
        return mapFoldersWithStats(tenantId, folders);
    }

    @Transactional(readOnly = true)
    public List<FolderResponse> listAllFolders(UUID tenantId) {
        List<Folder> folders = folderRepository.findByTenantIdOrderByNameAsc(tenantId);
        return mapFoldersWithStats(tenantId, folders);
    }

    @Transactional(readOnly = true)
    public FolderResponse getFolder(UUID tenantId, UUID folderId) {
        Folder folder = folderRepository.findByIdAndTenantId(folderId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Folder not found: " + folderId));
        List<Object[]> statsList = fileRepository.getFolderStats(tenantId, folderId);
        long count = 0L;
        long size = 0L;
        if (statsList != null && !statsList.isEmpty() && statsList.get(0) != null) {
            Object[] row = statsList.get(0);
            count = ((Number) row[0]).longValue();
            size = ((Number) row[1]).longValue();
        }
        return FolderResponse.from(folder, count, size);
    }

    @Transactional
    public FolderResponse updateFolder(UUID tenantId, UUID folderId, UpdateFolderRequest request) {
        Folder folder = folderRepository.findByIdAndTenantId(folderId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Folder not found: " + folderId));

        String newName = request.getName().trim();

        // Check if another folder with the same name exists under the same parent
        if (folder.getParentFolder() != null) {
            if (!folder.getName().equalsIgnoreCase(newName) &&
                    folderRepository.existsByTenantIdAndParentFolderIdAndName(tenantId, folder.getParentFolder().getId(), newName)) {
                throw new ApiException("A folder named '" + newName + "' already exists in this directory");
            }
            folder.setName(newName);
            folder.setPath(folder.getParentFolder().getPath() + "/" + newName);
        } else {
            if (!folder.getName().equalsIgnoreCase(newName) &&
                    folderRepository.existsByTenantIdAndParentFolderIsNullAndName(tenantId, newName)) {
                throw new ApiException("A root folder named '" + newName + "' already exists");
            }
            folder.setName(newName);
            folder.setPath("/" + newName);
        }

        folder = folderRepository.save(folder);
        return getFolder(tenantId, folder.getId());
    }

    @Transactional
    public void deleteFolder(UUID tenantId, UUID folderId) {
        Folder folder = folderRepository.findByIdAndTenantId(folderId, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Folder not found: " + folderId));
        folderRepository.delete(folder);
        log.info("Deleted folder: {} for tenant: {}", folderId, tenantId);
    }

    private List<FolderResponse> mapFoldersWithStats(UUID tenantId, List<Folder> folders) {
        if (folders.isEmpty()) {
            return Collections.emptyList();
        }
        List<UUID> folderIds = folders.stream().map(Folder::getId).toList();
        List<Object[]> statsBatch = fileRepository.getFoldersStatsBatch(tenantId, folderIds);
        Map<UUID, long[]> statsMap = new HashMap<>();
        for (Object[] row : statsBatch) {
            UUID fId = (UUID) row[0];
            long count = ((Number) row[1]).longValue();
            long size = ((Number) row[2]).longValue();
            statsMap.put(fId, new long[]{count, size});
        }

        return folders.stream().map(f -> {
            long[] stats = statsMap.getOrDefault(f.getId(), new long[]{0L, 0L});
            return FolderResponse.from(f, stats[0], stats[1]);
        }).toList();
    }
}
