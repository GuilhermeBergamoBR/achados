import { Baby, BookOpen, Car, Dumbbell, Gamepad2, Gift, HeartPulse, House, Laptop, PawPrint, Plane, Shapes, Shirt, ShoppingBasket, Sofa, Ticket, Utensils, Wrench, type LucideIcon } from "lucide-react";

/** Ícones permitidos para categorias (screens §10: seletor Lucide com alvos de 44px). */
export const CATEGORY_ICON_CHOICES: { name: string; label: string; icon: LucideIcon }[] = [
  { name: "House", label: "Casa", icon: House },
  { name: "Sofa", label: "Móveis", icon: Sofa },
  { name: "Plane", label: "Viagem", icon: Plane },
  { name: "Utensils", label: "Comida", icon: Utensils },
  { name: "ShoppingBasket", label: "Mercado", icon: ShoppingBasket },
  { name: "Laptop", label: "Eletrônicos", icon: Laptop },
  { name: "Gamepad2", label: "Jogos", icon: Gamepad2 },
  { name: "Shirt", label: "Moda", icon: Shirt },
  { name: "Ticket", label: "Lazer", icon: Ticket },
  { name: "BookOpen", label: "Livros", icon: BookOpen },
  { name: "HeartPulse", label: "Saúde", icon: HeartPulse },
  { name: "Dumbbell", label: "Esporte", icon: Dumbbell },
  { name: "Baby", label: "Bebê", icon: Baby },
  { name: "PawPrint", label: "Pets", icon: PawPrint },
  { name: "Car", label: "Carro", icon: Car },
  { name: "Wrench", label: "Ferramentas", icon: Wrench },
  { name: "Gift", label: "Presentes", icon: Gift },
  { name: "Shapes", label: "Outros", icon: Shapes },
];

export function iconByName(name: string): LucideIcon {
  return CATEGORY_ICON_CHOICES.find((c) => c.name === name)?.icon ?? Shapes;
}
