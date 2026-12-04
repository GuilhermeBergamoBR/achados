"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/patterns/overlays";
import { Button } from "@/components/primitives/button";
import { Skeleton } from "@/components/primitives/skeleton";
import { useSession } from "@/data/hooks";
import { signOut } from "@/lib/auth";
import { clearPrivateData } from "@/lib/private-data";

/** Cartão de perfil (screens §15): avatar, nome, e-mail e casa. */
export function ProfileCard() {
  const session = useSession();
  const s = session.data;
  if (!s)
    return (
      <div role="status" aria-busy="true" aria-label="Carregando perfil" className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
        <Skeleton variant="circle" width={48} height={48} />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton width="40%" />
          <Skeleton width="60%" />
        </div>
      </div>
    );
  const { member, household } = s;
  return (
    <section aria-label="Seu perfil" className="flex items-center gap-3 rounded-lg border border-border bg-surface p-4">
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-persona-self-soft text-h3 text-persona-self">
        {member.name.slice(0, 1).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="text-body-strong break-words">{member.name}</p>
        {member.email && <p className="text-caption text-text-secondary break-all">{member.email}</p>}
        <p className="text-caption text-text-secondary">
          {household.name} · {household.members.length === 1 ? "1 membro" : `${household.members.length} membros`}
        </p>
      </div>
    </section>
  );
}

/** Sair: remove a inscrição deste aparelho (inc. 7), limpa dados privados e volta ao login. */
export function SignOutButton() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  return (
    <>
      <Button variant="outline" leadingIcon={LogOut} fullWidth onClick={() => setOpen(true)}>
        Sair da conta
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Sair da conta?"
        description="Este aparelho deixará de receber avisos, e os dados da casa guardados nele serão apagados. Seus monitoramentos continuam funcionando."
        confirmLabel="Sair"
        destructive
        onConfirm={async () => {
          qc.clear();
          await signOut();
          // o persistidor do cache pode ter regravado durante a espera: limpa de novo antes de sair
          clearPrivateData();
          window.location.assign("/entrar");
        }}
      />
    </>
  );
}
