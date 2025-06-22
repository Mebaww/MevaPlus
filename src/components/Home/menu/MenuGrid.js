
import { habeshaDishes } from "@/lib/constants/foods";
import {MenuCard} from "./menuCard";

export default function MenuGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 scroll-smooth no-scrollbar xl:grid-cols-6 gap-4 scrollbar-hide overflow-y-auto p-4">
      {habeshaDishes.map((item, idx) => (
        <MenuCard
          key={idx}
          name={item.name}
          isFasting={item.isFasting}
          description={item.description}
          image={item.image}
          price={item.price}  
        />
      ))}
    </div>
  );
}
