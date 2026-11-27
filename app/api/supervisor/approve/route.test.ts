import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getRoleProps: vi.fn(),
  pushStageToYii2: vi.fn(),
  pushApprovalLockToYii2: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/auth/session", () => ({ getRoleProps: mocks.getRoleProps }));
vi.mock("@/lib/legacy/push-status", () => ({ pushStageToYii2: mocks.pushStageToYii2 }));
vi.mock("@/lib/legacy/push-approval-lock", () => ({ pushApprovalLockToYii2: mocks.pushApprovalLockToYii2 }));

import { POST } from "./route";

describe("POST /api/supervisor/approve", () => {
  beforeEach(() => vi.clearAllMocks());

  it("menolak approval dari SPV CS", async () => {
    const profileQuery = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn() };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.is.mockReturnValue(profileQuery);
    profileQuery.single.mockResolvedValue({ data: { status: "active", role: {} }, error: null });

    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "spv-cs-1" } }, error: null }) },
    });
    mocks.createAdminClient.mockReturnValue({ from: vi.fn(() => profileQuery) });
    mocks.getRoleProps.mockReturnValue({ name: "customer_service_supervisor", allowed_stages: [] });

    const response = await POST(new Request("http://localhost/api/supervisor/approve", {
      method: "POST",
      body: JSON.stringify({ order_id: "order-mp-1", stage: "approval_penerimaan_order", action: "approve" }),
    }));

    expect(response.status).toBe(403);
  });

  it("meneruskan lock Yii2 setelah SPV Operational menyetujui penerimaan order MP", async () => {
    const profileQuery = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn() };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.is.mockReturnValue(profileQuery);
    profileQuery.single.mockResolvedValue({ data: { full_name: "SPV Operasional", status: "active", role: {} }, error: null });

    const trackingQuery = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(), update: vi.fn() };
    trackingQuery.select.mockReturnValue(trackingQuery);
    trackingQuery.eq.mockReturnValue(trackingQuery);
    trackingQuery.maybeSingle.mockResolvedValue({
      data: { order_id: "order-mp-1", current_stage: "approval_penerimaan_order", stage_status: "waiting_approval" },
      error: null,
    });
    trackingQuery.update.mockReturnValue(trackingQuery);

    const legacyOrderQuery = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
    legacyOrderQuery.select.mockReturnValue(legacyOrderQuery);
    legacyOrderQuery.eq.mockReturnValue(legacyOrderQuery);
    legacyOrderQuery.maybeSingle.mockResolvedValue({
      data: { legacy_id: 901, kode_order: "MPM001", id_brand: 3 },
      error: null,
    });

    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "spv-operational-1" } }, error: null }) },
    });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === "users") return profileQuery;
        if (table === "tracking_stages") return trackingQuery;
        if (table === "legacy_orders") return legacyOrderQuery;
        if (table === "inventory_locations") return { select: vi.fn().mockResolvedValue({ data: [] }) };
        if (table === "inventory_settings") {
          const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
          query.select.mockReturnValue(query);
          query.eq.mockReturnValue(query);
          query.maybeSingle.mockResolvedValue({ data: null, error: null });
          return query;
        }
        if (table === "stage_history" || table === "activity_logs") return { insert: vi.fn().mockResolvedValue({ error: null }) };
        throw new Error(`Unexpected table: ${table}`);
      }),
    });
    mocks.getRoleProps.mockReturnValue({
      name: "operational_supervisor",
      allowed_stages: ["approval_penerimaan_order"],
    });
    mocks.pushStageToYii2.mockResolvedValue(undefined);
    mocks.pushApprovalLockToYii2.mockResolvedValue({ status: "synced", httpStatus: 200, error: null });

    const response = await POST(new Request("http://localhost/api/supervisor/approve", {
      method: "POST",
      body: JSON.stringify({ order_id: "order-mp-1", stage: "approval_penerimaan_order", action: "approve" }),
    }));

    expect(response.status).toBe(200);
    expect(mocks.pushApprovalLockToYii2).toHaveBeenCalledWith(expect.objectContaining({
      orderId: "order-mp-1",
      legacyId: 901,
      kodeOrder: "MPM001",
    }));
  });
});
