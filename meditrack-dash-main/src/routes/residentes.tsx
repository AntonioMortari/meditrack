import { Outlet, createFileRoute } from "@tanstack/react-router";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/residentes")({
  beforeLoad: requireAuth,
  component: ResidentesLayout,
});

function ResidentesLayout() {
  return <Outlet />;
}
