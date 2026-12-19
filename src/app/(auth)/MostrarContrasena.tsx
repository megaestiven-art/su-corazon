"use client";

/** Casilla "Ver contraseña": cambia el tipo del campo entre oculto y visible. */
export function MostrarContrasena({ target }: { target: string }) {
  return (
    <label className="mt-2 flex items-center gap-2 text-sm text-ink/70">
      <input
        type="checkbox"
        className="h-5 w-5 accent-cyan-400"
        onChange={(e) => {
          const el = document.getElementById(target) as HTMLInputElement | null;
          if (el) el.type = e.currentTarget.checked ? "text" : "password";
        }}
      />
      Ver contraseña
    </label>
  );
}
