import test from "node:test";
import assert from "node:assert/strict";
import { useCartStore } from "../src/lib/store/cart.ts";
import { calculateCartItemTotals, calculateCartTotal } from "../src/lib/cart-totals.ts";

test("cart store adds item and calculates quantities correctly", () => {
  useCartStore.getState().clearCart();

  const item = {
    id: 1,
    name: "Burger",
    price: 150,
    quantity: 1,
    AddOns: [{ id: 10, name: "Cheese", price: 25, quantity: 0 }],
    modifierGroups: [
      {
        id: 100,
        name: "Size",
        type: "single",
        options: [
          { id: 101, name: "Regular", price: 0 },
          { id: 102, name: "Large", price: 30 },
        ],
      },
    ],
  };

  useCartStore.getState().addToCart(item);

  let state = useCartStore.getState().cart;
  assert.equal(state["Burger"].quantity, 1);
  assert.equal(state["Burger"].price, 150);

  // Adding the same item increments quantity
  useCartStore.getState().addToCart(item);
  state = useCartStore.getState().cart;
  assert.equal(state["Burger"].quantity, 2);

  // Update addon quantity
  useCartStore.getState().updateAddOnQuantity("Burger", 10, 2);
  state = useCartStore.getState().cart;
  assert.equal(state["Burger"].AddOns[0].quantity, 2);

  // Select modifier option
  useCartStore.getState().selectModifierOption("Burger", "Size", 102);
  state = useCartStore.getState().cart;
  assert.equal(state["Burger"].modifierGroups[0].selectedOptions[0].id, 102);

  // Update note
  useCartStore.getState().updateNote("Burger", "Extra crispy");
  state = useCartStore.getState().cart;
  assert.equal(state["Burger"].note, "Extra crispy");

  // Calculate totals
  const totals = calculateCartItemTotals(state["Burger"]);
  // Base price: 150 * 2 = 300
  // Addons: 25 * 2 = 50
  // Modifiers: 30 * 1 = 30
  // Total: 380
  assert.equal(totals.basePrice, 300);
  assert.equal(totals.addOnsTotal, 50);
  assert.equal(totals.modifiersTotal, 30);
  assert.equal(totals.totalPrice, 380);

  // Cart total with all items
  const cartTotal = calculateCartTotal(Object.values(state));
  assert.equal(cartTotal, 380);

  // Decrement item quantity
  useCartStore.getState().removeFromCart("Burger");
  state = useCartStore.getState().cart;
  assert.equal(state["Burger"].quantity, 1);

  // Clear cart
  useCartStore.getState().clearCart();
  state = useCartStore.getState().cart;
  assert.deepEqual(state, {});
});

test("cart store handles multiple modifier selections", () => {
  useCartStore.getState().clearCart();

  const item = {
    id: 2,
    name: "Pizza",
    price: 200,
    quantity: 1,
    modifierGroups: [
      {
        id: 200,
        name: "Toppings",
        type: "multiple",
        options: [
          { id: 201, name: "Mushrooms", price: 15 },
          { id: 202, name: "Olives", price: 10 },
          { id: 203, name: "Peppers", price: 10 },
        ],
      },
    ],
  };

  useCartStore.getState().addToCart(item);

  // Select multiple options
  useCartStore.getState().selectModifierOption("Pizza", "Toppings", 201);
  useCartStore.getState().selectModifierOption("Pizza", "Toppings", 202);

  let state = useCartStore.getState().cart;
  const selected = state["Pizza"].modifierGroups[0].selectedOptions;
  assert.equal(selected.length, 2); // 2 toggled on
});
