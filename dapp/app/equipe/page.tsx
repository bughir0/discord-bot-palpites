import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { PainelEquipe } from "@/components/equipe/PainelEquipe";

/* Painel da equipe: relâmpago, anúncios e números da operação. Exige login (middleware). */

export const metadata: Metadata = { title: "Equipe · Palpito", robots: { index: false } };

export default function EquipePage() {
  return (
    <div className="relative z-10 min-h-screen bg-[#05110C] font-[family-name:var(--fonte-texto)] text-[#F2EFE6]">
      <PageHeader />
      <PainelEquipe />
    </div>
  );
}
