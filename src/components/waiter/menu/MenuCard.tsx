import React from "react";
import { DishImage } from "@/components/shared/DishImage";
import { useCartStore } from "@/lib/store/cart";
import { MenuAddOn, ModifierGroup } from "@/types/cart";

export interface MenuCardProps {
  dishId: number;
  name: string;
  modifierGroups?: ModifierGroup[];
  AddOns?: MenuAddOn[];
  image: string;
  price: number;
  isFasting?: boolean;
  category?: string;
  description?: string | null;
}

export const MenuCard: React.FC<MenuCardProps> = ({
  name,
  modifierGroups,
  AddOns,
  image,
  price,
  isFasting = false,
  category = "Uncategorized",
  dishId,
}) => {
  const addToCart = useCartStore((s) => s.addToCart);
  const cart = useCartStore((s) => s.cart);
  const isSelected = !!cart[name];

  return (
    <div className="bg-card border rounded-xl shadow-sm hover:shadow-md flex flex-col text-sm">
      <div className="relative w-full h-32 sm:h-24 rounded-t-xl overflow-hidden">
        <DishImage src={image} alt={name} fill className="object-cover" />
      </div>
      <div className="px-3 py-2 flex flex-col gap-[2px] flex-grow">
        <h2 className="font-semibold text-card-foreground text-sm">{name}</h2>
        <div className="flex justify-between">
          <p className="text-[10px] text-muted-foreground">{category}</p>
          <span
            className={`text-[10px] w-max px-2 py-[1px] rounded-full font-medium ${
              isFasting ? "bg-green-100 text-green-700" : "border text-accent-foreground"
            }`}
          >
            {isFasting ? "Fasting" : "Non-Fasting"}
          </span>
        </div>
      </div>
      <div className="px-3 pb-3 mt-auto">
        <span className="text-primary dark:text-secondary font-bold text-sm block mb-1">
          {price.toLocaleString()} Birr
        </span>
        <button
          onClick={() => {
            if (!isSelected) {
              addToCart({
                name,
                image,
                price,
                modifierGroups,
                dishId,
                AddOns: (AddOns || []).map((addOn) => ({ ...addOn, quantity: 0 })),
                quantity: 1,
              });
            }
          }}
          disabled={isSelected}
          className={`w-full text-xs py-1.5 rounded-xl font-medium transition cursor-pointer
            ${
              isSelected
                ? "bg-primary text-white cursor-not-allowed"
                : "bg-accent text-white hover:bg-accent/90"
            }
          `}
        >
          {isSelected ? "Added" : "Add to Cart"}
        </button>
      </div>
    </div>
  );
};
