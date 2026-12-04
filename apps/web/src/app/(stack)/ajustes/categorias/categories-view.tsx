"use client";

import { ArrowDown, ArrowUp, ChevronRight, EllipsisVertical, FolderInput, Pencil, Plus, Shapes, Trash2 } from "lucide-react";
import { useState } from "react";
import { CATEGORY_ICON_CHOICES, iconByName } from "@/components/domain/category-icons";
import { Main } from "@/components/layout/app-shell";
import { AppHeader } from "@/components/patterns/app-header";
import { BottomSheet, ConfirmDialog } from "@/components/patterns/overlays";
import { QueryView } from "@/components/patterns/query-view";
import { useToast } from "@/components/patterns/toast";
import { Button } from "@/components/primitives/button";
import { IconButton } from "@/components/primitives/icon-button";
import { SelectField } from "@/components/primitives/select-field";
import { Skeleton } from "@/components/primitives/skeleton";
import { TextField } from "@/components/primitives/text-field";
import { useCategories, useCategoryMutations } from "@/data/hooks";
import { useOnline } from "@/data/online";
import type { CategoryNode, CategorySchema } from "@/domain/types";
import { cn } from "@/lib/cn";

const SCHEMA_OPTIONS: { value: CategorySchema; label: string }[] = [
  { value: "product", label: "Produtos" },
  { value: "flight", label: "Passagens" },
  { value: "hotel", label: "Hotéis" },
  { value: "package", label: "Pacotes" },
  { value: "delivery", label: "Delivery" },
  { value: "grocery", label: "Mercado" },
];

type Editor = { mode: "create"; parentId: string | null } | { mode: "edit"; node: CategoryNode };
type Form = { name: string; icon: string; parentId: string; schema: CategorySchema | "" };

const countLabel = (n: number) => (n === 1 ? "1 monitoramento" : `${n} monitoramentos`);

/** Árvore de categorias (screens §10): raiz + um subnível. "Mover" e "subir/descer" são a alternativa acessível a arrastar. */
export function CategoriesView() {
  const categories = useCategories();
  const mut = useCategoryMutations();
  const online = useOnline();
  const toast = useToast();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ node: CategoryNode; index: number; siblings: number } | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [form, setForm] = useState<Form>({ name: "", icon: "Shapes", parentId: "", schema: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Form | "form", string>>>({});
  const [moving, setMoving] = useState<CategoryNode | null>(null);
  const [moveTarget, setMoveTarget] = useState("");
  const [deleting, setDeleting] = useState<CategoryNode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState("");

  const tree = categories.data ?? [];
  const roots = tree;
  const leaves = tree.flatMap((r) => r.children.map((c) => ({ ...c, parentName: r.name })));
  const toggle = (id: string) => setExpanded((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])));
  const offlineToast = () => toast({ message: "Você precisa de internet para alterar categorias.", variant: "warning" });

  const openEditor = (e: Editor) => {
    if (!online) return offlineToast();
    setErrors({});
    if (e.mode === "create") setForm({ name: "", icon: e.parentId ? (roots.find((r) => r.id === e.parentId)?.icon ?? "Shapes") : "Shapes", parentId: e.parentId ?? "", schema: "" });
    else setForm({ name: e.node.name, icon: e.node.icon, parentId: e.node.parentId ?? "", schema: e.node.schema });
    setEditor(e);
  };
  const isSub = editor ? (editor.mode === "create" ? !!editor.parentId : !!editor.node.parentId) : false;

  const submit = () => {
    const errs: typeof errors = {};
    if (!form.name.trim()) errs.name = "Informe o nome da categoria.";
    // nunca deduzimos o tipo pelo nome: a pessoa escolhe
    if (isSub && !form.schema) errs.schema = "Escolha o tipo de busca.";
    if (isSub && !form.parentId) errs.parentId = "Escolha a categoria principal.";
    setErrors(errs);
    if (Object.keys(errs).length || !editor) return;
    const done = (msg: string) => () => {
      setEditor(null);
      toast({ message: msg, variant: "success" });
    };
    const fail = (e: Error) => setErrors({ form: e.message || "Não conseguimos salvar. Tente novamente." });
    if (editor.mode === "create") {
      mut.create.mutate(
        { name: form.name, icon: form.icon, parentId: isSub ? form.parentId : null, schema: (form.schema || "product") as CategorySchema },
        {
          onSuccess: (n) => {
            if (n.parentId) setExpanded((s) => new Set([...s, n.parentId!]));
            done("Categoria criada.")();
          },
          onError: fail,
        },
      );
    } else {
      const n = editor.node;
      mut.update.mutate(
        { id: n.id, name: form.name, icon: form.icon, ...(isSub && form.schema !== n.schema ? { schema: form.schema as CategorySchema } : {}) },
        { onSuccess: done("Categoria atualizada."), onError: fail },
      );
    }
  };

  const reorder = (direction: "up" | "down") => {
    if (!menu) return;
    const id = menu.node.id;
    setMenu(null);
    if (!online) return offlineToast();
    mut.reorder.mutate({ id, direction }, { onError: () => toast({ message: "Não conseguimos mover. Tente novamente.", variant: "error" }) });
  };

  const deps = (n: CategoryNode) => n.monitorCount;

  return (
    <>
      <AppHeader
        title="Categorias"
        variant="detail"
        backHref="/ajustes"
        actions={<IconButton icon={Plus} accessibleLabel="Nova categoria" onClick={() => openEditor({ mode: "create", parentId: null })} />}
      />
      <Main className="gap-4">
        <p className="text-body text-text-secondary">Organize as buscas do jeito que faz sentido para a rotina de vocês.</p>
        <QueryView
          query={categories}
          skeleton={
            <div role="status" aria-busy="true" aria-label="Carregando categorias" className="flex flex-col divide-y divide-border rounded-lg border border-border bg-surface">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-4">
                  <Skeleton variant="circle" width={24} height={24} />
                  <Skeleton width="50%" />
                </div>
              ))}
            </div>
          }
          isEmpty={(d) => d.length === 0}
          empty={{
            icon: Shapes,
            title: "Organize seus achados",
            action: (
              <Button className="mt-2" onClick={() => openEditor({ mode: "create", parentId: null })}>
                Criar categoria
              </Button>
            ),
          }}
          errorTitle="Não conseguimos carregar as categorias."
        >
          {(list) => (
            <ul aria-label="Categorias" className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {list.map((root, ri) => {
                const Icon = iconByName(root.icon);
                const open = expanded.has(root.id);
                return (
                  <li key={root.id}>
                    <div className="flex min-h-14 items-center gap-1 pr-2">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`cat-${root.id}`}
                        onClick={() => toggle(root.id)}
                        className="press flex min-h-14 min-w-0 flex-1 items-center gap-3 pl-2 text-left hover:bg-surface-muted"
                      >
                        <span className="flex size-11 shrink-0 items-center justify-center">
                          <ChevronRight aria-hidden size={18} className={cn("text-text-secondary transition-transform duration-(--app-duration-normal) motion-reduce:transition-none", open && "rotate-90")} />
                        </span>
                        <Icon aria-hidden size={24} strokeWidth={1.75} className="shrink-0 text-primary" />
                        <span className="flex min-w-0 flex-col">
                          <span className="text-body-strong break-words">{root.name}</span>
                          <span className="text-caption text-text-secondary">
                            {root.children.length === 1 ? "1 subcategoria" : `${root.children.length} subcategorias`} · {countLabel(root.monitorCount)}
                          </span>
                        </span>
                      </button>
                      <IconButton icon={EllipsisVertical} accessibleLabel={`Opções de ${root.name}`} onClick={() => setMenu({ node: root, index: ri, siblings: list.length })} />
                    </div>
                    {open && (
                      <ul id={`cat-${root.id}`} className="border-t border-border bg-surface-muted/40">
                        {root.children.map((c, ci) => (
                          <li key={c.id} className="flex min-h-12 items-center gap-2 pl-[68px] pr-2">
                            <span className="flex min-w-0 flex-1 flex-col py-1.5">
                              <span className="text-body break-words">{c.name}</span>
                              <span className="text-caption text-text-secondary">
                                {SCHEMA_OPTIONS.find((o) => o.value === c.schema)?.label} · {countLabel(c.monitorCount)}
                              </span>
                            </span>
                            <IconButton icon={EllipsisVertical} accessibleLabel={`Opções de ${c.name}`} onClick={() => setMenu({ node: c, index: ci, siblings: root.children.length })} />
                          </li>
                        ))}
                        <li>
                          <button type="button" onClick={() => openEditor({ mode: "create", parentId: root.id })} className="flex min-h-12 w-full items-center gap-2 pl-[68px] text-label text-primary hover:bg-surface-muted">
                            <Plus aria-hidden size={18} /> Adicionar subcategoria
                          </button>
                        </li>
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </QueryView>
      </Main>

      {/* menu de ações */}
      <BottomSheet open={!!menu} onOpenChange={(o) => !o && setMenu(null)} title={menu?.node.name ?? ""}>
        {menu && (
          <div className="flex flex-col">
            <Button variant="ghost" className="justify-start" leadingIcon={Pencil} onClick={() => (setMenu(null), openEditor({ mode: "edit", node: menu.node }))}>
              Renomear
            </Button>
            {menu.node.parentId && (
              <Button
                variant="ghost"
                className="justify-start"
                leadingIcon={FolderInput}
                onClick={() => {
                  setMenu(null);
                  if (!online) return offlineToast();
                  setMoveTarget("");
                  setMoving(menu.node);
                }}
              >
                Mover para outra categoria
              </Button>
            )}
            <Button variant="ghost" className="justify-start" leadingIcon={ArrowUp} disabled={menu.index === 0} onClick={() => reorder("up")}>
              Mover para cima
            </Button>
            <Button variant="ghost" className="justify-start" leadingIcon={ArrowDown} disabled={menu.index === menu.siblings - 1} onClick={() => reorder("down")}>
              Mover para baixo
            </Button>
            {!menu.node.parentId && (
              <Button variant="ghost" className="justify-start" leadingIcon={Plus} onClick={() => (setMenu(null), openEditor({ mode: "create", parentId: menu.node.id }))}>
                Adicionar subcategoria
              </Button>
            )}
            <Button
              variant="ghost"
              className="justify-start text-danger"
              leadingIcon={Trash2}
              onClick={() => {
                setMenu(null);
                if (!online) return offlineToast();
                setDeleteTarget("");
                setDeleting(menu.node);
              }}
            >
              Excluir
            </Button>
          </div>
        )}
      </BottomSheet>

      {/* criar / editar */}
      <BottomSheet
        open={!!editor}
        onOpenChange={(o) => !o && setEditor(null)}
        variant="full"
        title={editor?.mode === "create" ? (isSub ? "Nova subcategoria" : "Nova categoria") : "Editar categoria"}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditor(null)}>
              Cancelar
            </Button>
            <Button loading={mut.create.isPending || mut.update.isPending} onClick={submit}>
              Salvar
            </Button>
          </>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {errors.form && (
            <p role="alert" className="rounded-md bg-danger-soft p-3 text-caption text-danger">
              {errors.form}
            </p>
          )}
          <TextField label="Nome" required maxLength={40} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} error={errors.name} />
          {isSub && editor?.mode === "create" && (
            <SelectField
              label="Categoria principal"
              required
              value={form.parentId}
              onChange={(e) => setForm((f) => ({ ...f, parentId: e.target.value }))}
              options={[{ value: "", label: "Escolha…", disabled: true }, ...roots.map((r) => ({ value: r.id, label: r.name }))]}
              error={errors.parentId}
            />
          )}
          {isSub && (
            <SelectField
              label="Tipo de busca"
              required
              value={form.schema}
              onChange={(e) => setForm((f) => ({ ...f, schema: e.target.value as CategorySchema }))}
              options={[{ value: "", label: "Escolha…", disabled: true }, ...SCHEMA_OPTIONS]}
              helperText="Define quais critérios aparecem nos monitoramentos desta subcategoria."
              error={errors.schema}
            />
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-label">Ícone</legend>
            <div role="radiogroup" aria-label="Ícone" className="grid grid-cols-6 gap-1">
              {CATEGORY_ICON_CHOICES.map((c) => {
                const I = c.icon;
                const on = form.icon === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={c.label}
                    onClick={() => setForm((f) => ({ ...f, icon: c.name }))}
                    className={cn("flex size-11 items-center justify-center justify-self-center rounded-md border-2", on ? "border-primary bg-primary-soft text-primary" : "border-transparent text-text-secondary hover:bg-surface-muted")}
                  >
                    <I aria-hidden size={22} strokeWidth={1.75} />
                  </button>
                );
              })}
            </div>
          </fieldset>
        </form>
      </BottomSheet>

      {/* mover subcategoria */}
      <BottomSheet
        open={!!moving}
        onOpenChange={(o) => !o && setMoving(null)}
        title={`Mover ${moving?.name ?? ""}`}
        description={moving?.monitorCount ? `Os ${countLabel(moving.monitorCount)} acompanham a subcategoria.` : undefined}
        footer={
          <Button
            disabled={!moveTarget}
            loading={mut.update.isPending}
            onClick={() =>
              moving &&
              mut.update.mutate(
                { id: moving.id, parentId: moveTarget },
                {
                  onSuccess: () => {
                    setExpanded((s) => new Set([...s, moveTarget]));
                    setMoving(null);
                    toast({ message: "Subcategoria movida.", variant: "success" });
                  },
                  onError: (e) => toast({ message: e.message || "Não conseguimos mover.", variant: "error" }),
                },
              )
            }
          >
            Mover
          </Button>
        }
      >
        <SelectField
          label="Nova categoria principal"
          value={moveTarget}
          onChange={(e) => setMoveTarget(e.target.value)}
          options={[{ value: "", label: "Escolha…", disabled: true }, ...roots.filter((r) => r.id !== moving?.parentId).map((r) => ({ value: r.id, label: r.name }))]}
        />
      </BottomSheet>

      {/* excluir (trata dependências antes: nada fica órfão) */}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting && deps(deleting) ? `Esta categoria tem ${countLabel(deps(deleting))}.` : `Excluir ${deleting?.name ?? "categoria"}?`}
        description={
          deleting && deps(deleting) ? (
            <div className="flex flex-col gap-3">
              <p>Escolha para onde mover os monitoramentos. Os achados anteriores continuam no histórico.</p>
              <SelectField
                label="Mover para"
                value={deleteTarget}
                onChange={(e) => setDeleteTarget(e.target.value)}
                options={[
                  { value: "", label: "Escolha uma subcategoria…", disabled: true },
                  ...leaves
                    .filter((l) => l.id !== deleting.id && l.parentId !== deleting.id)
                    .map((l) => ({ value: l.id, label: `${l.parentName} › ${l.name}` })),
                ]}
              />
            </div>
          ) : deleting && !deleting.parentId && deleting.children.length ? (
            `As ${deleting.children.length} subcategorias também serão excluídas.`
          ) : (
            "Esta ação não pode ser desfeita."
          )
        }
        confirmLabel={deleting && deps(deleting) ? "Mover monitoramentos e excluir" : "Excluir"}
        destructive
        loading={mut.remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          if (deps(deleting) && !deleteTarget) return toast({ message: "Escolha para onde mover os monitoramentos.", variant: "warning" });
          mut.remove.mutate(
            { id: deleting.id, moveTo: deps(deleting) ? deleteTarget : undefined },
            {
              onSuccess: () => {
                setDeleting(null);
                toast({ message: "Categoria excluída.", variant: "success" });
              },
              onError: (e) => toast({ message: e.message || "Não conseguimos excluir.", variant: "error" }),
            },
          )
        }}
      />
    </>
  );
}
