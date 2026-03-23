import type { Metadata } from "next";
import "./globals.css";
import { AppNavigation } from "@/components/ui/app-navigation";

export const metadata: Metadata = {
  title: "Sistema CEO",
  description: "Base del proyecto para automatizacion de contenido.",
};

type RootLayoutProps = Readonly<{
  children: React.ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="es">
      <body>
        <div className="page-background" aria-hidden="true">
          <div className="bg-orb bg-orb-one" />
          <div className="bg-orb bg-orb-two" />
          <div className="bg-grid" />
        </div>
        <div className="app-shell">
          <aside className="sidebar">
            <div className="sidebar-top">
              <div className="brand-mark">
                <div className="brand-badge">SC</div>
                <div>
                  <p className="sidebar-eyebrow">Content OS</p>
                  <h1 className="sidebar-title">Sistema CEO</h1>
                </div>
              </div>

              <p className="sidebar-copy">
                Una consola editorial premium para ideas, LinkedIn y control de gasto con una
                experiencia tipo SaaS moderno.
              </p>
            </div>

            <AppNavigation />

            <div className="sidebar-panel">
              <p className="panel-label">Sistema en linea</p>
              <p className="panel-copy">
                Flujo enfocado en ideas, posts de LinkedIn e historial de consumo mensual para marca
                personal y TriLayer.
              </p>
            </div>
          </aside>

          <div className="content-shell">
            <div className="content-topbar">
              <div>
                <p className="topbar-label">Editorial Workspace</p>
                <p className="topbar-copy">Diseñado para crear, revisar y medir contenido con una interfaz limpia.</p>
              </div>
              <div className="topbar-chip">Premium MVP</div>
            </div>

            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
