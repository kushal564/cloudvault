package com.cloudvault.user.repository;

import com.cloudvault.user.entity.Role;
import com.cloudvault.user.entity.TenantMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TenantMemberRepository extends JpaRepository<TenantMember, UUID> {

    Optional<TenantMember> findByTenantIdAndUserId(UUID tenantId, UUID userId);

    List<TenantMember> findByUserId(UUID userId);

    List<TenantMember> findByTenantId(UUID tenantId);

    @Query("SELECT tm FROM TenantMember tm JOIN FETCH tm.tenant WHERE tm.user.id = :userId")
    List<TenantMember> findByUserIdWithTenant(@Param("userId") UUID userId);

    @Query("SELECT tm FROM TenantMember tm JOIN FETCH tm.user WHERE tm.tenant.id = :tenantId ORDER BY tm.createdAt ASC")
    List<TenantMember> findByTenantIdWithUser(@Param("tenantId") UUID tenantId);

    long countByTenantIdAndRole(UUID tenantId, Role role);

    @Query("SELECT tm FROM TenantMember tm WHERE tm.tenant.id = :tenantId AND LOWER(tm.user.email) = LOWER(:email)")
    Optional<TenantMember> findByTenantIdAndUserEmail(@Param("tenantId") UUID tenantId, @Param("email") String email);
}
