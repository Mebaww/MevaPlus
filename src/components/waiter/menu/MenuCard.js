import { useCartStore } from "@/lib/store/cart";
import Image from "next/image";

export const MenuCard = ({
  name,
  modifierGroups,
  directAddOns, // note capital O
  image,
  price,
  isFasting,
  category,
  dishId,
}) => {
  const addToCart = useCartStore((s) => s.addToCart);
  const cart = useCartStore((s) => s.cart);
  const isSelected = !!cart[name];
console.log("Menu Card", modifierGroups)

  return (
    <div className="bg-white rounded-xl shadow-sm hover:shadow-md flex flex-col text-sm">
      <div className="relative w-full h-32 sm:h-24 rounded-t-xl overflow-hidden">
        <Image src={image} alt={name} fill className="object-cover" />
      </div>
      <div className="px-3 py-2 flex flex-col gap-[2px] flex-grow">
        <h2 className="font-semibold text-primary text-sm">{name}</h2>
        <div className="flex justify-between">
          <p className="text-[10px] text-gray-500">{category}</p>
          <span
            className={`text-[10px] w-max px-2 py-[1px] rounded-full font-medium ${
              isFasting ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
            }`}
          >
            {isFasting ? "Fasting" : "Non-Fasting"}
          </span>
        </div>
      </div>
      <div className="px-3 pb-3 mt-auto">
        <span className="text-primary font-bold text-sm block mb-1">
          {price.toFixed(2)} Birr
        </span>
        <button
          onClick={() => {
            if (!isSelected) {
              addToCart({ name, image, price, modifierGroups, dishId, directAddOns });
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
