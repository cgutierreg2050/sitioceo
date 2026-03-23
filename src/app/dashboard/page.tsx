import { DashboardOverview } from "@/components/dashboard/dashboard-overview";

export default function DashboardPage() {
  return (
    <main className="page-shell">
      <header className="page-header">
        <p className="hero-kicker">Control Center</p>
        <h2>Dashboard</h2>
        <p>
          Un resumen ejecutivo del consumo mensual, el estado del presupuesto y la actividad reciente
          de generacion para tus dos marcas.
        </p>
      </header>

      <DashboardOverview />
    </main>
  );
}
