export interface DishReference {
  id: number;
  name: string;
  category?: {
    name: string;
  } | null;
}

export interface AddonDishRelation {
  dish: DishReference;
}

export interface SetupAddon {
  id: number;
  name: string;
  price: number;
  restaurantId?: number;
  isDeleted?: boolean;
  dishes: AddonDishRelation[];
}

export interface SetupModifierOption {
  id: number;
  name: string;
  price: number;
  isDeleted?: boolean;
  groupId?: number;
}

export interface ModifierGroupDishRelation {
  dishId?: number;
  dish?: {
    name: string;
  };
}

export interface SetupModifierGroup {
  id: number;
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  restaurantId?: number;
  isDeleted?: boolean;
  options: SetupModifierOption[];
  dishes: ModifierGroupDishRelation[];
}
