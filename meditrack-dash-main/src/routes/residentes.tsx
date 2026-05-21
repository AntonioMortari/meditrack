import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/residentes")({
  component: ResidentesLayout,
});

function ResidentesLayout() {
  return <Outlet />;
}