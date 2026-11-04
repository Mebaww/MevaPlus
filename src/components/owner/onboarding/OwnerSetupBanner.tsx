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
  actionLabel?: string;
  href: string;
}> = [
  {
    key: "categories",
    label: "Categories",
    singular: "category",
    actionLabel: "Add category",
    href: "/owner/setup/categories",
  },
  {
    key: "dishes",
    label: "Dishes",
    singular: "dish",
    actionLabel: "Add dish",
    href: "/owner/setup",
  },
  {
    key: "tables",
    label: "Tables",
    singular: "table",
    actionLabel: "Add table",
    href: "/owner/setup/tables",
  },
  {
    key: "team",
    label: "Team",
    singular: "team member",
    actionLabel: "Invite team",
    href: "/owner/team",
  },
];

export async function OwnerSetupBanner({
  restaurantId,
}: OwnerSetupBannerProps) {
  const cookieStore = await cookies();
  const setupDismissed =
    cookieStore.get(`setup-banner-dismissed-${restaurantId}`)?.value === "1";
  const themeDismissed =
    cookieStore.get(`setup-theme-dismissed-${restaurantId}`)?.value === "1";

  try {
    const status = await getRestaurantSetupStatus(restaurantId);
    if (!status) return null;

    const steps: SetupBannerStep[] = SETUP_STEPS.map((step) => ({
      label: step.label,
      singular: step.singular,
      actionLabel: step.actionLabel,
      href: step.href,
      count: status.counts[step.key],
    }));

    const isComplete = steps.every((step) => step.count > 0);

    // If fully setup and theme tip was dismissed, hide completely
    if (isComplete && themeDismissed) return null;

    // If still in progress and setup banner was dismissed, hide
    if (!isComplete && setupDismissed) return null;

    return (
      <SetupBanner
        restaurantId={restaurantId}
        restaurantName={status.restaurantName}
        steps={steps}
      />
    );
  } catch (error) {
    console.error("Failed to load setup progress:", error);
    return null;
  }
}
