import { Outlet, createFileRoute } from "@tanstack/react-router";
import { RequireAction } from "@/components/RequireAction";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/admins")({
  beforeLoad: requireAuth,
  component: AdminsLayout,
});

function AdminsLayout() {
  return (
    <RequireAction action="admin:manage">
      <Outlet />
    </RequireAction>
  );
}
