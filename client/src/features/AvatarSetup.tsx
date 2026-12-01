import { Check, Leaf, Sparkles } from "lucide-react";
import { useState } from "react";

export const avatarOptions = [
  { id: "explorer1", name: "Luna", src: "images/exploraactiva-avatar-luna.webp" },
  { id: "explorer2", name: "Nico", src: "images/exploraactiva-avatar-nico.webp" },
  { id: "explorer3", name: "Alex", src: "images/exploraactiva-avatar-alex.webp" },
] as const;

export type AvatarKey = (typeof avatarOptions)[number]["id"];

export function resolvePublicAsset(path: string): string {
  if (!path) return "";
  if (/^(https?:\/\/|data:|blob:)/i.test(path)) return path;
  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const cleanPath = path.replace(/^\/+/, "");
  return `${normalizedBase}${cleanPath}`;
}

export function resolveAvatarSrc(avatarKey?: string | null): string {
  const found =
    avatarOptions.find((item) => item.id === avatarKey) ?? avatarOptions[0];
  return resolvePublicAsset(found.src);
}

export default function AvatarSetup({
  initialName,
  initialAvatar = "explorer1",
  onSave,
  isSaving,
  mode = "onboarding",
  onCancel,
}: {
  initialName: string;
  initialAvatar?: string;
  onSave: (displayName: string, avatarKey: AvatarKey) => void;
  isSaving: boolean;
  mode?: "onboarding" | "profile";
  onCancel?: () => void;
}) {
  const [name, setName] = useState(
    initialName.trim().slice(0, 40) || "Explorador"
  );
  const [avatar, setAvatar] = useState<AvatarKey>(
    avatarOptions.some((item) => item.id === initialAvatar)
      ? (initialAvatar as AvatarKey)
      : "explorer1"
  );
  const [error, setError] = useState("");

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setError("Escribe un nombre de al menos dos caracteres.");
      return;
    }
    onSave(name.trim(), avatar);
  };

  return (
    <main className="ea-page min-h-screen px-4 py-8 sm:px-8">
      <section className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-center gap-3 text-[#194b3c]">
          <span className="ea-brand-mark">
            <Leaf size={21} />
          </span>
          <span className="font-display text-xl font-black">ExploraActiva</span>
        </div>
        <form onSubmit={submit} className="ea-card mx-auto max-w-3xl p-5 sm:p-8">
          <div className="text-center">
            <span className="ea-kicker">
              {mode === "onboarding" ? "Primer paso" : "Tu perfil"}
            </span>
            <h1 className="font-display mt-2 text-3xl font-black text-[#194b3c]">
              {mode === "onboarding"
                ? "Elige tu avatar explorador"
                : "Personaliza tu avatar"}
            </h1>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#75847b]">
              Tu personaje te acompañará en las misiones y aparecerá en las
              rutas que guardes.
            </p>
          </div>
          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {avatarOptions.map((item) => (
              <button
                type="button"
                onClick={() => setAvatar(item.id)}
                key={item.id}
                className={`ea-avatar-choice ${
                  avatar === item.id ? "selected" : ""
                }`}
                aria-pressed={avatar === item.id}
              >
                <img
                  src={resolvePublicAsset(item.src)}
                  alt={`Avatar ${item.name}`}
                />
                <div className="flex items-center justify-center gap-1.5 py-2 text-sm font-extrabold text-[#194b3c]">
                  {item.name}{" "}
                  {avatar === item.id && (
                    <Check size={16} className="text-[#21866b]" />
                  )}
                </div>
              </button>
            ))}
          </div>
          <label
            className="mt-6 block text-sm font-bold text-[#194b3c]"
            htmlFor="display-name"
          >
            ¿Cómo te llamamos?
          </label>
          <input
            id="display-name"
            className="ea-input mt-2"
            value={name}
            maxLength={40}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            placeholder="Tu nombre o apodo"
          />
          {error && (
            <p className="mt-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {onCancel && (
              <button
                type="button"
                className="ea-button ea-button-soft"
                onClick={onCancel}
              >
                Cancelar
              </button>
            )}
            <button
              className="ea-button ea-button-primary min-w-52"
              type="submit"
              disabled={isSaving}
            >
              <Sparkles size={17} />
              {isSaving
                ? "Guardando…"
                : mode === "onboarding"
                ? "Guardar y explorar"
                : "Guardar cambios"}
            </button>
          </div>
          <p className="mt-4 text-center text-xs text-[#859187]">
            Puedes cambiar tu avatar más adelante desde “Mi perfil”.
          </p>
        </form>
      </section>
    </main>
  );
}
