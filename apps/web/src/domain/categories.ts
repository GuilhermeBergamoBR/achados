/**
 * Árvore de categorias do design (decisão 2: substitui o seed antigo no contrato v2).
 * Serve de dado inicial do mock e de rótulos; a fonte real é a tabela `categories`.
 */
import type { CategoryNode, CategorySchema, RootCategoryId } from "./types";

export interface CategoryDef {
  id: RootCategoryId;
  name: string;
  icon: string;
  subcategories: { id: string; name: string; schema: CategorySchema }[];
}

export const CATEGORY_TREE: CategoryDef[] = [
  {
    id: "casa",
    name: "Casa",
    icon: "House",
    subcategories: [
      { id: "cozinha", name: "Cozinha", schema: "product" },
      { id: "eletrodomesticos", name: "Eletrodomésticos", schema: "product" },
      { id: "moveis", name: "Móveis", schema: "product" },
      { id: "limpeza-organizacao", name: "Limpeza e organização", schema: "product" },
      { id: "decoracao", name: "Decoração", schema: "product" },
    ],
  },
  {
    id: "viagens",
    name: "Viagens",
    icon: "Plane",
    subcategories: [
      { id: "passagens", name: "Passagens", schema: "flight" },
      { id: "pacotes", name: "Pacotes", schema: "package" },
      { id: "hoteis", name: "Hotéis", schema: "hotel" },
    ],
  },
  {
    id: "comida",
    name: "Comida",
    icon: "Utensils",
    subcategories: [
      { id: "delivery", name: "Delivery", schema: "delivery" },
      { id: "mercado", name: "Mercado", schema: "grocery" },
    ],
  },
  {
    id: "eletronicos",
    name: "Eletrônicos",
    icon: "Laptop",
    subcategories: [
      { id: "computadores", name: "Computadores", schema: "product" },
      { id: "celulares", name: "Celulares", schema: "product" },
      { id: "acessorios", name: "Acessórios", schema: "product" },
    ],
  },
  { id: "moda", name: "Moda", icon: "Shirt", subcategories: [{ id: "roupas", name: "Roupas", schema: "product" }, { id: "calcados", name: "Calçados", schema: "product" }] },
  { id: "lazer", name: "Lazer", icon: "Ticket", subcategories: [{ id: "eventos", name: "Eventos", schema: "product" }, { id: "livros", name: "Livros", schema: "product" }] },
  { id: "saude", name: "Saúde", icon: "HeartPulse", subcategories: [{ id: "cuidados-pessoais", name: "Cuidados pessoais", schema: "product" }] },
  { id: "outros", name: "Outros", icon: "Shapes", subcategories: [{ id: "outros-itens", name: "Outros", schema: "product" }] },
];

export const ROOT_IDS = CATEGORY_TREE.map((c) => c.id);

export function categoryLabel(id: RootCategoryId): string {
  return CATEGORY_TREE.find((c) => c.id === id)?.name ?? "Outros";
}

/** Árvore da casa (com subcategorias criadas por vocês) no formato do design; raízes na ordem do design. */
export function treeFromNodes(nodes: CategoryNode[] | undefined): CategoryDef[] {
  if (!nodes?.length) return CATEGORY_TREE;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return CATEGORY_TREE.map((root) => {
    const n = byId.get(root.id);
    return n ? { ...root, subcategories: n.children.map((c) => ({ id: c.id, name: c.name, schema: c.schema })) } : root;
  });
}

export function findSubcategory(subId: string, tree: CategoryDef[] = CATEGORY_TREE): { root: CategoryDef; sub: CategoryDef["subcategories"][number] } | null {
  for (const root of tree) {
    const sub = root.subcategories.find((s) => s.id === subId);
    if (sub) return { root, sub };
  }
  return null;
}
