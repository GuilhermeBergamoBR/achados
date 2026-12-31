import { Activity, Bell, History, Info, Palette, Shapes, Shield, Smartphone, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { ListRow, ListSection } from "@/components/patterns/list-row";
import { TransferCodeCard } from "@/components/domain/transfer-code-card";
import { ProfileCard, SignOutButton } from "./profile-card";

export const metadata: Metadata = { title: "Ajustes" };

/** Tela 15 (screens.md): perfil, preferências, casa, informações e sair. */
export default function SettingsPage() {
  return (
    <>
      <AppHeader title="Ajustes" subtitle="Deixe o Achados do seu jeito." />
      <Main>
        <ProfileCard />
        <TransferCodeCard />
        <ListSection title="Preferências">
          <ListRow href="/ajustes/notificacoes" icon={Bell} label="Notificações" />
          <ListRow href="/ajustes/categorias" icon={Shapes} label="Categorias" />
          <ListRow href="/ajustes/aparencia" icon={Palette} label="Aparência" />
        </ListSection>
        <ListSection title="Sua casa">
          <ListRow href="/ajustes/casa" icon={UsersRound} label="Casa e dispositivos" />
          <ListRow href="/ajustes/instalacao" icon={Smartphone} label="Instalar aplicativo" />
        </ListSection>
        <ListSection title="Informações">
          <ListRow href="/ajustes/notificacoes/historico" icon={History} label="Histórico de notificações" />
          <ListRow href="/ajustes/saude" icon={Activity} label="Saúde do sistema" />
          <ListRow href="/ajustes/privacidade" icon={Shield} label="Privacidade" />
          <ListRow href="/ajustes/sobre" icon={Info} label="Sobre o Achados" />
        </ListSection>
        <SignOutButton />
        <p className="text-center text-caption text-text-secondary">Versão {process.env.NEXT_PUBLIC_BUILD_ID ?? "dev"}</p>
      </Main>
    </>
  );
}
