import { GenerationForm } from "@/components/generation/generation-form";

export default function GeneratePage() {
  return (
    <main className="page-shell">
      <header className="page-header">
        <p className="hero-kicker">Content Studio</p>
        <h2>Generar contenido</h2>
        <p>
          Elige marca, define el enfoque y produce ideas o borradores de LinkedIn con una experiencia
          mas pulida y enfocada.
        </p>
      </header>

      <GenerationForm />
    </main>
  );
}
