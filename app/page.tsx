import { PhotoAnalyzer } from "@/components/photo-analyzer";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-6 sm:py-10">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          phanix-kit
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Página de prueba de los componentes
        </p>
      </header>

      <PhotoAnalyzer />
    </main>
  );
}
