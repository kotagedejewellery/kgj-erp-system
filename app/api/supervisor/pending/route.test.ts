import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getRoleProps: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/auth/session", () => ({ getRoleProps: mocks.getRoleProps }));

import { GET } from "./route";

describe("GET /api/supervisor/pending", () => {
  beforeEach(() => vi.clearAllMocks());

  it("membatasi pemantauan SPV CS pada approval penerimaan order MP", async () => {
    const profileQuery = {
      select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn(),
    };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.is.mockReturnValue(profileQuery);
    profileQuery.single.mockResolvedValue({ data: { status: "active", role: {} }, error: null });

    const inventorySettingsQuery = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
    inventorySettingsQuery.select.mockReturnValue(inventorySettingsQuery);
    inventorySettingsQuery.eq.mockReturnValue(inventorySettingsQuery);
    inventorySettingsQuery.maybeSingle.mockResolvedValue({ data: null, error: null });

    const trackingQuery = {
      select: vi.fn(), in: vi.fn(), order: vi.fn(), eq: vi.fn(), range: vi.fn(),
    };
    trackingQuery.select.mockReturnValue(trackingQuery);
    trackingQuery.in.mockReturnValue(trackingQuery);
    trackingQuery.order.mockReturnValue(trackingQuery);
    trackingQuery.eq.mockReturnValue(trackingQuery);
    trackingQuery.range.mockResolvedValue({
      data: [{
        order_id: "order-mp-1",
        current_stage: "approval_penerimaan_order",
        updated_at: "2026-11-20T03:00:00.000Z",
        legacy_orders: {
          id: "order-mp-1",
          kode_order: "MPM001",
          nama: "Customer MP",
          no_hp: null,
          email: null,
          tgl_order: "2026-11-20T02:00:00.000Z",
          tgl_selesai: null,
          catatan: null,
          id_brand: 3,
          id_produk: null,
          komponen: null,
          berat_cincin_pria: null,
          berat_cincin_wanita: null,
          reference_image_pria_url: null,
          reference_image_wanita_url: null,
        },
      }],
      count: 1,
      error: null,
    });

    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "spv-cs-1" } }, error: null }) },
    });
    mocks.createAdminClient.mockReturnValue({
      from: vi.fn((table: string) => {
        if (table === "users") return profileQuery;
        if (table === "inventory_locations") return { select: vi.fn().mockResolvedValue({ data: [] }) };
        if (table === "inventory_settings") return inventorySettingsQuery;
        if (table === "tracking_stages") return trackingQuery;
        throw new Error(`Unexpected table: ${table}`);
      }),
    });
    mocks.getRoleProps.mockReturnValue({
      name: "customer_service_supervisor",
      allowed_stages: [],
    });

    const response = await GET(new Request("http://localhost/api/supervisor/pending?brand=KGJ"));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      total: 1,
      data: [{ order_id: "order-mp-1", order_number: "MPM001", stage: "approval_penerimaan_order" }],
    });
    expect(trackingQuery.in).toHaveBeenCalledWith("current_stage", ["approval_penerimaan_order"]);
    expect(trackingQuery.eq).toHaveBeenCalledWith("legacy_orders.id_brand", 3);
  });

  it("menolak akun SPV CS nonaktif sebelum mengambil order", async () => {
    const profileQuery = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn() };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.is.mockReturnValue(profileQuery);
    profileQuery.single.mockResolvedValue({ data: { status: "inactive", role: {} }, error: null });

    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "spv-cs-inactive" } }, error: null }) },
    });
    mocks.createAdminClient.mockReturnValue({ from: vi.fn(() => profileQuery) });
    mocks.getRoleProps.mockReturnValue({ name: "customer_service_supervisor", allowed_stages: [] });

    const response = await GET(new Request("http://localhost/api/supervisor/pending"));

    expect(response.status).toBe(403);
  });
});
