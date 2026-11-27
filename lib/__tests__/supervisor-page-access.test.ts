import { describe, expect, it } from "vitest";
import { getSupervisorPageAccess } from "@/lib/auth/supervisor-page-access";

describe("getSupervisorPageAccess", () => {
  it("opens the SPV CS approval view directly in read-only operational approval monitoring", () => {
    const access = getSupervisorPageAccess({
      name: "customer_service_supervisor",
      role_group: "management",
      permissions: { can_validate_intake: true },
      allowed_stages: [],
    });

    expect(access).toMatchObject({
      isCustomerServiceSupervisor: true,
      canValidateIntake: false,
      canAccessPending: false,
      canMonitorReceiptApproval: true,
      supervisorGroup: "all",
      defaultApprovalFilter: "approval_penerimaan_order",
    });
  });

  it("allows SPV CS monitoring without the retired intake-validation permission", () => {
    const access = getSupervisorPageAccess({
      name: "customer_service_supervisor",
      role_group: "management",
      permissions: {},
      allowed_stages: [],
    });

    expect(access).toMatchObject({
      canValidateIntake: false,
      canMonitorReceiptApproval: true,
      defaultApprovalFilter: "approval_penerimaan_order",
    });
  });

  it("keeps operational and production supervisors in their own scope", () => {
    const operational = getSupervisorPageAccess({
      name: "operational_supervisor",
      role_group: "management",
      permissions: {},
      allowed_stages: ["approval_penerimaan_order"],
    });
    const production = getSupervisorPageAccess({
      name: "production_supervisor",
      role_group: "management",
      permissions: {},
      allowed_stages: ["approval_produksi"],
    });

    expect(operational).toMatchObject({
      supervisorGroup: "operational",
      defaultApprovalFilter: "operational",
      canAccessPending: true,
    });
    expect(production).toMatchObject({
      supervisorGroup: "production",
      defaultApprovalFilter: "production",
      canAccessPending: true,
    });
  });
});
