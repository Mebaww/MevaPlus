"use client";

import { Button } from "@/components/ui/button";
import { empty } from "@prisma/client/runtime/library";
import {
  LayoutGrid,
  Pizza,
  CupSoda,
  Utensils,
  Drumstick,
  Search,
  X,
  Settings2,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";

const iconMap = {
  All: LayoutGrid,
  Burgers: Pizza,
  Beverages: CupSoda,
  "Habesha Dishes": Utensils,
  "Main Dishes": Drumstick,
};
const EmptyIcon = () => <div />;
export default function CategorySelector({
  categories = [],
  active,
  onChange,
  searchValue,
  onSearchChange,
}) {
  const allCategories = [{ id: 0, name: "All" }, ...categories];

  const [searchOpen, setSearchOpen] = useState(false);

  const inputRef = useRef();

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  const handleSearchToggle = () => {
    if (searchOpen && searchValue !== "") {
      onSearchChange("");
    }
    setSearchOpen(!searchOpen);
  };

  return (
    <section className="">
      <div className="flex justify-between pt-1 pb-3 items-center">
        <h1 className="text-xl font-semibold text-foreground">Menu</h1>
        <div className="flex gap-2   items-center">
          <div
            className={`relative transition-all duration-300 ${searchOpen ? "w-52" : "w-10"} overflow-hidden`}
          >
            <div className="flex items-center   ">
              {searchOpen && (
                <div className=" rounded-full bg-card px-2 py-1 overflow-hidden flex items-center">
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search..."
                    className="ml-2 outline-none bg-card text-sm w-full"
                  />
                </div>
              )}
              {searchOpen && searchValue && (
                <X
                  onClick={() => onSearchChange("")}
                  className="w-4 h-4 ml-2 cursor-pointer text-muted-foreground hover:text-red-500"
                />
              )}
            </div>
          </div>
          <Button
            variant={"outline"}
            size={"icon"}
            onClick={handleSearchToggle}
            className="rounded-full shadow-lg cursor-pointer bg-card text-card-foreground transition"
          >
            {searchOpen ? <X size={25} /> : <Search size={25} />}
          </Button>
          <Button variant={'outline'} size={'icon'} className={'rounded-full shadow-lg cursor-pointer bg-card text-card-foreground   transition'}>
            <Settings2
              size={31}
              className="cursor-pointer rounded-full shadow-lg bg-card transition"
            />
          </Button>
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
        {allCategories.map(({ name }) => {
          const Icon = iconMap[name] || EmptyIcon;
          const isActive = active === name;

          return (
            <button
              key={name}
              onClick={() => onChange(name)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap transition text-sm font-medium shadow-sm
                  ${
                    isActive
                      ? "bg-primary text-white"
                      : "bg-card text-card-foreground   hover:bg-primary/25 hover:text-foreground cursor-pointer"
                  }
                `}
            >
              <Icon
                className={`w-4 h-4 ${isActive ? "text-white" : "text-primary"}`}
              />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}