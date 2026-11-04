import { cookies } from "next/headers";
import {
  SetupBanner,
  type SetupBannerStep,
} from "@/components/owner/onboarding/SetupBanner";
import {
  getRestaurantSetupStatus,
  type RestaurantSetupStatus,
} from "@/lib/setup-status";

interface OwnerSetupBannerProps {
  restaurantId: number;
}

const SETUP_STEPS: ReadonlyArray<{
  key: keyof RestaurantSetupStatus["counts"];
  label: string;
  singular: string;
  href: string;
}> = [
  {
    key: "categories",
    label: "Categories",
    singular: "category",
    href: "/owner/setup/categories",
  },
  {
    key: "dishes",
    label: "Dishes",
    singular: "dish",
    href: "/owner/setup",
  },
  {
    key: "tables",
    label: "Tables",
    singular: "table",
    href: "/owner/setup/tables",
  },
];

export async function OwnerSetupBanner({
  restaurantId,
}: OwnerSetupBannerProps) {
  const cookieStore = await cookies();
  const dismissed =
    cookieStore.get(`setup-banner-dismissed-${restaurantId}`)?.value === "1";

  if (dismissed) return null;

  try {
    const status = await getRestaurantSetupStatus(restaurantId);
    if (!status) return null;

    const steps: SetupBannerStep[] = SETUP_STEPS.map((step) => ({
      label: step.label,
      singular: step.singular,
      href: step.href,
      count: status.counts[step.key],
    }));

    if (steps.every((step) => step.count > 0)) return null;

    return (
      <SetupBanner
        restaurantId={restaurantId}
        restaurantName={status.restaurantName}
        steps={steps}
      />
    );
  } catch (error) {
    // The setup guide is a convenience; never block the owner layout on it.
    console.error("Failed to load setup progress:", error);
    return null;
  }
}
