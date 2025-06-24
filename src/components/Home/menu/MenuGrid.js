
import { habeshaDishes } from "@/lib/constants/foods";
import {MenuCard} from "./menuCard";

export default function MenuGrid() {
   return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 p-2 sm:p-4">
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
