-- CreateTable
CREATE TABLE "AddOnRecipe" (
    "id" SERIAL NOT NULL,
    "addOnId" INTEGER NOT NULL,
    "ingredientId" INTEGER NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitId" INTEGER NOT NULL,
    "notes" TEXT,
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "wasteFactor" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "AddOnRecipe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModifierOptionRecipe" (
    "id" SERIAL NOT NULL,
    "modifierOptionId" INTEGER NOT NULL,
    "ingredientId" INTEGER NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitId" INTEGER NOT NULL,
    "notes" TEXT,
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    "wasteFactor" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "ModifierOptionRecipe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AddOnRecipe_addOnId_idx" ON "AddOnRecipe"("addOnId");

-- CreateIndex
CREATE INDEX "AddOnRecipe_ingredientId_idx" ON "AddOnRecipe"("ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "AddOnRecipe_addOnId_ingredientId_key" ON "AddOnRecipe"("addOnId", "ingredientId");

-- CreateIndex
CREATE INDEX "ModifierOptionRecipe_modifierOptionId_idx" ON "ModifierOptionRecipe"("modifierOptionId");

-- CreateIndex
CREATE INDEX "ModifierOptionRecipe_ingredientId_idx" ON "ModifierOptionRecipe"("ingredientId");

-- CreateIndex
CREATE UNIQUE INDEX "ModifierOptionRecipe_modifierOptionId_ingredientId_key" ON "ModifierOptionRecipe"("modifierOptionId", "ingredientId");

-- AddForeignKey
ALTER TABLE "AddOnRecipe" ADD CONSTRAINT "AddOnRecipe_addOnId_fkey" FOREIGN KEY ("addOnId") REFERENCES "AddOn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AddOnRecipe" ADD CONSTRAINT "AddOnRecipe_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AddOnRecipe" ADD CONSTRAINT "AddOnRecipe_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierOptionRecipe" ADD CONSTRAINT "ModifierOptionRecipe_modifierOptionId_fkey" FOREIGN KEY ("modifierOptionId") REFERENCES "ModifierOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierOptionRecipe" ADD CONSTRAINT "ModifierOptionRecipe_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "Ingredient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModifierOptionRecipe" ADD CONSTRAINT "ModifierOptionRecipe_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
