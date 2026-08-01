import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import type { CouponRow } from "@/lib/coupons";
import { CouponsList } from "./CouponsList";

export default async function AdminCouponsPage() {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("coupons")
    .select(
      "id, code, discount_type, discount_value, expires_at, usage_limit, redemption_count, is_active, eligibility, inactive_days"
    )
    .order("created_at", { ascending: false });

  const coupons = (data ?? []) as CouponRow[];

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Coupons</h1>
      <AdminCard className="mt-6">
        <CouponsList coupons={coupons} />
      </AdminCard>
    </div>
  );
}
