import { BadgeDollarSign, Building2, Crown, Gift, Sparkles } from "lucide-react";

const plans = [
  { icon: Gift, title: "Membresía Explora", label: "Para comenzar", description: "Registro de caminatas y una selección de misiones para probar la experiencia.", foot: "Funciones esenciales" },
  { icon: Crown, title: "Membresía familiar", label: "Para compartir", description: "Retos temáticos, personalización extra y objetivos para compartir en familia.", foot: "Sin cobros en esta beta" },
  { icon: Sparkles, title: "Membresía activa", label: "Más variedad", description: "Colecciones de aventura, equilibrio, coordinación y exploración por temporada.", foot: "Ejemplo conceptual" },
  { icon: Building2, title: "Membresía comunidad", label: "Experiencias locales", description: "Acceso a eventos y recorridos recreativos identificados para la comunidad usuaria.", foot: "No hay acuerdos activos" },
];

export default function BusinessView() {
  return <div className="space-y-6">
    <header><span className="ea-kicker">Membresías</span><h1 className="font-display mt-1 text-3xl font-black text-[#194b3c]">Elige cómo quieres explorar</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#75847b]">Estas opciones están dirigidas a clientes y usuarios. Son ejemplos del proyecto académico: no hay compras, precios ni acuerdos activos en la beta.</p></header>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {plans.map(({ icon: Icon, title, label, description, foot }, index) => <article className="ea-card ea-business-card" key={title}>
        <div><span className="ea-stat-icon"><Icon size={21} /></span><div className="ea-kicker mt-4">{label}</div><h2 className="font-display mt-1 text-xl font-black text-[#194b3c]">{title}</h2><p className="mt-3 text-sm leading-6 text-[#75847b]">{description}</p></div>
        <div className="mt-5 flex items-center gap-2 border-t border-[#edf0e8] pt-3 text-xs font-bold text-[#7a897f]">{index === 0 ? <BadgeDollarSign size={15} /> : <Sparkles size={15} />} {foot}</div>
      </article>)}
    </div>
    <div className="ea-toast text-sm">Propuesta responsable: funciones básicas de seguridad y registro gratuitas; ubicación privada por defecto y sin publicidad personalizada en esta beta.</div>
  </div>;
}
