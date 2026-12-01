import { ArrowRight, Footprints, MapPinned, Sparkles } from "lucide-react";
import { resolvePublicAsset } from "./AvatarSetup";

const hero = resolvePublicAsset("images/exploraactiva-cover.webp");

export default function WelcomeView({ onLogin }: { onLogin: () => void }) {
  return (
    <main className="ea-page min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-10">
        <div className="ea-brand">
          <span className="ea-brand-mark">
            <Footprints size={22} />
          </span>
          <span className="ea-brand-name">ExploraActiva</span>
        </div>
        <button
          type="button"
          className="ea-button ea-button-soft text-sm"
          onClick={onLogin}
        >
          Iniciar sesión
        </button>
      </header>
      <section className="mx-auto grid max-w-7xl items-center gap-8 px-5 pb-8 pt-4 md:grid-cols-[.9fr_1.1fr] md:px-10 md:pb-14 md:pt-10">
        <div className="relative z-10">
          <div className="ea-kicker mb-4 flex items-center gap-2">
            <Sparkles size={15} /> Beta de movimiento al aire libre
          </div>
          <h1 className="font-display max-w-xl text-4xl font-black leading-tight tracking-tight text-[#194b3c] sm:text-5xl lg:text-6xl">
            Tu próximo reto empieza{" "}
            <span className="text-[#42a78e]">afuera.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#60746a] sm:text-lg">
            Explora zonas cercanas, completa misiones de movimiento y vuelve a
            recorrer tus caminatas con tu avatar.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              className="ea-button ea-button-primary px-6"
              onClick={onLogin}
            >
              Entrar o crear cuenta <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="ea-button ea-button-soft"
              onClick={onLogin}
            >
              Ver la beta
            </button>
          </div>
          <p className="mt-4 max-w-md text-xs leading-5 text-[#7b897f]">
            El acceso seguro usa una cuenta Manus. Al iniciar sesión, puedes
            autorizar o crear tu cuenta desde ese flujo.
          </p>
          <div className="mt-9 grid max-w-xl grid-cols-3 gap-3">
            {[
              { icon: MapPinned, title: "Explora", text: "Zonas y retos" },
              { icon: Footprints, title: "Muévete", text: "Ruta Activa" },
              { icon: Sparkles, title: "Desbloquea", text: "Insignias" },
            ].map(({ icon: Icon, title, text }) => (
              <div
                className="rounded-2xl border border-[#e4ebdd] bg-white/75 p-3"
                key={title}
              >
                <Icon size={19} className="text-[#21866b]" />
                <div className="mt-2 text-sm font-extrabold text-[#194b3c]">
                  {title}
                </div>
                <div className="text-xs text-[#75847b]">{text}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="ea-card relative overflow-hidden p-2 md:rotate-1">
          <img
            src={hero}
            alt="Persona explorando un parque con senderos y retos de movimiento"
            className="h-[300px] w-full rounded-[1.15rem] object-cover sm:h-[420px]"
          />
          <div className="absolute bottom-6 left-6 rounded-2xl bg-white/90 px-4 py-3 shadow-lg backdrop-blur">
            <span className="ea-kicker">Una misión cerca</span>
            <div className="mt-1 font-extrabold text-[#194b3c]">
              Descubre, juega, muévete
            </div>
          </div>
        </div>
      </section>
      <footer className="mx-auto max-w-7xl px-5 pb-8 text-xs text-[#839087] md:px-10">
        Prototipo académico · Las ubicaciones y misiones de muestra no
        representan lugares confirmados.
      </footer>
    </main>
  );
}
