import { HistoryList } from "@/components/history/history-list";

export default function HistoryPage() {
  return (
    <main className="page-shell">
      <header className="page-header">
        <p className="hero-kicker">Archive</p>
        <h2>Historial</h2>
        <p>
          Explora el contenido ya generado con contexto claro sobre marca, modelo utilizado, fecha y
          costo asociado.
        </p>
      </header>

      <HistoryList />
    </main>
  );
}
