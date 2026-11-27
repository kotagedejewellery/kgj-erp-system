import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createAdminClient: vi.fn(),
  getRoleProps: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/auth/session", () => ({ getRoleProps: mocks.getRoleProps }));

import { POST } from "./route";

describe("POST /api/intake/[orderId]/decision", () => {
  beforeEach(() => vi.clearAllMocks());

  it("menolak keputusan intake dari SPV CS", async () => {
    const profileQuery = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn() };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.is.mockReturnValue(profileQuery);
    profileQuery.single.mockResolvedValue({ data: { status: "active", role: {} }, error: null });

    const from = vi.fn(() => profileQuery);
    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "spv-cs-1" } }, error: null }) },
    });
    mocks.createAdminClient.mockReturnValue({ from });
    mocks.getRoleProps.mockReturnValue({
      name: "customer_service_supervisor",
      permissions: { can_validate_intake: true },
    });

    const response = await POST(
      new Request("http://localhost/api/intake/order-mp-1/decision", {
        method: "POST",
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ orderId: "order-mp-1" }) },
    );

    expect(response.status).toBe(403);
    expect(from).toHaveBeenCalledTimes(1);
  });
});
