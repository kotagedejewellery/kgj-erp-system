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

describe("GET /api/intake/pending", () => {
  beforeEach(() => vi.clearAllMocks());

  it("menolak SPV CS walaupun masih memiliki permission intake historis", async () => {
    const profileQuery = { select: vi.fn(), eq: vi.fn(), is: vi.fn(), single: vi.fn() };
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.is.mockReturnValue(profileQuery);
    profileQuery.single.mockResolvedValue({ data: { status: "active", role: {} }, error: null });

    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "spv-cs-1" } }, error: null }) },
    });
    mocks.createAdminClient.mockReturnValue({ from: vi.fn(() => profileQuery) });
    mocks.getRoleProps.mockReturnValue({
      name: "customer_service_supervisor",
      permissions: { can_validate_intake: true },
    });

    const response = await GET(new Request("http://localhost/api/intake/pending"));

    if (!response) throw new Error("Route tidak mengembalikan respons");
    expect(response.status).toBe(403);
  });
});
