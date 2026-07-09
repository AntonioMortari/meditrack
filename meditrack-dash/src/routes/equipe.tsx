import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireAuth } from "@/lib/auth";

export const Route = createFileRoute("/equipe")({
  beforeLoad: requireAuth,
  component: () => <Outlet />,
});
